package com.darululoom.portal.service;

import com.darululoom.portal.common.Enums.LogKind;
import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AccessGrant;
import com.darululoom.portal.domain.ActivityLog;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.repo.AccessGrantRepository;
import com.darululoom.portal.repo.ActivityLogRepository;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.repo.TeacherRepository;
import com.darululoom.portal.security.AccessModule;
import jakarta.persistence.criteria.Predicate;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * What the admin sees on the Activity Tracking page: the full, filterable log (who signed in, who changed what, and
 * which changes were made from a staff account using access the admin gave) and a per-person summary.
 */
@Service
@RequiredArgsConstructor
public class ActivityService {

    private static final int MAX_PAGE = 200;

    private final ActivityLogRepository logs;
    private final AppUserRepository users;
    private final TeacherRepository teachers;
    private final AccessGrantRepository grants;

    /** @param viaAccess true = done from a staff account with access the admin gave; accessLabel / grantedBy say which */
    public record ActivityView(Long id, LocalDateTime at, String actor, Long userId, String username, String role, String kind,
                               String message, boolean viaAccess, String accessLabel, String grantedBy,
                               String ip, String device, String request) {}

    public record ActivityPage(List<ActivityView> items, long total, int page, int size, boolean hasMore) {}

    public record AccessNow(String label, boolean readOnly, LocalDateTime expiresAt) {}

    public record Person(Long userId, String username, String name, String role, boolean active,
                         LocalDateTime lastLoginAt, String lastLoginIp, String lastLoginDevice,
                         long logins, long failedLogins, long changes, long changesViaAccess,
                         LocalDateTime lastActivityAt, List<AccessNow> accessNow) {}

    /* ---------- the log ---------- */

    @Transactional(readOnly = true)
    public ActivityPage search(List<LogKind> kinds, Long userId, Boolean viaAccess, LocalDate from, LocalDate to,
                               String q, int page, int size) {
        int p = Math.max(0, page);
        int s = Math.min(Math.max(1, size), MAX_PAGE);
        String needle = q == null ? "" : q.trim().toLowerCase();
        if (needle.length() > 100) needle = needle.substring(0, 100);
        final String like = needle.isEmpty() ? null : "%" + escape(needle) + "%";

        Specification<ActivityLog> spec = (root, cq, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (kinds != null && !kinds.isEmpty()) ps.add(root.get("kind").in(kinds));
            if (userId != null) ps.add(cb.equal(root.get("userId"), userId));
            if (Boolean.TRUE.equals(viaAccess)) ps.add(cb.isTrue(root.<Boolean>get("viaGrant")));
            if (from != null) ps.add(cb.greaterThanOrEqualTo(root.<LocalDateTime>get("loggedAt"), from.atStartOfDay()));
            if (to != null) ps.add(cb.lessThan(root.<LocalDateTime>get("loggedAt"), to.plusDays(1).atStartOfDay()));
            if (like != null) {
                ps.add(cb.or(
                    cb.like(cb.lower(root.<String>get("message")), like, '!'),
                    cb.like(cb.lower(root.<String>get("actor")), like, '!'),
                    cb.like(cb.lower(root.<String>get("ip")), like, '!')));
            }
            return cb.and(ps.toArray(new Predicate[0]));
        };

        Page<ActivityLog> res = logs.findAll(spec, PageRequest.of(p, s, Sort.by(Sort.Direction.DESC, "loggedAt", "id")));
        return new ActivityPage(res.getContent().stream().map(ActivityService::view).toList(), res.getTotalElements(), p, s, res.hasNext());
    }

    /* ---------- per person ---------- */

    @Transactional(readOnly = true)
    public List<Person> people() {
        Map<Long, String> names = new HashMap<>();
        for (Teacher t : teachers.findAll()) {
            if (t.getUser() != null) names.put(t.getUser().getId(), t.getName());
        }
        Map<Long, Long> logins = counts(logs.countByUser(LogKind.LOGIN));
        Map<Long, Long> failed = counts(logs.countByUser(LogKind.LOGIN_FAILED));
        Map<Long, Long> changes = counts(logs.countByUser(LogKind.CHANGE));
        Map<Long, Long> viaAccess = counts(logs.countViaAccessByUser(LogKind.CHANGE));
        Map<Long, LocalDateTime> lastSeen = new HashMap<>();
        for (Object[] r : logs.lastSeenByUser(LogKind.LOGIN_FAILED)) {
            LocalDateTime t = time(r[1]);
            if (r[0] instanceof Number id && t != null) lastSeen.put(id.longValue(), t);
        }

        LocalDateTime now = LocalDateTime.now();
        List<Person> out = new ArrayList<>();
        for (AppUser u : users.findAll()) {
            Long id = u.getId();
            String name = u.getRole() == Role.ADMIN ? "Admin" : names.getOrDefault(id, u.getUsername());
            ActivityLog last = logins.getOrDefault(id, 0L) > 0
                ? logs.findFirstByUserIdAndKindOrderByLoggedAtDescIdDesc(id, LogKind.LOGIN).orElse(null)
                : null;
            List<AccessNow> access = new ArrayList<>();
            if (u.getRole() == Role.TEACHER) {
                for (AccessGrant g : grants.findActive(id, now)) {
                    AccessModule.fromStored(g.getModule()).ifPresent(m -> access.add(new AccessNow(m.label(), g.isReadOnly(), g.getExpiresAt())));
                }
            }
            out.add(new Person(id, u.getUsername(), name, u.getRole().name(), u.isActive(),
                last == null ? null : last.getLoggedAt(), last == null ? null : last.getIp(), last == null ? null : last.getDevice(),
                logins.getOrDefault(id, 0L), failed.getOrDefault(id, 0L), changes.getOrDefault(id, 0L), viaAccess.getOrDefault(id, 0L),
                lastSeen.get(id), access));
        }
        out.sort(Comparator.comparing((Person p) -> !"ADMIN".equals(p.role()))
            .thenComparing(p -> !p.active())
            .thenComparing(p -> p.name().toLowerCase()));
        return out;
    }

    /* ---------- helpers ---------- */

    static ActivityView view(ActivityLog l) {
        // lines written before tracking existed have no type yet (until the start-up tagging has run)
        LogKind kind = l.getKind();
        if (kind == null) {
            if ("Signed in".equals(l.getMessage())) kind = LogKind.LOGIN;
            else if ("Website".equals(l.getActor()) || "WhatsApp".equals(l.getActor())) kind = LogKind.SYSTEM;
            else kind = LogKind.CHANGE;
        }
        return new ActivityView(l.getId(), l.getLoggedAt(), l.getActor(), l.getUserId(), l.getUsername(), l.getRole(), kind.name(),
            l.getMessage(), l.isViaGrant(), l.getGrantLabel(), l.getGrantedBy(), l.getIp(), l.getDevice(), l.getRequest());
    }

    private static Map<Long, Long> counts(List<Object[]> rows) {
        Map<Long, Long> m = new HashMap<>();
        for (Object[] r : rows) {
            if (r[0] instanceof Number id && r[1] instanceof Number n) m.put(id.longValue(), n.longValue());
        }
        return m;
    }

    private static LocalDateTime time(Object o) {
        if (o instanceof LocalDateTime t) return t;
        if (o instanceof Timestamp t) return t.toLocalDateTime();
        return null;
    }

    /** makes %, _ and the escape character itself harmless inside a LIKE pattern (escape character is '!') */
    private static String escape(String s) {
        return s.replace("!", "!!").replace("%", "!%").replace("_", "!_");
    }
}
