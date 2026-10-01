package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.RequestStatus;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A request for a Sadqa Box made on the website. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "sadqa_request", indexes = @Index(name = "ix_sadqa_request_status", columnList = "status"))
public class SadqaRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** e.g. SBX-2026-000001 */
    @Column(nullable = false, unique = true, length = 30)
    private String requestNo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RequestStatus status = RequestStatus.REQUEST_RECEIVED;

    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 10)
    private String mobile;

    @Column(length = 150)
    private String email;

    @Column(length = 30)
    private String locationType;

    @Column(length = 150)
    private String placeName;

    @Column(length = 300)
    private String address;

    @Column(length = 120)
    private String area;

    @Column(length = 80)
    private String city;

    @Column(length = 6)
    private String pin;

    private int boxes = 1;

    @Column(length = 40)
    private String frequency;

    @Column(length = 30)
    private String contactTime;

    @Column(length = 500)
    private String note;

    @Column(length = 1000)
    private String remarks;

    private LocalDateTime decidedAt;
}
