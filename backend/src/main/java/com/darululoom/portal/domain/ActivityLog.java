package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Who did what, and when. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "activity_log", indexes = @Index(name = "ix_activity_logged", columnList = "loggedAt"))
public class ActivityLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private LocalDateTime loggedAt = LocalDateTime.now();

    @Column(length = 120)
    private String actor;

    @Column(nullable = false, length = 500)
    private String message;
}
