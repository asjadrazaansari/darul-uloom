package com.darululoom.portal.service;

import com.darululoom.portal.common.Enums.LogKind;
import com.darululoom.portal.repo.ActivityLogRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Lines written before tracking existed have no type. At start-up they are tagged once (sign-ins, website / WhatsApp
 * lines, everything else = changes) so the filters on the Activity Tracking page also work for the old history.
 * Does nothing when there is nothing left to tag.
 */
@Component
@RequiredArgsConstructor
public class ActivityLogBackfill implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(ActivityLogBackfill.class);
    private final ActivityLogRepository repo;

    @Override
    public void run(ApplicationArguments args) {
        try {
            int n = repo.backfillSignIns(LogKind.LOGIN, "Signed in")
                + repo.backfillSystem(LogKind.SYSTEM, List.of("Website", "WhatsApp"))
                + repo.backfillChanges(LogKind.CHANGE);
            if (n > 0) LOG.info("Activity log: tagged {} older line(s) with their type", n);
        } catch (RuntimeException e) {
            LOG.warn("Could not tag the older activity lines: {}", e.getMessage());
        }
    }
}
