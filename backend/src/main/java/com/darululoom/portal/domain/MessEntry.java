package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.Meal;
import com.darululoom.portal.common.Enums.MessStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** What is planned / cooked in the hostel kitchen, and what it cost. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "mess_entry", indexes = @Index(name = "ix_mess_date", columnList = "mess_date"))
public class MessEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mess_date", nullable = false)
    private LocalDate date;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Meal meal;

    @Column(nullable = false, length = 200)
    private String dish;

    private int persons;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal estCost = BigDecimal.ZERO;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal actualCost = BigDecimal.ZERO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MessStatus status = MessStatus.PLANNED;

    @Column(length = 300)
    private String notes;
}
