package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One bell notification for ONE login. When a website request arrives, one row is written for the admin and for
 * every staff member who holds an active access grant for that section (see NotificationService), so each person
 * has their own "read" state. Rows are only history afterwards — the request itself lives in its own table.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "portal_notification", indexes = @Index(name = "ix_portal_notification_user", columnList = "user_id, created_at"))
public class PortalNotification {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** app_user.id of the person who gets the notification */
    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** APPLICATION, DAWAT or SADQA */
    @Column(nullable = false, length = 20)
    private String kind;

    /** the portal page key it belongs to (see AccessModule), e.g. "applications" — decides who may still see it */
    @Column(nullable = false, length = 30)
    private String module;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(length = 300)
    private String body;

    /** application no. / request no., shown to the person */
    @Column(length = 40)
    private String refNo;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    /** null = not read yet */
    private LocalDateTime readAt;
}
