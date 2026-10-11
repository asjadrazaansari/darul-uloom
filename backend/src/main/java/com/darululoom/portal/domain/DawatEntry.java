package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One Dawat entry: from which date, for how many students, and why. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "dawat_entry")
public class DawatEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** the date the dawat is required from */
    @Column(nullable = false)
    private LocalDate fromDate;

    /** number of students */
    @Column(nullable = false)
    private int students;

    @Column(nullable = false, length = 300)
    private String reason;

    @Column(length = 300)
    private String notes;

    @Column(length = 60)
    private String createdBy;

    private LocalDateTime createdAt = LocalDateTime.now();
}
