package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * One Fatiha / Dawat visit: madarsa students taken out for Fatiha, Quran Khwani, Milad etc.
 * Records on whose behalf the invitation was, who came to take the students, when, for what,
 * and how many students went.
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "fatiha_visit")
public class FatihaVisit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private LocalDate visitDate;

    /** optional, free text such as "4:30 PM" */
    @Column(length = 20)
    private String visitTime;

    /** Fatiha, Quran Khwani, Milad, Khatm, Niyaz, Other */
    @Column(nullable = false, length = 40)
    private String purpose;

    /** what exactly was recited / the occasion: e.g. "Fatiha for the late Haji Saleem, 3rd day" */
    @Column(length = 300)
    private String details;

    /** on whose behalf the dawat is (family / person) */
    @Column(nullable = false, length = 120)
    private String onBehalfOf;

    /** who came to take the students */
    @Column(nullable = false, length = 120)
    private String visitorName;

    @Column(length = 15)
    private String mobile;

    @Column(length = 300)
    private String address;

    @Column(nullable = false)
    private int studentsCount;

    /** optional names of the students who went */
    @Column(length = 1000)
    private String studentNames;

    /** teacher / senior student who accompanied them */
    @Column(length = 120)
    private String accompaniedBy;

    /** hadiya / offering received, if any */
    @Column(precision = 12, scale = 2)
    private BigDecimal hadiya;

    @Column(length = 500)
    private String notes;

    @Column(length = 60)
    private String createdBy;

    private LocalDateTime createdAt = LocalDateTime.now();
}
