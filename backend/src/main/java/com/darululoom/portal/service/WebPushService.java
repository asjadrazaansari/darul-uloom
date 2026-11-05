package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.domain.PushSubscription;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.repo.PushSubscriptionRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.nio.charset.StandardCharsets;
import java.security.Provider;
import java.security.Security;
import java.util.Collection;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Phone / desktop alerts that arrive even when the portal is closed (Web Push, VAPID).
 * <ul>
 *   <li>Off until the VAPID keys are configured (app.push.public-key / private-key) — an unconfigured portal sends nothing.</li>
 *   <li>Sending never slows down or breaks the screen that triggered it: it runs on a background thread and every
 *       failure is only logged. A device that has gone away (404 / 410) is removed from the list.</li>
 *   <li>The private key is never logged and never sent to the browser.</li>
 * </ul>
 */
@Service
public class WebPushService {

    private static final Logger LOG = LoggerFactory.getLogger(WebPushService.class);
    private static final int MAX_DEVICES_PER_USER = 10;

    private final PushSubscriptionRepository subs;
    private final AppUserRepository users;
    private final ObjectMapper json;
    private final String publicKey;
    private final String privateKey;
    private final String subject;
    private final ExecutorService pool = Executors.newFixedThreadPool(2, r -> {
        Thread t = new Thread(r, "web-push");
        t.setDaemon(true);
        return t;
    });
    private volatile PushService service;

    public WebPushService(PushSubscriptionRepository subs, AppUserRepository users, ObjectMapper json,
                          @Value("${app.push.public-key:}") String publicKey,
                          @Value("${app.push.private-key:}") String privateKey,
                          @Value("${app.push.subject:mailto:admin@example.com}") String subject) {
        this.subs = subs;
        this.users = users;
        this.json = json;
        this.publicKey = publicKey == null ? "" : publicKey.trim();
        this.privateKey = privateKey == null ? "" : privateKey.trim();
        this.subject = subject;
    }

    @PreDestroy
    void stop() {
        pool.shutdown();
    }

    public boolean enabled() {
        return !publicKey.isEmpty() && !privateKey.isEmpty();
    }

    /** the public (application server) key the browser needs to subscribe; empty when push is not configured */
    public String publicKey() {
        return enabled() ? publicKey : "";
    }

    /* ---------- devices ---------- */

    @Transactional
    public void subscribe(Long userId, String endpoint, String p256dh, String auth) {
        if (endpoint == null || !endpoint.startsWith("https://") || endpoint.length() > 700) throw ApiException.bad("Invalid device address");
        if (p256dh == null || p256dh.isBlank() || p256dh.length() > 200 || auth == null || auth.isBlank() || auth.length() > 100) {
            throw ApiException.bad("Invalid device keys");
        }
        // the same device always belongs to the person who signed in on it last
        subs.deleteByEndpoint(endpoint);
        PushSubscription s = new PushSubscription();
        s.setUserId(userId);
        s.setEndpoint(endpoint);
        s.setP256dh(p256dh);
        s.setAuth(auth);
        subs.save(s);
        // keep the newest few devices of one person
        java.util.List<PushSubscription> mine = subs.findByUserIdIn(Set.of(userId));
        if (mine.size() > MAX_DEVICES_PER_USER) {
            mine.stream().sorted(Comparator.comparing(PushSubscription::getCreatedAt)).limit(mine.size() - MAX_DEVICES_PER_USER).forEach(subs::delete);
        }
    }

    public void unsubscribe(Long userId, String endpoint) {
        if (endpoint == null || endpoint.isBlank()) return;
        subs.deleteByUserIdAndEndpoint(userId, endpoint);
    }

    /* ---------- sending ---------- */

    /** Sends one alert to every device of the given logins. Returns at once; the work happens on a background thread. */
    public void sendAsync(Collection<Long> userIds, String title, String body, String module, String tag) {
        if (!enabled() || userIds == null || userIds.isEmpty()) return;
        Set<Long> ids = new LinkedHashSet<>(userIds);
        pool.execute(() -> {
            try {
                send(ids, title, body, module, tag);
            } catch (RuntimeException e) {
                LOG.warn("Push alerts failed: {}", e.toString());
            }
        });
    }

    private void send(Set<Long> ids, String title, String body, String module, String tag) {
        PushService ps = pushService();
        if (ps == null) return;
        Map<Long, Role> roles = users.findAllById(ids).stream().collect(Collectors.toMap(AppUser::getId, AppUser::getRole, (a, b) -> a));
        for (PushSubscription s : subs.findByUserIdIn(ids)) {
            try {
                Map<String, Object> p = new LinkedHashMap<>();
                p.put("title", title);
                p.put("body", body == null ? "" : body);
                p.put("module", module);
                p.put("tag", tag);
                p.put("portal", roles.get(s.getUserId()) == Role.ADMIN ? "admin" : "teacher");
                byte[] payload = json.writeValueAsString(p).getBytes(StandardCharsets.UTF_8);
                var resp = ps.send(new Notification(s.getEndpoint(), s.getP256dh(), s.getAuth(), payload));
                int code = resp.getStatusLine().getStatusCode();
                if (code == 404 || code == 410) {
                    subs.deleteById(s.getId()); // the device uninstalled the app or revoked the permission
                } else if (code >= 400) {
                    LOG.warn("Push service answered {} for one device", code);
                }
            } catch (Exception e) {
                if (e instanceof InterruptedException) {
                    Thread.currentThread().interrupt();
                    return;
                }
                LOG.warn("Could not push to one device: {}", e.toString());
            }
        }
    }

    /** registers the BouncyCastle provider by name, so this class compiles even before the jar is resolved by the IDE */
    private static void ensureBouncyCastle() throws ReflectiveOperationException {
        if (Security.getProvider("BC") == null) {
            Security.addProvider((Provider) Class.forName("org.bouncycastle.jce.provider.BouncyCastleProvider").getDeclaredConstructor().newInstance());
        }
    }

    private PushService pushService() {
        PushService ps = service;
        if (ps == null) {
            synchronized (this) {
                ps = service;
                if (ps == null) {
                    try {
                        ensureBouncyCastle();
                        ps = new PushService(publicKey, privateKey, subject);
                        service = ps;
                    } catch (Exception e) {
                        LOG.error("Web Push keys are not valid (generate a pair with: npx web-push generate-vapid-keys): {}", e.toString());
                        return null;
                    }
                }
            }
        }
        return ps;
    }
}
