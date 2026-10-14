package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.BoxStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One physical Sadqa Box in the register. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "sadqa_box")
public class SadqaBox {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** e.g. SB-001 */
    @Column(nullable = false, unique = true, length = 30)
    private String serial;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "request_id")
    private SadqaRequest request;

    @Column(nullable = false, length = 120)
    private String holderName;

    @Column(length = 10)
    private String mobile;

    @Column(length = 150)
    private String place;

    /** locality / mohalla the box sits in — used by the portal to filter and sort the register area-wise */
    @Column(length = 150)
    private String area;

    @Column(length = 400)
    private String address;

    private LocalDate issuedOn;

    @Column(length = 40)
    private String frequency;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BoxStatus status = BoxStatus.ACTIVE;

    @Column(length = 300)
    private String notes;

    /** who inspected the box last */
    @Column(length = 120)
    private String inspectedBy;

    /** where the box is kept, e.g. Office */
    @Column(length = 150)
    private String boxPlace;

    private LocalDate lastInspected;

    /** Excellent / Good / Fair / Needs repair / Damaged */
    @Column(name = "box_condition", length = 40)
    private String condition;

    @JsonProperty("requestNo")
    public String requestNo() {
        return request == null ? null : request.getRequestNo();
    }
}
