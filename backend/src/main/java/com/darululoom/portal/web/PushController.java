package com.darululoom.portal.web;

import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.WebPushService;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** A phone or browser asks for (or stops) alerts for the signed-in person. Any signed-in login may do this for itself only. */
@RestController
@RequestMapping("/api/auth/push")
@RequiredArgsConstructor
public class PushController {

    private final WebPushService push;

    public record Keys(String p256dh, String auth) {}

    public record Subscribe(String endpoint, Keys keys) {}

    public record Unsubscribe(String endpoint) {}

    /** the public key the browser needs; "enabled": false when the admin has not set the keys up yet */
    @GetMapping("/key")
    public Map<String, Object> key() {
        return Map.of("enabled", push.enabled(), "key", push.publicKey());
    }

    @PostMapping("/subscribe")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void subscribe(@RequestBody Subscribe s) {
        push.subscribe(CurrentUser.get().id(), s.endpoint(), s.keys() == null ? null : s.keys().p256dh(), s.keys() == null ? null : s.keys().auth());
    }

    @PostMapping("/unsubscribe")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unsubscribe(@RequestBody Unsubscribe u) {
        push.unsubscribe(CurrentUser.get().id(), u.endpoint());
    }
}
