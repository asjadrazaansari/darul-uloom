package com.darululoom.portal.config;

import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.domain.PortalSetting;
import com.darululoom.portal.domain.SequenceCounter;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.repo.PortalSettingRepository;
import com.darululoom.portal.repo.SequenceRepository;
import com.darululoom.portal.service.MadarsaDocumentService;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** First-run seed: counters, settings row and the very first admin account. */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private static final Set<String> WEAK = Set.of("admin@123", "admin123", "password", "12345678", "admin1234");

    private final AppUserRepository users;
    private final SequenceRepository sequences;
    private final PortalSettingRepository settings;
    private final PasswordEncoder encoder;
    private final AppProperties props;
    private final MadarsaDocumentService madarsaDocs;

    @Override
    public void run(String... args) {
        for (String key : List.of("APP", "DON", "SBX", "STU", "BOX")) {
            if (!sequences.existsById(key)) sequences.save(new SequenceCounter(key, 0L));
        }
        if (!settings.existsById(1L)) settings.save(PortalSetting.defaults());

        try {
            madarsaDocs.seedOnce();
        } catch (RuntimeException e) {
            log.warn("Could not add the starter madarsa documents: {}", e.getMessage());
        }

        if (!users.existsByRole(Role.ADMIN)) {
            String pw = props.getAdmin().getPassword();
            boolean weak = pw == null || pw.length() < 8 || WEAK.contains(pw.toLowerCase());
            if (weak && props.getSecurity().isRequireStrongConfig()) {
                throw new IllegalStateException("ADMIN_PASSWORD must be at least 8 characters and must not be a well-known default");
            }
            AppUser admin = new AppUser();
            admin.setUsername(props.getAdmin().getUsername().trim().toLowerCase());
            admin.setPasswordHash(encoder.encode(pw));
            admin.setRole(Role.ADMIN);
            admin.setMustChangePassword(weak);
            users.save(admin);
            log.warn("Created the first admin account '{}'.{}", admin.getUsername(),
                weak ? " The password is weak, so a change is forced at first sign-in." : "");
        }
    }
}
