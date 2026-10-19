package com.darululoom.portal.web;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.LogService;
import com.darululoom.portal.service.WhatsAppService;
import com.darululoom.portal.service.WhatsAppService.Event;
import com.darululoom.portal.service.WhatsAppService.Result;
import com.darululoom.portal.service.WhatsAppService.Status;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** WhatsApp settings page. ADMIN ONLY (falls under "everything else under /api/admin" in SecurityConfig). */
@RestController
@RequestMapping("/api/admin/whatsapp")
@RequiredArgsConstructor
public class AdminWhatsAppController {

    private final WhatsAppService whatsapp;
    private final LogService log;

    public record TestRequest(String event, String mobile, List<String> variables) {}

    /** which message types are ready (the API key itself is never returned) */
    @GetMapping("/status")
    public Status status() {
        return whatsapp.status();
    }

    /** sends one real message to the given number so the admin can see the template works */
    @PostMapping("/test")
    public Result test(@RequestBody TestRequest r) {
        Event e = Event.byKey(r.event() == null ? "" : r.event());
        if (e == null) throw ApiException.bad("Unknown message type");
        List<String> vars = r.variables() == null ? List.of() : r.variables().stream().limit(10).toList();
        log.log(CurrentUser.actor(), "Sent a WhatsApp test message (" + e.key + ")");
        return whatsapp.sendNow(e, r.mobile(), vars);
    }
}
