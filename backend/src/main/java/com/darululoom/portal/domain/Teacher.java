package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.TeacherStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "teacher")
public class Teacher {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 10)
    private String mobile;

    @Column(length = 150)
    private String email;

    @Column(length = 150)
    private String qualification;

    @Column(length = 150)
    private String subject;

    private LocalDate joinedAt;

    @Column(length = 300)
    private String address;

    private LocalDate dob;

    /** Principal, Sadar Mudarris … */
    @Column(length = 60)
    private String designation;

    /** 12 digits, stored encrypted (admin screens and the teacher's own portal only) */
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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TeacherStatus status = TeacherStatus.ACTIVE;

    /** the teacher's login (username + password hash) */
    @JsonIgnore
    @OneToOne(cascade = CascadeType.ALL, optional = false)
    @JoinColumn(name = "user_id", unique = true)
    private AppUser user;

    @JsonProperty("username")
    public String username() {
        return user == null ? null : user.getUsername();
    }
}
