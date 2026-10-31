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

    /** name of the bank, e.g. State Bank of India */
    @Column(length = 100)
    private String bankName;

    /** name as it appears on the bank account */
    @Column(length = 120)
    private String accountHolder;

    /** 9-18 digits, stored encrypted */
    @Convert(converter = EncryptedStringConverter.class)
    @Column(length = 255)
    private String accountNumber;

    /** 11 characters, e.g. SBIN0001234 */
    @Column(length = 11)
    private String ifsc;

    /** monthly salary in rupees */
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal salary = BigDecimal.ZERO;

    @Column(nullable = false)
    private boolean active = true;

    @Column(length = 500)
    private String notes;

    /** temporary helper for a function / event (volunteer, extra hand): no salary, only name, mobile and an ID card */
    @Column(name = "temporary_staff", nullable = false)
    private boolean temporary = false;

    /** which function / event the temporary helper is for */
    @Column(length = 120)
    private String eventName;

    /** the helper's ID card is valid until this date */
    private LocalDate validTill;
}
