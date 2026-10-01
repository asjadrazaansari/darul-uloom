package com.darululoom.portal.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Rejects oversized JSON bodies (1 MB) before they are read. File uploads (multipart) have their own
 * limits in application.yml. Requests without a Content-Length (chunked) are not caught here — keep a
 * reverse proxy in front with client_max_body_size set.
 */
public class BodyLimitFilter extends OncePerRequestFilter {

    private static final long MAX_JSON_BYTES = 1_000_000L;

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        return !req.getRequestURI().startsWith("/api/");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
        throws ServletException, IOException {
        String type = req.getContentType();
        boolean multipart = type != null && type.toLowerCase().startsWith("multipart/");
        if (!multipart && req.getContentLengthLong() > MAX_JSON_BYTES) {
            res.setStatus(413);
            res.setContentType("application/json");
            res.getWriter().write("{\"status\":413,\"message\":\"Request is too large\"}");
            return;
        }
        chain.doFilter(req, res);
    }
}
