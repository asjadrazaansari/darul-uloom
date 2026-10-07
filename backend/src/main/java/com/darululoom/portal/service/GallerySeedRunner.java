package com.darululoom.portal.service;

import com.darululoom.portal.domain.GalleryImage;
import com.darululoom.portal.repo.GalleryImageRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/**
 * On every start: uploads the built-in website gallery pictures (classpath:gallery-seed/) to Cloudinary and records
 * them in the gallery_image table. A picture that is already recorded is skipped, so this is safe to run each time
 * and only uploads what is missing. Does nothing while Cloudinary is not configured.
 * Turn off with SEED_GALLERY_ON_START=false.
 */
@Component
@RequiredArgsConstructor
public class GallerySeedRunner implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(GallerySeedRunner.class);
    private final GalleryImageRepository repo;
    private final CloudinaryService cloud;

    @Value("${SEED_GALLERY_ON_START:true}")
    private boolean enabled;

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) return;
        if (!cloud.enabled()) {
            LOG.warn("Gallery seeding skipped: Cloudinary is not configured (set CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET)");
            return;
        }
        Thread t = new Thread(this::seed, "gallery-seed");
        t.setDaemon(true);
        t.start();
    }

    private void seed() {
        int ok = 0, skipped = 0, failed = 0;
        try {
            JsonNode list = new ObjectMapper().readTree(new ClassPathResource("gallery-seed/manifest.json").getInputStream());
            for (JsonNode n : list) {
                String file = n.path("file").asText();
                String name = "seed-" + file.replaceAll("\\.[^.]+$", "");
                try {
                    if (repo.existsByPublicId(cloud.publicIdFor("gallery", name))) {
                        skipped++;
                        continue;
                    }
                    byte[] bytes = new ClassPathResource("gallery-seed/" + file).getInputStream().readAllBytes();
                    String type = FileService.detect(bytes);
                    if (type == null || !type.startsWith("image/")) throw new IllegalStateException("not an image");
                    CloudinaryService.PublicStored up = cloud.uploadPublic(bytes, type, "gallery", name);
                    GalleryImage g = new GalleryImage();
                    g.setTitle(n.path("title").asText());
                    g.setCategory(n.path("category").asText());
                    g.setUrl(up.url());
                    g.setPublicId(up.publicId());
                    repo.save(g);
                    ok++;
                } catch (Exception e) {
                    failed++;
                    LOG.warn("Gallery picture {} could not be uploaded: {}", file, e.getMessage());
                }
            }
            LOG.info("Gallery seeding done: {} uploaded to Cloudinary, {} already there, {} failed (retried on next start)", ok, skipped, failed);
        } catch (Exception e) {
            LOG.warn("Gallery seeding stopped: {}", e.getMessage());
        }
    }
}
