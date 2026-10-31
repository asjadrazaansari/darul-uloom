package com.darululoom.portal.security;

import com.darululoom.portal.service.LogService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Safety net for the activity log: whenever a signed-in person successfully adds, changes or deletes something in the
 * admin or teacher area and the code did not already write its own descriptive line ("Updated student Ali (S-101)"),
 * a generic line is written here. Nothing can be changed without leaving a trace, even in a place nobody remembered
 * to add a log line to.
 */
public class AuditFilter extends OncePerRequestFilter {

    private static final Logger LOG = LoggerFactory.getLogger(AuditFilter.class);
    private static final Set<String> WRITES = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final LogService logs;

    public AuditFilter(LogService logs) {
        this.logs = logs;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
        throws ServletException, IOException {
        chain.doFilter(req, res);
        try {
            record(req, res);
        } catch (RuntimeException e) {
            // never let a logging problem change the answer the person already got
            LOG.warn("Could not write the activity line for {} {}: {}", req.getMethod(), req.getRequestURI(), e.toString());
        }
    }

    private void record(HttpServletRequest req, HttpServletResponse res) {
        if (!WRITES.contains(req.getMethod())) return;
        String path = req.getRequestURI();
        if (!(path.startsWith("/api/admin/") || path.startsWith("/api/teacher/"))) return;
        if (res.getStatus() >= 400) return; // refused or failed: nothing was changed
        if (!(req.getAttribute(AuditContext.INFO) instanceof AuditContext.Info who)) return;
        if (req.getAttribute(AuditContext.LOGGED) != null) return; // the code already wrote a proper line
        logs.logRequest(who, req.getMethod(), path, describe(req.getMethod(), path));
    }

    static String describe(String method, String path) {
        String section = AuditContext.moduleOf(path).map(AccessModule::label).orElseGet(() -> sectionOf(path));
        String verb = switch (method) {
            case "POST" -> "Added or submitted";
            case "DELETE" -> "Deleted";
            default -> "Updated";
        };
        return verb + " data in " + section;
    }

    /** "/api/admin/settings/x" -> "Settings", "/api/teacher/attendance" -> "Teacher portal (attendance)" */
    private static String sectionOf(String path) {
        String[] seg = path.split("/"); // ["", "api", "admin", "settings", ...]
        String area = seg.length > 2 ? seg[2] : "";
        String page = seg.length > 3 ? seg[3] : "";
        String name = page.replaceAll("[^A-Za-z0-9]+", " ").trim();
        if (name.isEmpty()) name = area;
        if ("teacher".equals(area)) return "Teacher portal (" + name + ")";
        return name.isEmpty() ? "the portal" : Character.toUpperCase(name.charAt(0)) + name.substring(1);
    }
}
