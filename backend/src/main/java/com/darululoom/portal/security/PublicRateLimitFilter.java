package com.darululoom.portal.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Small in-memory limiter for the anonymous website API, per IP per hour:
 * 30 form submissions (application / donation / Sadqa request) and 60 status look-ups.
 * For several servers use a proxy or Redis based limiter instead.
 */
public class PublicRateLimitFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60L * 60 * 1000;
    private static final int MAX_POST = 30;
    private static final int MAX_LOOKUP = 60;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest req) {
        String uri = req.getRequestURI();
        if (!uri.startsWith("/api/public/")) return true;
        boolean post = req.getMethod().equals("POST");
        boolean lookup = req.getMethod().equals("GET") && uri.endsWith("/status");
        return !(post || lookup);
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
        throws ServletException, IOException {
        boolean post = req.getMethod().equals("POST");
        int max = post ? MAX_POST : MAX_LOOKUP;
        String key = (post ? "p:" : "g:") + req.getRemoteAddr();
        long now = System.currentTimeMillis();
        Deque<Long> q = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        boolean blocked;
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() > WINDOW_MS) q.pollFirst();
            blocked = q.size() >= max;
            if (!blocked) q.addLast(now);
        }
        if (hits.size() > 5000) hits.entrySet().removeIf(e -> e.getValue().isEmpty());
        if (blocked) {
            res.setStatus(429);
            res.setContentType("application/json");
            res.getWriter().write("{\"status\":429,\"message\":\"Too many requests. Please try again later.\"}");
            return;
        }
        chain.doFilter(req, res);
    }
}
