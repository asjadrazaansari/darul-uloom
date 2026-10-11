package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.TeacherStatus;
import com.darululoom.portal.domain.AccessGrant;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.repo.AccessGrantRepository;
import com.darululoom.portal.repo.TeacherRepository;
import com.darululoom.portal.security.AccessModule;
import com.darululoom.portal.security.AuthUser;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * The admin gives any staff login access to any part of the portal, for as long as the admin wants:
 * a number of hours, until a chosen date and time, or until the admin removes it.
 * A grant is checked on every request (see JwtAuthFilter), so removing it or letting it expire works at once.
 */
@Service
@RequiredArgsConstructor
public class AccessService {

    /** longest "for N hours" the server accepts (one year) */
    private static final int MAX_HOURS = 24 * 365;

    private final AccessGrantRepository grants;
    private final TeacherRepository teachers;
    private final LogService log;

    public record GrantRequest(Long teacherId, List<String> modules, boolean readOnly, Integer forHours, LocalDateTime expiresAt, String note) {}

    public record ExpiryRequest(Integer forHours, LocalDateTime expiresAt) {}

    public record ModuleView(String key, String label) {}

    public record GrantView(Long id, Long teacherId, String teacherName, String module, String moduleLabel, boolean readOnly,
                            LocalDateTime startsAt, LocalDateTime expiresAt, String note, String grantedBy,
                            LocalDateTime createdAt, LocalDateTime revokedAt, String revokedBy, String status) {}

    public record MyGrant(String module, String moduleLabel, boolean readOnly, LocalDateTime expiresAt) {}

    public static List<ModuleView> modules() {
        return Arrays.stream(AccessModule.values()).map(m -> new ModuleView(m.key(), m.label())).toList();
    }

    /* ---------- used on every request ---------- */

    /** the authorities (ACCESS_x / VIEW_x) this login holds right now */
    @Transactional(readOnly = true)
    public List<String> activeAuthorities(Long userId, LocalDateTime now) {
        Set<String> out = new LinkedHashSet<>();
        for (AccessGrant g : grants.findActive(userId, now)) {
            AccessModule.fromStored(g.getModule()).ifPresent(m -> out.add(g.isReadOnly() ? m.viewAuthority() : m.fullAuthority()));
        }
        return new ArrayList<>(out);
    }

    /** what the signed-in staff member has been given right now (the portal shows it as the "Admin access" button) */
    @Transactional(readOnly = true)
    public List<MyGrant> mine(AuthUser me) {
        LocalDateTime now = LocalDateTime.now();
        List<MyGrant> out = new ArrayList<>();
        for (AccessGrant g : grants.findActive(me.id(), now)) {
            AccessModule.fromStored(g.getModule()).ifPresent(m -> out.add(new MyGrant(m.key(), m.label(), g.isReadOnly(), g.getExpiresAt())));
        }
        return out;
    }

    /* ---------- admin ---------- */

    @Transactional(readOnly = true)
    public List<GrantView> list() {
        Map<Long, Teacher> byUser = teachers.findAll().stream()
            .filter(t -> t.getUser() != null)
            .collect(Collectors.toMap(t -> t.getUser().getId(), Function.identity(), (a, b) -> a));
        LocalDateTime now = LocalDateTime.now();
        return grants.findTop500ByOrderByCreatedAtDescIdDesc().stream().map(g -> view(g, byUser.get(g.getUserId()), now)).toList();
    }

    @Transactional
    public List<GrantView> grant(GrantRequest r, String actor) {
        if (r.teacherId() == null) throw ApiException.bad("Choose who should get the access");
        Teacher t = teachers.findById(r.teacherId()).orElseThrow(() -> ApiException.notFound("Staff member not found"));
        if (t.getStatus() != TeacherStatus.ACTIVE || t.getUser() == null || !t.getUser().isActive()) {
            throw ApiException.bad("This staff member is inactive");
        }

        Set<AccessModule> mods = resolveModules(r.modules());
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime end = resolveEnd(r.forHours(), r.expiresAt(), now);
        String note = clean(r.note());

        // a new grant for the same section replaces the old one, so the person never has two overlapping grants
        for (AccessGrant old : grants.findByUserIdAndRevokedAtIsNull(t.getUser().getId())) {
            boolean running = old.getExpiresAt() == null || old.getExpiresAt().isAfter(now);
            boolean replaced = AccessModule.fromStored(old.getModule()).map(mods::contains).orElse(false);
            if (running && replaced) {
                old.setRevokedAt(now);
                old.setRevokedBy(actor + " (replaced)");
            }
        }

        List<GrantView> out = new ArrayList<>();
        for (AccessModule m : mods) {
            AccessGrant g = new AccessGrant();
            g.setUserId(t.getUser().getId());
            g.setModule(m.key());
            g.setReadOnly(r.readOnly());
            g.setStartsAt(now);
            g.setExpiresAt(end);
            g.setNote(note);
            g.setGrantedBy(actor);
            out.add(view(grants.save(g), t, now));
        }
        log.log(actor, "Gave " + t.getName() + (r.readOnly() ? " view-only" : " full") + " access to "
            + mods.stream().map(AccessModule::label).collect(Collectors.joining(", "))
            + (end == null ? " until removed" : " until " + end.toString().replace('T', ' ')));
        return out;
    }

    @Transactional
    public GrantView changeExpiry(Long id, ExpiryRequest r, String actor) {
        AccessGrant g = grants.findById(id).orElseThrow(() -> ApiException.notFound("Access not found"));
        LocalDateTime now = LocalDateTime.now();
        if (!g.activeAt(now) && !(g.getRevokedAt() == null && g.getStartsAt().isAfter(now))) {
            throw ApiException.bad("This access has already ended — give it again instead");
        }
        g.setExpiresAt(resolveEnd(r.forHours(), r.expiresAt(), now));
        Teacher t = teacherOf(g.getUserId());
        log.log(actor, "Changed " + nameOf(t) + "'s access to " + g.getModule() + " — "
            + (g.getExpiresAt() == null ? "until removed" : "until " + g.getExpiresAt().toString().replace('T', ' ')));
        return view(grants.save(g), t, now);
    }

    @Transactional
    public void revoke(Long id, String actor) {
        AccessGrant g = grants.findById(id).orElseThrow(() -> ApiException.notFound("Access not found"));
        if (g.getRevokedAt() != null) return;
        g.setRevokedAt(LocalDateTime.now());
        g.setRevokedBy(actor);
        grants.save(g);
        log.log(actor, "Removed " + nameOf(teacherOf(g.getUserId())) + "'s access to " + g.getModule());
    }

    /** takes back everything a staff member currently has */
    @Transactional
    public int revokeAll(Long teacherId, String actor) {
        Teacher t = teachers.findById(teacherId).orElseThrow(() -> ApiException.notFound("Staff member not found"));
        if (t.getUser() == null) return 0;
        LocalDateTime now = LocalDateTime.now();
        int n = 0;
        for (AccessGrant g : grants.findByUserIdAndRevokedAtIsNull(t.getUser().getId())) {
            if (g.getExpiresAt() == null || g.getExpiresAt().isAfter(now)) {
                g.setRevokedAt(now);
                g.setRevokedBy(actor);
                grants.save(g);
                n++;
            }
        }
        if (n > 0) log.log(actor, "Removed all of " + t.getName() + "'s extra access");
        return n;
    }

    /* ---------- helpers ---------- */

    private static Set<AccessModule> resolveModules(List<String> keys) {
        if (keys == null || keys.isEmpty()) throw ApiException.bad("Choose at least one section");
        Set<AccessModule> out = new LinkedHashSet<>();
        for (String k : keys) {
            if (k != null && k.trim().equalsIgnoreCase("all")) {
                out.addAll(Arrays.asList(AccessModule.values()));
                continue;
            }
            out.add(AccessModule.ofKey(k).orElseThrow(() -> ApiException.bad("Unknown section: " + (k == null ? "" : k.replaceAll("[^\\w .-]", "")))));
        }
        return out;
    }

    /** both empty = no end date; otherwise the end must be in the future */
    private static LocalDateTime resolveEnd(Integer forHours, LocalDateTime expiresAt, LocalDateTime now) {
        if (forHours != null) {
            if (forHours < 1 || forHours > MAX_HOURS) throw ApiException.bad("Choose between 1 hour and 1 year");
            return now.plusHours(forHours);
        }
        if (expiresAt != null) {
            if (!expiresAt.isAfter(now)) throw ApiException.bad("The end date and time must be in the future");
            if (expiresAt.isAfter(now.plusHours(MAX_HOURS))) throw ApiException.bad("The end date is too far away (1 year at most)");
            return expiresAt.withSecond(0).withNano(0);
        }
        return null;
    }

    private static String clean(String s) {
        if (s == null || s.isBlank()) return null;
        String t = s.trim().replaceAll("[\\p{Cntrl}]", " ");
        return t.length() > 200 ? t.substring(0, 200) : t;
    }

    private Teacher teacherOf(Long userId) {
        return teachers.findByUser_Id(userId).orElse(null);
    }

    private static String nameOf(Teacher t) {
        return t == null ? "a staff member" : t.getName();
    }

    private static GrantView view(AccessGrant g, Teacher t, LocalDateTime now) {
        String status = g.getRevokedAt() != null ? "REVOKED"
            : g.getExpiresAt() != null && !g.getExpiresAt().isAfter(now) ? "EXPIRED"
            : g.getStartsAt().isAfter(now) ? "SCHEDULED" : "ACTIVE";
        String label = AccessModule.fromStored(g.getModule()).map(AccessModule::label).orElse(g.getModule());
        return new GrantView(g.getId(), t == null ? null : t.getId(), nameOf(t), g.getModule(), label, g.isReadOnly(),
            g.getStartsAt(), g.getExpiresAt(), g.getNote(), g.getGrantedBy(), g.getCreatedAt(), g.getRevokedAt(), g.getRevokedBy(), status);
    }
}
