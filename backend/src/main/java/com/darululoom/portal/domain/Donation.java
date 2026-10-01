package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.DonationStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * A donation pledge made on the website. It becomes real collection only when the office marks it
 * RECEIVED after the money has actually arrived.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "donation", indexes = @Index(name = "ix_donation_status", columnList = "status"))
public class Donation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** e.g. DON-2026-000001 */
    @Column(nullable = false, unique = true, length = 30)
    private String referenceNo;

    private LocalDateTime createdAt = LocalDateTime.now();

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private DonationStatus status = DonationStatus.AWAITING_PAYMENT;

    @Column(nullable = false, length = 80)
    private String purpose;

    @Column(length = 80)
    private String purposeUrdu;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(length = 30)
    private String mode;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 10)
    private String mobile;

    @Column(length = 150)
    private String email;

    @Column(length = 80)
    private String city;

    /** donor asked not to be shown publicly */
    private boolean anonymous;

    /** name for Esaal-e-Sawab */
    @Column(length = 150)
    private String esaal;

    @Column(length = 500)
    private String note;

    private LocalDate receivedAt;

    @Column(precision = 12, scale = 2)
    private BigDecimal receivedAmount;

    @Column(length = 80)
    private String receiptRef;
}
