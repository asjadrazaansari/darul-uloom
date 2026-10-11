package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One salary payment made to a non-teaching staff member (record keeping only). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "support_staff_payment")
public class SupportStaffPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "staff_id")
    private SupportStaff staff;

    /** the month the salary is for, e.g. 2026-10 */
    @Column(nullable = false, length = 7)
    private String forMonth;

    /** net amount actually paid (= base − absent deduction − other deduction + bonus). This is what counts as an expense. */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount = BigDecimal.ZERO;

    /** monthly salary the calculation started from */
    @Column(precision = 12, scale = 2)
    private BigDecimal base;

    /** days absent / unpaid in that month */
    private Integer absentDays;

    /** base ÷ days in month × absent days */
    @Column(precision = 12, scale = 2)
    private BigDecimal absentDeduction;

    /** advance / any other deduction */
    @Column(precision = 12, scale = 2)
    private BigDecimal otherDeduction;

    @Column(precision = 12, scale = 2)
    private BigDecimal bonus;

    /** Cash / UPI / Bank Transfer … */
    @Column(length = 30)
    private String mode;

    private LocalDate paidOn;

    @Column(length = 200)
    private String note;
}
