package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One phone / browser that agreed to receive push alerts for one login (Web Push subscription). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "push_subscription", indexes = @Index(name = "ix_push_subscription_user", columnList = "user_id"))
public class PushSubscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** the push service address of this device (it identifies the device) */
    @Column(nullable = false, length = 700)
    private String endpoint;

    @Column(nullable = false, length = 200)
    private String p256dh;

    @Column(nullable = false, length = 100)
    private String auth;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
