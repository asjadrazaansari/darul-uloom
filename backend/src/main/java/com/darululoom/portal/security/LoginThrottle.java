package com.darululoom.portal.security;

import com.darululoom.portal.common.ApiException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Brute-force protection for sign-in.
 * <ul>
 *   <li>5 wrong passwords for the same username from the same IP → locked 10 minutes.
 *       (Keyed by IP + username, so a stranger cannot lock the real admin out from another address.)</li>
 *   <li>20 wrong passwords from one IP (any usernames) → that IP is locked 10 minutes.</li>
 * </ul>
 * In memory: fine for one server. Use a shared store (Redis) when running several instances.
 */
@Component
public class LoginThrottle {

    private static final int MAX_PER_USER_AND_IP = 5;
    private static final int MAX_PER_IP = 20;
    private static final Duration LOCK = Duration.ofMinutes(10);
    private static final Duration WINDOW = Duration.ofMinutes(15);

    private record State(int fails, Instant windowStart, Instant lockedUntil) {}

    private final Map<String, State> states = new ConcurrentHashMap<>();
    private final Clock clock;

    public LoginThrottle() {
        this(Clock.systemUTC());
    }

    LoginThrottle(Clock clock) {
        this.clock = clock;
    }

    /** Throws 429 while this IP / username pair is locked. */
    public void check(String ip, String username) {
        if (locked(userKey(ip, username)) || locked(ipKey(ip))) {
            throw ApiException.tooMany("Too many wrong attempts. Please try again after a few minutes.");
        }
    }

    public void fail(String ip, String username) {
        bump(userKey(ip, username), MAX_PER_USER_AND_IP);
        bump(ipKey(ip), MAX_PER_IP);
        prune();
    }

    public void success(String ip, String username) {
        states.remove(userKey(ip, username));
    }

    private void bump(String key, int max) {
        Instant now = clock.instant();
        states.compute(key, (k, s) -> {
            boolean expired = s == null
                || (s.lockedUntil() == null ? now.isAfter(s.windowStart().plus(WINDOW)) : now.isAfter(s.lockedUntil()));
            if (expired) return new State(1, now, null);
            int f = s.fails() + 1;
            return new State(f, s.windowStart(), f >= max ? now.plus(LOCK) : s.lockedUntil());
        });
    }

    private boolean locked(String key) {
        State s = states.get(key);
        return s != null && s.lockedUntil() != null && s.lockedUntil().isAfter(clock.instant());
    }

    private void prune() {
        if (states.size() < 10_000) return;
        Instant now = clock.instant();
        states.entrySet().removeIf(e -> e.getValue().lockedUntil() != null
            ? now.isAfter(e.getValue().lockedUntil())
            : now.isAfter(e.getValue().windowStart().plus(WINDOW)));
    }

    private static String userKey(String ip, String username) {
        return "u|" + ip + "|" + username;
    }

    private static String ipKey(String ip) {
        return "i|" + ip;
    }
}
