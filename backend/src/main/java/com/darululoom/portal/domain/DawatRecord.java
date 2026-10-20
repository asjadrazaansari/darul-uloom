package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One Dawat record: whose dawat it is, contact details, why (Fatiha, Quran Khwani ...),
 * when the students were taken and when they are due to be taken next.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "dawat_record")
public class DawatRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** whose dawat it is */
    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 300)
    private String address;

    @Column(length = 15)
    private String mobile;

    /** Fatiha, Quran Khwani, Milad / Naat, Khatm-e-Quran, Niyaz / Dawat, Other */
    @Column(nullable = false, length = 40)
    private String purpose;

    /** why exactly: e.g. "Fatiha for the late Haji Saleem, 3rd day" */
    @Column(length = 300)
    private String reason;

    /** when the students were taken (null = not yet taken) */
    private LocalDate takenDate;

    /** time of day the students were taken (optional) */
    private LocalTime takenTime;

    /** when they are going to be taken next (null = nothing scheduled) */
    private LocalDate nextDate;

    /** time of day they are to be taken next (optional) */
    private LocalTime nextTime;

    /** how many students were / are to be taken (null = not noted) */
    private Integer studentCount;

    /** money given at the dawat (optional) — also saved as received collection under "Maintenance" */
    @Column(precision = 12, scale = 2)
    private BigDecimal amount;

    /** reference (DON-…) of the collection entry created for that amount */
    @Column(length = 30)
    private String donationRef;

    @Column(length = 500)
    private String notes;

    /**
     * Approval state: PENDING (website request waiting for the office), ACCEPTED (confirmed, the normal state of
     * everything the office enters itself) or REJECTED.
     */
    @Column(nullable = false, length = 12, columnDefinition = "VARCHAR(12) NOT NULL DEFAULT 'ACCEPTED'")
    private String status = "ACCEPTED";

    /** admin who accepted / rejected the request */
    @Column(length = 60)
    private String reviewedBy;

    private LocalDateTime reviewedAt;

    @Column(length = 60)
    private String createdBy;

    private LocalDateTime createdAt = LocalDateTime.now();
}
