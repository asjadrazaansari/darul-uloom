package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.ApplicationStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** An online admission application submitted from the website. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "admission_application", indexes = {
    @Index(name = "ix_app_status", columnList = "status"),
    @Index(name = "ix_app_submitted", columnList = "submittedAt")
})
public class AdmissionApplication {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** e.g. DRLM-2026-000123 */
    @Column(nullable = false, unique = true, length = 30)
    private String appNo;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ApplicationStatus status = ApplicationStatus.UNDER_REVIEW;

    @Column(nullable = false)
    private LocalDateTime submittedAt = LocalDateTime.now();

    @Column(nullable = false, length = 60)
    private String program;

    @Embedded
    private StudentInfo student;

    @Embedded
    private AddressInfo address;

    /** Aadhaar / PAN columns are 120 wide because they hold the encrypted form */
    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fullName", column = @Column(name = "father_name", length = 120)),
        @AttributeOverride(name = "occupation", column = @Column(name = "father_occupation", length = 80)),
        @AttributeOverride(name = "qualification", column = @Column(name = "father_qualification", length = 80)),
        @AttributeOverride(name = "annualIncome", column = @Column(name = "father_income", precision = 12, scale = 2)),
        @AttributeOverride(name = "mobile", column = @Column(name = "father_mobile", length = 10)),
        @AttributeOverride(name = "aadhaar", column = @Column(name = "father_aadhaar", length = 120)),
        @AttributeOverride(name = "pan", column = @Column(name = "father_pan", length = 120))
    })
    private ParentInfo father;

    @Embedded
    @AttributeOverrides({
        @AttributeOverride(name = "fullName", column = @Column(name = "mother_name", length = 120)),
        @AttributeOverride(name = "occupation", column = @Column(name = "mother_occupation", length = 80)),
        @AttributeOverride(name = "qualification", column = @Column(name = "mother_qualification", length = 80)),
        @AttributeOverride(name = "annualIncome", column = @Column(name = "mother_income", precision = 12, scale = 2)),
        @AttributeOverride(name = "mobile", column = @Column(name = "mother_mobile", length = 10)),
        @AttributeOverride(name = "aadhaar", column = @Column(name = "mother_aadhaar", length = 120)),
        @AttributeOverride(name = "pan", column = @Column(name = "mother_pan", length = 120))
    })
    private ParentInfo mother;

    @Embedded
    private EducationInfo education;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "photo_file_id")
    private StoredFile photo;

    private boolean studentAccepted;
    private boolean parentAccepted;
    private LocalDateTime studentAcceptedAt;
    private LocalDateTime parentAcceptedAt;

    @Column(length = 10)
    private String termsVersion = "1.0";

    /** office remarks shown to the applicant on the status page */
    @Column(length = 1000)
    private String remarks;

    private LocalDateTime decidedAt;

    @JsonProperty("photoFileId")
    public Long photoFileId() {
        return photo == null ? null : photo.getId();
    }
}
