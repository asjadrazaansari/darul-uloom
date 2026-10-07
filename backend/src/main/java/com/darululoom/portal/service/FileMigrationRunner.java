package com.darululoom.portal.service;

import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * After start, moves any file that is still stored inside the database to Cloudinary (in the background, so the
 * server is available at once). Does nothing when everything is already on Cloudinary.
 * Turn off with MIGRATE_FILES_ON_START=false.
 */
@Component
@RequiredArgsConstructor
public class FileMigrationRunner implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(FileMigrationRunner.class);
    private final FileService files;

    @Value("${MIGRATE_FILES_ON_START:true}")
    private boolean enabled;

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled || !files.cloudReady()) return;
        Thread t = new Thread(() -> {
            try {
                int[] r = files.migrateLegacyToCloud();
                if (r[0] > 0 || r[1] > 0) LOG.info("Files moved from the database to Cloudinary: {} moved, {} failed (failed ones are retried on the next start)", r[0], r[1]);
            } catch (RuntimeException e) {
                LOG.warn("File migration to Cloudinary stopped: {}", e.getMessage());
            }
        }, "file-migration");
        t.setDaemon(true);
        t.start();
    }
}
