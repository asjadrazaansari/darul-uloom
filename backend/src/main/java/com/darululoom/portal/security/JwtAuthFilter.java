package com.darululoom.portal.security;

import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AccessGrant;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.repo.AccessGrantRepository;
import com.darululoom.portal.repo.AppUserRepository;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Reads "Authorization: Bearer <jwt>" and signs the request in only if:
 * the token is valid and unexpired, the account still exists and is active, and the token was issued
 * after the last password change. An account that must change its password can only reach /api/auth/**.
 */
public class JwtAuthFilter extends OncePerRequestFilter {

    private final JwtService jwt;
    private final AppUserRepository users;
    private final AccessGrantRepository grants;

    public JwtAuthFilter(JwtService jwt, AppUserRepository users, AccessGrantRepository grants) {
        this.jwt = jwt;
        this.users = users;
        this.grants = grants;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
        throws ServletException, IOException {
        String header = req.getHeader("Authorization");
        if (header != null && header.startsWith("Bearer ")) {
            try {
                Claims c = jwt.parse(header.substring(7).trim());
                AppUser u = users.findByUsernameIgnoreCase(c.getSubject()).orElse(null);
                if (u != null && u.isActive() && !issuedBeforePasswordChange(c, u)) {
                    String uri = req.getRequestURI();
                    boolean guarded = uri.startsWith("/api/admin") || uri.startsWith("/api/teacher");
                    if (u.isMustChangePassword() && guarded) {
                        res.setStatus(403);
                        res.setContentType("application/json");
                        res.getWriter().write("{\"status\":403,\"code\":\"PASSWORD_CHANGE_REQUIRED\",\"message\":\"Please change your password first\"}");
                        return;
                    }
                    Object tid = c.get("tid");
                    Long teacherId = tid instanceof Number n ? n.longValue() : null;
                    Object name = c.get("name");
                    List<GrantedAuthority> authorities = new ArrayList<>();
                    authorities.add(new SimpleGrantedAuthority("ROLE_" + u.getRole().name()));
                    Role effective = u.getRole();
                    List<AuditContext.GrantInfo> granted = new ArrayList<>();
                    // Extra access given by the admin: read from the database on every admin request, so removing a
                    // grant or letting it run out takes effect at once. The token itself never carries it.
                    if (u.getRole() == Role.TEACHER && uri.startsWith("/api/admin")) {
                        for (AccessGrant g : grants.findActive(u.getId(), LocalDateTime.now())) {
                            AccessModule.fromStored(g.getModule()).ifPresent(m -> {
                                authorities.add(new SimpleGrantedAuthority(g.isReadOnly() ? m.viewAuthority() : m.fullAuthority()));
                                granted.add(new AuditContext.GrantInfo(g.getId(), m, g.isReadOnly(), g.getGrantedBy()));
                            });
                        }
                        // services treat "admin screens" as an admin call (all students, not only "my" students);
                        // the URL rules above still decide WHICH sections this person may open
                        if (authorities.size() > 1) effective = Role.ADMIN;
                    }
                    AuthUser au = new AuthUser(u.getId(), u.getUsername(), effective, teacherId, name == null ? u.getUsername() : name.toString());
                    var auth = new UsernamePasswordAuthenticationToken(au, null, authorities);
                    SecurityContextHolder.getContext().setAuthentication(auth);
                    // who is behind this request (real role, IP, device, and the access they hold): used by the activity log
                    req.setAttribute(AuditContext.INFO, new AuditContext.Info(u.getId(), u.getUsername(), au.displayName(), u.getRole(),
                        req.getRemoteAddr(), Devices.describe(req.getHeader("User-Agent")), List.copyOf(granted)));
                }
            } catch (JwtException | IllegalArgumentException ignored) {
                // invalid / expired token — the request stays anonymous and gets a 401
            }
        }
        chain.doFilter(req, res);
    }

    private static boolean issuedBeforePasswordChange(Claims c, AppUser u) {
        if (u.getPasswordChangedAt() == null) return false;
        if (c.getIssuedAt() == null) return true;
        Instant changed = u.getPasswordChangedAt().atZone(ZoneId.systemDefault()).toInstant().truncatedTo(ChronoUnit.SECONDS);
        return c.getIssuedAt().toInstant().isBefore(changed);
    }
}
