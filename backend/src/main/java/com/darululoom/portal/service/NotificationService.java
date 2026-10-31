package com.darululoom.portal.service;

import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.domain.PortalNotification;
import com.darululoom.portal.repo.AccessGrantRepository;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.repo.PortalNotificationRepository;
import com.darululoom.portal.security.AccessModule;
import com.darululoom.portal.security.AuthUser;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Bell notifications for new website requests (admission application, Dawat request, Sadqa Box request).
 * <p>
 * WHO gets one: the admin, and every staff member who holds a RUNNING access grant (view-only or full) for the section
 * the request belongs to — Applications, Dawat Record or Sadqa Boxes. The admin hands those sections out to different
 * teachers, so each request only goes to the people who really handle it. Someone whose access ends (expired or
 * removed) stops seeing those notifications at once, because the list is filtered by the grants they hold NOW.
 * <p>
 * Safety: a notification is written only after the request itself has committed, in its own transaction, and any
 * failure is only logged — a visitor's form is never lost or slowed down because of a notification.
 */
@Service
public class NotificationService {

    private static final Logger LOG = LoggerFactory.getLogger(NotificationService.class);
    private static final int KEEP_DAYS = 90;

    public enum Kind { APPLICATION, DAWAT, SADQA }

    public record Item(Long id, String kind, String module, String title, String body, String refNo, LocalDateTime createdAt, boolean read) {}

    public record Feed(long unread, List<Item> items) {}

    private record Scope(boolean all, List<String> modules) {}

    private final PortalNotificationRepository repo;
    private final AccessGrantRepository grants;
    private final AppUserRepository users;
    private final WebPushService push;
    private final TransactionTemplate newTx;

    public NotificationService(PortalNotificationRepository repo, AccessGrantRepository grants, AppUserRepository users, WebPushService push, PlatformTransactionManager tm) {
        this.repo = repo;
        this.push = push;
        this.grants = grants;
        this.users = users;
        this.newTx = new TransactionTemplate(tm);
        this.newTx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /* ---------- sending ---------- */

    /** Tells everyone who handles {@code module}. Call it from inside the transaction that saves the request. */
    public void publish(AccessModule module, Kind kind, String title, String body, String refNo) {
        Runnable job = () -> {
            try {
                newTx.executeWithoutResult(st -> deliver(module, kind, title, body, refNo));
            } catch (RuntimeException e) {
                LOG.warn("Could not create the {} notification: {}", kind, e.toString());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    job.run();
                }
            });
        } else {
            job.run();
        }
    }

    private void deliver(AccessModule module, Kind kind, String title, String body, String refNo) {
        LocalDateTime now = LocalDateTime.now();
        Set<Long> to = recipients(module, now);
        if (to.isEmpty()) return;
        List<PortalNotification> rows = new ArrayList<>();
        for (Long uid : to) {
            PortalNotification n = new PortalNotification();
            n.setUserId(uid);
            n.setKind(kind.name());
            n.setModule(module.key());
            n.setTitle(cut(title, 120));
            n.setBody(cut(body, 300));
            n.setRefNo(cut(refNo, 40));
            n.setCreatedAt(now);
            rows.add(n);
        }
        repo.saveAll(rows);
        repo.purge(now.minusDays(KEEP_DAYS));
        // the phone's notification shade: the same people, only their registered devices (runs in the background)
        push.sendAsync(to, cut(title, 120), cut(body, 300), module.key(), refNo == null ? kind.name() : refNo);
    }

    /** the admin(s) + every active staff login that holds a running grant for the section */
    Set<Long> recipients(AccessModule module, LocalDateTime now) {
        Set<Long> out = new LinkedHashSet<>();
        for (AppUser a : users.findByRoleAndActiveTrue(Role.ADMIN)) out.add(a.getId());
        List<Long> holders = grants.findActiveHolderIds(lowerKeys(module), now);
        if (!holders.isEmpty()) {
            for (AppUser u : users.findAllById(holders)) {
                if (u.isActive() && u.getRole() == Role.TEACHER) out.add(u.getId());
            }
        }
        return out;
    }

    /* ---------- reading (always only the signed-in person's own) ---------- */

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Feed feed(AuthUser me, int limit) {
        Scope s = scope(me);
        int n = Math.max(1, Math.min(limit, 100));
        List<Item> items = repo.feed(me.id(), s.all(), s.modules(), PageRequest.of(0, n)).stream()
            .map(x -> new Item(x.getId(), x.getKind(), x.getModule(), x.getTitle(), x.getBody(), x.getRefNo(), x.getCreatedAt(), x.getReadAt() != null))
            .toList();
        return new Feed(repo.unread(me.id(), s.all(), s.modules()), items);
    }

    public void markRead(AuthUser me, Long id) {
        repo.markRead(me.id(), id, LocalDateTime.now());
    }

    public void markAllRead(AuthUser me) {
        Scope s = scope(me);
        repo.markAllRead(me.id(), s.all(), s.modules(), LocalDateTime.now());
    }

    /** admin: everything; staff: only the sections they hold right now (the list is never empty — an empty IN () is not safe) */
    private Scope scope(AuthUser me) {
        if (me.role() == Role.ADMIN) return new Scope(true, List.of("-"));
        List<String> mods = new ArrayList<>();
        grants.findActive(me.id(), LocalDateTime.now()).forEach(g ->
            AccessModule.fromStored(g.getModule()).ifPresent(m -> mods.add(m.key().toLowerCase(Locale.ROOT))));
        if (mods.isEmpty()) mods.add("-");
        return new Scope(false, mods);
    }

    private static List<String> lowerKeys(AccessModule m) {
        return List.of(m.key().toLowerCase(Locale.ROOT), m.name().toLowerCase(Locale.ROOT));
    }

    private static String cut(String s, int max) {
        if (s == null) return null;
        String t = s.trim().replaceAll("[\\p{Cntrl}]", " ");
        return t.length() > max ? t.substring(0, max) : t;
    }
}
