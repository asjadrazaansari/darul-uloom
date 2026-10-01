package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Any other expense (ration, stationery, transport…). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "expense", indexes = @Index(name = "ix_expense_date", columnList = "expense_date"))
public class Expense {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "expense_date", nullable = false)
    private LocalDate date;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(length = 300)
    private String description;

    @Column(length = 120)
    private String paidTo;
}
