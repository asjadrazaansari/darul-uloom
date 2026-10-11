package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.GalleryImage;
import com.darululoom.portal.repo.GalleryImageRepository;
import java.io.IOException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/** Website gallery pictures — uploaded by the admin, saved on Cloudinary. */
@Service
@RequiredArgsConstructor
public class GalleryService {

    private static final long MAX_BYTES = 10L * 1024 * 1024;
    static final String OLD_SEED_MARK = "/gallery/seed-";

    private final GalleryImageRepository repo;
    private final CloudinaryService cloud;
    private final LogService log;

    /** Pictures the admin uploaded. The built-in pictures ship with the website (public/gallery) and are not listed here. */
    @Transactional(readOnly = true)
    public List<GalleryImage> list() {
        return repo.findAllByOrderByAddedAtDesc().stream()
            .filter(g -> g.getPublicId() == null || !g.getPublicId().contains(OLD_SEED_MARK)) // copies an older version uploaded at start-up
            .toList();
    }

    @Transactional
    public GalleryImage add(String title, String category, MultipartFile f, String actor) {
        if (!cloud.enabled()) throw ApiException.bad("Cloudinary is not configured on the server (set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET)");
        if (title == null || title.isBlank()) throw ApiException.bad("Please enter a title");
        if (category == null || category.isBlank()) throw ApiException.bad("Please choose a category");
        if (f == null || f.isEmpty()) throw ApiException.bad("Please choose a picture");
        if (f.getSize() > MAX_BYTES) throw ApiException.bad("The picture is larger than 10 MB");
        byte[] bytes;
        try {
            bytes = f.getBytes();
        } catch (IOException e) {
            throw ApiException.bad("Could not read the uploaded file");
        }
        String type = FileService.detect(bytes);
        if (type == null || !type.startsWith("image/")) throw ApiException.bad("Only JPG / PNG / WEBP pictures are allowed");

        CloudinaryService.PublicStored up = cloud.uploadPublic(bytes, type, "gallery");
        GalleryImage g = new GalleryImage();
        g.setTitle(title.trim());
        g.setCategory(category.trim());
        g.setUrl(up.url());
        g.setPublicId(up.publicId());
        log.log(actor, "Added gallery picture \"" + g.getTitle() + "\"");
        return repo.save(g);
    }

    @Transactional
    public GalleryImage update(Long id, String title, String category, String actor) {
        GalleryImage g = repo.findById(id).orElseThrow(() -> ApiException.notFound("Picture not found"));
        if (title == null || title.isBlank()) throw ApiException.bad("Please enter a title");
        if (category == null || category.isBlank()) throw ApiException.bad("Please choose a category");
        g.setTitle(title.trim());
        g.setCategory(category.trim());
        log.log(actor, "Updated gallery picture \"" + g.getTitle() + "\"");
        return repo.save(g);
    }

    @Transactional
    public void delete(Long id, String actor) {
        GalleryImage g = repo.findById(id).orElseThrow(() -> ApiException.notFound("Picture not found"));
        log.log(actor, "Deleted gallery picture \"" + g.getTitle() + "\"");
        repo.delete(g); // removed from Cloudinary too (@PostRemove)
    }
}
