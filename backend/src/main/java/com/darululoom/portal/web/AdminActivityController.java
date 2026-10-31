package com.darululoom.portal.web;

import com.darululoom.portal.common.Enums.LogKind;
import com.darululoom.portal.service.ActivityService;
import com.darululoom.portal.service.ActivityService.ActivityPage;
import com.darululoom.portal.service.ActivityService.Person;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Activity tracking. ADMIN ONLY: it is not one of the sections the admin can hand out (see AccessModule), so a staff
 * member can never read the log — including the lines about their own work.
 */
@RestController
@RequestMapping("/api/admin/activity")
@RequiredArgsConstructor
public class AdminActivityController {

    private final ActivityService activity;

    /**
     * The log, newest first, 50 per page. All filters are optional.
     * kind = comma-separated LOGIN, LOGOUT, LOGIN_FAILED, CHANGE, ACCESS, SYSTEM · user = app_user id ·
     * viaAccess = true to see only what was done from a staff account using access the admin gave ·
     * from / to = yyyy-MM-dd (both days included) · q = text in the line, the name or the IP.
     */
    @GetMapping
    public ActivityPage list(
        @RequestParam(required = false) List<LogKind> kind,
        @RequestParam(required = false) Long user,
        @RequestParam(required = false) Boolean viaAccess,
        @RequestParam(required = false) LocalDate from,
        @RequestParam(required = false) LocalDate to,
        @RequestParam(required = false) String q,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "50") int size) {
        return activity.search(kind, user, viaAccess, from, to, q, page, size);
    }

    /** every login account: last sign-in (when, from where), counts, and the access it holds right now */
    @GetMapping("/people")
    public List<Person> people() {
        return activity.people();
    }
}
