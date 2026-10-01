package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.BillStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Light bill, water bill, internet… */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "bill", indexes = @Index(name = "ix_bill_due", columnList = "dueDate"))
public class Bill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 60)
    private String kind;

    /** e.g. "May 2026" */
    @Column(name = "bill_period", length = 40)
    private String period;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false)
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private BillStatus status = BillStatus.PENDING;

    private LocalDate paidOn;

    @Column(length = 30)
    private String mode;

    @Column(length = 80)
    private String ref;

    @Column(length = 300)
    private String notes;
}
