package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One permission the admin gave to one login: "this person may use this part of the portal (fully or view-only)
 * from startsAt until expiresAt (empty = until the admin removes it)". Nothing is deleted when it ends —
 * an expired or removed grant stays as history.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "access_grant", indexes = @Index(name = "ix_access_grant_user", columnList = "user_id"))
public class AccessGrant {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** app_user.id of the person who receives the access */
    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** the portal page key, e.g. "students" (see AccessModule) */
    @Column(nullable = false, length = 30)
    private String module;

    /** true = may only look (GET), false = may also add / change / delete */
    private boolean readOnly;

    @Column(nullable = false)
    private LocalDateTime startsAt = LocalDateTime.now();

    /** null = no end date */
    private LocalDateTime expiresAt;

    @Column(length = 200)
    private String note;

    @Column(length = 60)
    private String grantedBy;

    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime revokedAt;

    @Column(length = 60)
    private String revokedBy;

    public boolean activeAt(LocalDateTime t) {
        return revokedAt == null && !startsAt.isAfter(t) && (expiresAt == null || expiresAt.isAfter(t));
    }
}
