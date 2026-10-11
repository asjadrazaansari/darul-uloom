package com.darululoom.portal.service;

import com.darululoom.portal.domain.GalleryImage;
import com.darululoom.portal.repo.GalleryImageRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * OPTIONAL one-time clean-up. An older version of this project uploaded the built-in website pictures to Cloudinary at
 * every start. Built-in pictures now stay in the project (frontend/public/gallery) and are never uploaded.
 * Those old copies are already hidden from the gallery lists; to also delete them from Cloudinary and the database,
 * start the backend once with PURGE_SEEDED_GALLERY=true (then remove the setting). Pictures added by the admin are never touched.
 */
@Component
@RequiredArgsConstructor
public class GallerySeedCleanupRunner implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(GallerySeedCleanupRunner.class);
    private final GalleryImageRepository repo;

    @Value("${PURGE_SEEDED_GALLERY:false}")
    private boolean enabled;

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) return;
        Thread t = new Thread(() -> {
            try {
                List<GalleryImage> old = repo.findByPublicIdContaining(GalleryService.OLD_SEED_MARK);
                for (GalleryImage g : old) repo.delete(g); // the Cloudinary copy is removed too (@PostRemove)
                LOG.info("Removed {} built-in gallery copies that an older version had uploaded to Cloudinary", old.size());
            } catch (RuntimeException e) {
                LOG.warn("Gallery clean-up stopped: {}", e.getMessage());
            }
        }, "gallery-seed-cleanup");
        t.setDaemon(true);
        t.start();
    }
}
