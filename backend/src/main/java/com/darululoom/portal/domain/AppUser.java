package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.Role;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Login account for the admin and for every teacher. Passwords are stored as BCrypt hashes. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "app_user")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 60)
    private String username;

    @JsonIgnore
    @Column(nullable = false)
    private String passwordHash;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Role role;

    private boolean active = true;

    /** true for a first-run / admin-set password: every API except "change password" is blocked until it is changed */
    private boolean mustChangePassword;

    /** tokens issued before this moment are rejected, so a password change signs out every old session */
    private LocalDateTime passwordChangedAt;

    private LocalDateTime createdAt = LocalDateTime.now();
}
