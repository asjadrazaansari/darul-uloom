package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Non-teaching staff (chief cook / bawarchi, chaprasi, watchman …). Only a record — they have no login. Admin only. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "support_staff")
public class SupportStaff {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    /** Chief Cook, Cook, Peon (Chaprasi), Watchman, Cleaner … */
    @Column(nullable = false, length = 80)
    private String role;

    @Column(length = 10)
    private String mobile;

    @Column(length = 300)
    private String address;

    private LocalDate dob;

    private LocalDate joinedAt;

    /** 12 digits, stored encrypted */
    @Convert(converter = EncryptedStringConverter.class)
    @Column(length = 255)
    private String aadhaar;

    /** ABCDE1234F, stored encrypted */
    @Convert(converter = EncryptedStringConverter.class)
    @Column(length = 255)
    private String pan;

    /** monthly salary in rupees */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal salary = BigDecimal.ZERO;

    @Column(nullable = false)
    private boolean active = true;

    @Column(length = 500)
    private String notes;
}
