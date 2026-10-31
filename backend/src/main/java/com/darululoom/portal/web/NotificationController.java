package com.darululoom.portal.web;

import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.NotificationService;
import com.darululoom.portal.service.NotificationService.Feed;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The bell. Lives under /api/auth (any signed-in person) because a staff member sees it both in their own teacher
 * portal and inside the admin screens they were given. Everything is limited to the caller's own notifications and
 * to the sections they hold at this moment.
 */
@RestController
@RequestMapping("/api/auth/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notifications;

    @GetMapping
    public Feed feed(@RequestParam(defaultValue = "30") int limit) {
        return notifications.feed(CurrentUser.get(), limit);
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void read(@PathVariable Long id) {
        notifications.markRead(CurrentUser.get(), id);
    }

    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void readAll() {
        notifications.markAllRead(CurrentUser.get());
    }
}
