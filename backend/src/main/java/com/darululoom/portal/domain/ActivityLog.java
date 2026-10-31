package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.LogKind;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Who did what, and when: every sign-in, sign-out and failed sign-in, every change anyone makes, and every time the
 * admin gives or takes back access. Lines are only ever added, never edited.
 * <p>
 * When a staff member works inside the admin screens through access the admin gave them, {@link #viaGrant} is true and
 * {@link #grantLabel} / {@link #grantedBy} say which access that was and who gave it, so the admin can always tell
 * "the admin did this" from "this was done from a staff account that had been given admin access".
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "activity_log", indexes = {
    @Index(name = "ix_activity_logged", columnList = "loggedAt"),
    @Index(name = "ix_activity_user", columnList = "userId")
})
public class ActivityLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private LocalDateTime loggedAt = LocalDateTime.now();

    /** the name shown to people ("Admin", a teacher's name, "Website", "WhatsApp") */
    @Column(length = 120)
    private String actor;

    @Column(nullable = false, length = 500)
    private String message;

    /** null only on lines written before tracking existed (they are tagged at start-up) */
    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private LogKind kind;

    /** app_user.id of the signed-in person; null for the website, WhatsApp and unknown sign-in attempts */
    private Long userId;

    @Column(length = 60)
    private String username;

    /** the person's REAL role (ADMIN / TEACHER) — a teacher working through granted access stays TEACHER here */
    @Column(length = 20)
    private String role;

    /** true = done from a staff account inside the admin screens, i.e. with access the admin gave */
    private boolean viaGrant;

    private Long grantId;

    @Column(length = 30)
    private String grantModule;

    @Column(length = 60)
    private String grantLabel;

    @Column(length = 60)
    private String grantedBy;

    @Column(length = 64)
    private String ip;

    /** short description of the browser / phone, e.g. "Chrome · Android" */
    @Column(length = 120)
    private String device;

    /** the technical request behind the line, e.g. "PUT /api/admin/students/12" */
    @Column(length = 200)
    private String request;
}
