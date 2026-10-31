package com.darululoom.portal.security;

import com.darululoom.portal.common.Enums.Role;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Optional;
import org.springframework.util.AntPathMatcher;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

/**
 * Who is behind the current request, for the activity log. {@link JwtAuthFilter} puts an {@link Info} on every signed-in
 * request; {@code LogService} reads it, so a log line written anywhere in the code is stamped with the person, their real
 * role, their IP and device — and with the access grant they were using when a staff member works in the admin screens.
 */
public final class AuditContext {

    /** request attribute: the {@link Info} of the signed-in person */
    public static final String INFO = "audit.info";
    /** request attribute: set once a descriptive log line has been written for this request */
    public static final String LOGGED = "audit.logged";

    private static final AntPathMatcher MATCHER = new AntPathMatcher();

    private AuditContext() {}

    /** one access grant the person holds right now */
    public record GrantInfo(Long id, AccessModule module, boolean readOnly, String grantedBy) {}

    /**
     * @param role the person's REAL role from the database (not the "admin screens" role a staff member borrows)
     * @param grants what the admin has given this person right now
     */
    public record Info(Long userId, String username, String name, Role role, String ip, String device, List<GrantInfo> grants) {

        /** the grant that covers this admin URL, or null */
        public GrantInfo grantFor(String path) {
            Optional<AccessModule> m = moduleOf(path);
            if (m.isEmpty()) return null;
            for (GrantInfo g : grants) {
                if (g.module() == m.get()) return g;
            }
            return null;
        }
    }

    /** which grantable section an admin URL belongs to (the same patterns SecurityConfig uses) */
    public static Optional<AccessModule> moduleOf(String path) {
        if (path == null) return Optional.empty();
        for (AccessModule m : AccessModule.values()) {
            for (String p : m.patterns()) {
                if (MATCHER.match(p, path)) return Optional.of(m);
            }
        }
        return Optional.empty();
    }

    private static HttpServletRequest request() {
        RequestAttributes ra = RequestContextHolder.getRequestAttributes();
        return ra instanceof ServletRequestAttributes sra ? sra.getRequest() : null;
    }

    /** the signed-in person of the current request; null outside a request or on public / anonymous calls */
    public static Info current() {
        HttpServletRequest r = request();
        if (r == null) return null;
        return r.getAttribute(INFO) instanceof Info i ? i : null;
    }

    public static String path() {
        HttpServletRequest r = request();
        return r == null ? null : r.getRequestURI();
    }

    /** e.g. "PUT /api/admin/students/12" (no query string, so nothing personal is copied into the log) */
    public static String requestLine() {
        HttpServletRequest r = request();
        return r == null ? null : r.getMethod() + " " + r.getRequestURI();
    }

    /** tells {@link AuditFilter} that this request already has a descriptive line */
    public static void markLogged() {
        HttpServletRequest r = request();
        if (r != null) r.setAttribute(LOGGED, Boolean.TRUE);
    }
}
