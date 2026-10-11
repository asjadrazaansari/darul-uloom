package com.darululoom.portal.web;

import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.AccessService;
import com.darululoom.portal.service.AccessService.ExpiryRequest;
import com.darululoom.portal.service.AccessService.GrantRequest;
import com.darululoom.portal.service.AccessService.GrantView;
import com.darululoom.portal.service.AccessService.ModuleView;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Access control. ADMIN ONLY — SecurityConfig puts /api/admin/access/** before every grantable rule,
 * so nobody can give themselves (or anyone else) more access with an access grant.
 */
@RestController
@RequestMapping("/api/admin/access")
@RequiredArgsConstructor
public class AdminAccessController {

    private final AccessService access;

    public record Overview(List<ModuleView> modules, List<GrantView> grants) {}

    /** every section that can be given, plus all grants (active, scheduled, expired and removed) */
    @GetMapping
    public Overview overview() {
        return new Overview(AccessService.modules(), access.list());
    }

    /** body: teacherId, modules (["students", ...] or ["all"]), readOnly, then EITHER forHours OR expiresAt; leave both empty for "until removed" */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public List<GrantView> grant(@RequestBody GrantRequest r) {
        return access.grant(r, CurrentUser.actor());
    }

    /** change when one grant ends (both fields empty = until removed) */
    @PutMapping("/{id}/expiry")
    public GrantView expiry(@PathVariable Long id, @RequestBody ExpiryRequest r) {
        return access.changeExpiry(id, r, CurrentUser.actor());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@PathVariable Long id) {
        access.revoke(id, CurrentUser.actor());
    }

    /** take back everything one staff member currently has */
    @DeleteMapping("/teacher/{teacherId}")
    public Map<String, Integer> revokeAll(@PathVariable Long teacherId) {
        return Map.of("removed", access.revokeAll(teacherId, CurrentUser.actor()));
    }
}
