package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A salary that was actually paid to a teacher for one month. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "salary_record",
    uniqueConstraints = @UniqueConstraint(name = "uq_salary_teacher_month", columnNames = {"teacher_id", "salary_month"}))
public class SalaryRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id")
    private Teacher teacher;

    /** "2026-05" */
    @Column(name = "salary_month", nullable = false, length = 7)
    private String month;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal base = BigDecimal.ZERO;

    private long unpaidDays;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal leaveDeduction = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal bonus = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal otherDeduction = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal net = BigDecimal.ZERO;

    @Column(nullable = false)
    private LocalDate paidOn;

    @Column(length = 30)
    private String mode;

    @Column(length = 80)
    private String ref;

    @Column(length = 300)
    private String notes;

    @Column(length = 120)
    private String paidBy;

    @JsonProperty("teacherId")
    public Long teacherId() {
        return teacher == null ? null : teacher.getId();
    }
}
