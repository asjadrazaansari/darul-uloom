package com.darululoom.portal.service;

import com.darululoom.portal.common.Enums.LogKind;
import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.ActivityLog;
import com.darululoom.portal.repo.ActivityLogRepository;
import com.darululoom.portal.security.AuditContext;
import com.darululoom.portal.security.Devices;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes the activity log. Every line is stamped automatically with the person behind the request (user id, real role,
 * IP, device) and — for a staff member working inside the admin screens — with the access grant they were using, so
 * the code that calls {@code log.log(actor, "...")} does not have to know anything about tracking.
 */
@Service
@RequiredArgsConstructor
public class LogService {

    /** automatic senders: never stamped with whoever's request happened to trigger them */
    private static final Set<String> SYSTEM_ACTORS = Set.of("Website", "WhatsApp");

    private final ActivityLogRepository repo;

    /** somebody added, changed or deleted something */
    @Transactional
    public void log(String actor, String message) {
        log(LogKind.CHANGE, actor, message);
    }

    @Transactional
    public void log(LogKind kind, String actor, String message) {
        ActivityLog l = line(kind, actor, message);
        if (actor != null && SYSTEM_ACTORS.contains(actor)) {
            l.setKind(LogKind.SYSTEM);
        } else {
            AuditContext.Info who = AuditContext.current();
            if (who != null) {
                stamp(l, who, AuditContext.path(), AuditContext.requestLine());
                AuditContext.markLogged();
            }
        }
        repo.save(l);
    }

    /** the generic line AuditFilter writes when a change had no line of its own */
    @Transactional
    public void logRequest(AuditContext.Info who, String method, String path, String message) {
        ActivityLog l = line(LogKind.CHANGE, who.name(), message);
        stamp(l, who, path, method + " " + path);
        repo.save(l);
    }

    @Transactional
    public void loginOk(Long userId, String username, Role role, String name, String ip, String userAgent) {
        ActivityLog l = line(LogKind.LOGIN, name, "Signed in");
        l.setUserId(userId);
        l.setUsername(clip(username, 60));
        l.setRole(role == null ? null : role.name());
        l.setIp(clip(ip, 64));
        l.setDevice(clip(Devices.describe(userAgent), 120));
        repo.save(l);
    }

    /**
     * Runs in its own transaction: the failed sign-in itself ends in an error, which would otherwise roll this line
     * back together with it.
     *
     * @param userId the account that was tried, or null when the username does not exist
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void loginFailed(Long userId, String attempted, String reason, String ip, String userAgent) {
        ActivityLog l = line(LogKind.LOGIN_FAILED, attempted, "Failed sign-in \u2014 " + reason);
        l.setUserId(userId);
        l.setUsername(clip(attempted, 60));
        l.setIp(clip(ip, 64));
        l.setDevice(clip(Devices.describe(userAgent), 120));
        repo.save(l);
    }

    @Transactional(readOnly = true)
    public List<ActivityLog> recent() {
        return repo.findTop150ByOrderByLoggedAtDesc();
    }

    /* ---------- helpers ---------- */

    private static ActivityLog line(LogKind kind, String actor, String message) {
        ActivityLog l = new ActivityLog();
        l.setKind(kind);
        l.setActor(clip(actor, 120));
        l.setMessage(clip(message == null ? "" : message, 500));
        return l;
    }

    private static void stamp(ActivityLog l, AuditContext.Info who, String path, String requestLine) {
        l.setUserId(who.userId());
        l.setUsername(clip(who.username(), 60));
        l.setRole(who.role() == null ? null : who.role().name());
        l.setIp(clip(who.ip(), 64));
        l.setDevice(clip(who.device(), 120));
        l.setRequest(clip(requestLine, 200));
        // a staff member working inside the admin screens is using access the admin gave them
        if (who.role() == Role.TEACHER && path != null && path.startsWith("/api/admin")) {
            l.setViaGrant(true);
            AuditContext.GrantInfo g = who.grantFor(path);
            if (g != null) {
                l.setGrantId(g.id());
                l.setGrantModule(g.module().key());
                l.setGrantLabel(g.module().label());
                l.setGrantedBy(clip(g.grantedBy(), 60));
            }
        }
    }

    private static String clip(String s, int max) {
        if (s == null) return null;
        return s.length() > max ? s.substring(0, max) : s;
    }
}
