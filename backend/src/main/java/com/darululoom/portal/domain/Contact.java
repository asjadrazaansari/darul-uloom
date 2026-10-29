package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A contact the office added by hand (name + mobile). Donors are not stored here: they are read from the donations. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "contact", indexes = @Index(name = "ix_contact_mobile", columnList = "mobile"))
public class Contact {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 10)
    private String mobile;

    @Column(length = 60)
    private String createdBy;

    private LocalDateTime createdAt = LocalDateTime.now();
}
