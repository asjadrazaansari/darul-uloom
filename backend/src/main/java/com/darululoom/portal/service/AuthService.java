package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.dto.Dtos.ChangeCredentials;
import com.darululoom.portal.dto.Dtos.LoginRequest;
import com.darululoom.portal.dto.Dtos.LoginResponse;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.repo.TeacherRepository;
import com.darululoom.portal.security.AuthUser;
import com.darululoom.portal.security.JwtService;
import com.darululoom.portal.security.LoginThrottle;
import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private static final Logger LOG = LoggerFactory.getLogger(AuthService.class);

    private final AppUserRepository users;
    private final TeacherRepository teachers;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final LogService log;
    private final LoginThrottle throttle;
    private final String dummyHash;

    public AuthService(AppUserRepository users, TeacherRepository teachers, PasswordEncoder encoder, JwtService jwt,
                       LogService log, LoginThrottle throttle) {
        this.users = users;
        this.teachers = teachers;
        this.encoder = encoder;
        this.jwt = jwt;
        this.log = log;
        this.throttle = throttle;
        this.dummyHash = encoder.encode("not-a-real-password");
    }

    @Transactional
    public LoginResponse login(LoginRequest r, String ip) {
        String key = r.username().trim().toLowerCase();
        throttle.check(ip, key);

        AppUser user = users.findByUsernameIgnoreCase(key).orElse(null);
        // always run one BCrypt comparison so the response time does not reveal whether the user exists
        boolean ok = encoder.matches(r.password(), user != null ? user.getPasswordHash() : dummyHash) && user != null && user.isActive();
        if (!ok) {
            throttle.fail(ip, key);
            LOG.warn("Failed sign-in for '{}' from {}", safe(key), ip);
            throw ApiException.unauthorized("Incorrect username or password");
        }

        Long teacherId = null;
        String name = "Admin";
        if (user.getRole() == Role.TEACHER) {
            Teacher t = teachers.findByUser_Id(user.getId()).orElseThrow(() -> ApiException.unauthorized("Incorrect username or password"));
            teacherId = t.getId();
            name = t.getName();
        }
        throttle.success(ip, key);
        LOG.info("Sign-in: '{}' ({}) from {}", safe(key), user.getRole(), ip);
        log.log(name, "Signed in");
        return new LoginResponse(jwt.generate(user, teacherId, name), user.getRole().name(), name, teacherId, user.isMustChangePassword());
    }

    /**
     * Lets the signed-in person change their own password (and, for the admin, the username).
     * Every token issued before this moment stops working, so the person signs in again.
     */
    @Transactional
    public void changeCredentials(AuthUser me, ChangeCredentials c) {
        AppUser u = users.findById(me.id()).orElseThrow(() -> ApiException.unauthorized("Please sign in"));
        if (!encoder.matches(c.currentPassword(), u.getPasswordHash())) throw ApiException.bad("Current password is incorrect");

        boolean changed = false;
        if (c.newUsername() != null && !c.newUsername().isBlank() && !c.newUsername().equalsIgnoreCase(u.getUsername())) {
            if (me.role() != Role.ADMIN) throw ApiException.forbidden("Only the admin can change the username");
            if (users.existsByUsernameIgnoreCase(c.newUsername())) throw ApiException.conflict("This username is already taken");
            u.setUsername(c.newUsername().trim().toLowerCase());
            changed = true;
        }
        if (c.newPassword() != null && !c.newPassword().isBlank()) {
            if (encoder.matches(c.newPassword(), u.getPasswordHash())) throw ApiException.bad("Choose a password different from the current one");
            if (c.newPassword().equalsIgnoreCase(u.getUsername())) throw ApiException.bad("The password must not be the same as the username");
            u.setPasswordHash(encoder.encode(c.newPassword()));
            u.setMustChangePassword(false);
            changed = true;
        } else if (u.isMustChangePassword()) {
            throw ApiException.bad("Please choose a new password");
        }
        if (changed) {
            u.setPasswordChangedAt(LocalDateTime.now());
            users.save(u);
            log.log(me.displayName(), "Changed own login details");
        }
    }

    /** keeps log lines single-line and harmless (no control characters from attacker-controlled input) */
    private static String safe(String s) {
        String t = s.replaceAll("[^\\w.@-]", "?");
        return t.length() > 60 ? t.substring(0, 60) : t;
    }
}
