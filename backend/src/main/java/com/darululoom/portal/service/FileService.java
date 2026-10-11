package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.repo.StoredFileRepository;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class FileService {

    private static final long MAX_BYTES = 10L * 1024 * 1024;
    private final StoredFileRepository repo;
    private final CloudinaryService cloud;

    /** Saves a photo (JPG / PNG / WEBP / GIF) or PDF. The real file header is checked, not just the name. */
    @Transactional
    public StoredFile store(MultipartFile f) {
        if (f == null || f.isEmpty()) throw ApiException.bad("The uploaded file is empty");
        if (f.getSize() > MAX_BYTES) throw ApiException.bad("A file is larger than 10 MB");
        byte[] bytes;
        try {
            bytes = f.getBytes();
        } catch (IOException e) {
            throw ApiException.bad("Could not read the uploaded file");
        }
        String type = detect(bytes);
        if (type == null) throw ApiException.bad("Only photos (JPG / PNG / WEBP) and PDF files are allowed");

        StoredFile s = new StoredFile();
        s.setFileName(cleanName(f.getOriginalFilename()));
        s.setContentType(type);
        s.setSizeBytes(bytes.length);
        put(s, bytes);
        return repo.save(s);
    }

    /** cloudResourceType of a file that ships with the project (resources/seed-docs): kept in the database, never sent to Cloudinary. */
    public static final String LOCAL = "local";

    /**
     * Saves a file that SHIPS WITH THE PROJECT (first-run seed documents). It is NOT uploaded to Cloudinary: only what
     * the admin uploads later goes there. It is marked LOCAL so the Cloudinary migration leaves it alone.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public StoredFile storeBuiltIn(String fileName, byte[] bytes) {
        String type = bytes == null ? null : detect(bytes);
        if (type == null) throw ApiException.bad("Only photos (JPG / PNG / WEBP) and PDF files are allowed");
        StoredFile s = new StoredFile();
        s.setFileName(cleanName(fileName));
        s.setContentType(type);
        s.setSizeBytes(bytes.length);
        s.setContent(bytes);
        s.setCloudPublicId(null);
        s.setCloudResourceType(LOCAL);
        return repo.save(s);
    }

    @Transactional(readOnly = true)
    public StoredFile get(Long id) {
        return repo.findById(id).orElseThrow(() -> ApiException.notFound("File not found"));
    }

    /** True when Cloudinary is configured (the only place new files are kept). */
    public boolean cloudReady() {
        return cloud.enabled();
    }

    /**
     * Every new file goes to Cloudinary (private "authenticated" asset). The database keeps only the address
     * (cloudPublicId) and the file's name / type / size — never the file itself, so the database stays small and fast.
     */
    private void put(StoredFile s, byte[] bytes) {
        if (!cloud.enabled()) {
            throw ApiException.bad("File storage is not configured on the server (set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET)");
        }
        CloudinaryService.Stored st = cloud.upload(bytes, s.getContentType(), s.getFileName());
        s.setCloudPublicId(st.publicId());
        s.setCloudResourceType(st.resourceType());
        s.setContent(null);
    }

    /**
     * Moves files that were saved inside the database earlier (before Cloudinary was switched on) to Cloudinary,
     * then empties their database column. Safe to run again: only rows without a Cloudinary address are touched,
     * and a file that fails stays in the database untouched.
     * @return {moved, failed}
     */
    public int[] migrateLegacyToCloud() {
        if (!cloud.enabled()) return new int[] {0, 0};
        int moved = 0, failed = 0;
        for (Long id : repo.legacyIds()) {
            try {
                StoredFile s = repo.findById(id).orElse(null);
                if (s == null || s.getCloudPublicId() != null) continue;
                byte[] bytes = s.getContent();
                if (bytes == null || bytes.length == 0) continue;
                CloudinaryService.Stored st = cloud.upload(bytes, s.getContentType(), s.getFileName());
                s.setCloudPublicId(st.publicId());
                s.setCloudResourceType(st.resourceType());
                s.setContent(null);
                repo.save(s);
                moved++;
            } catch (RuntimeException e) {
                failed++;
                org.slf4j.LoggerFactory.getLogger(FileService.class).warn("Could not move file {} to Cloudinary: {}", id, e.getMessage());
            }
        }
        return new int[] {moved, failed};
    }

    /** The file's bytes, wherever they are kept. */
    public byte[] bytes(StoredFile f) {
        if (f.getCloudPublicId() != null) return cloud.download(f.getCloudPublicId(), f.getCloudResourceType(), f.getContentType());
        return f.getContent();
    }

    static String detect(byte[] b) {
        if (b.length < 12) return null;
        if ((b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8) return "image/jpeg";
        if ((b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "image/png";
        if (b[0] == 'G' && b[1] == 'I' && b[2] == 'F' && b[3] == '8') return "image/gif";
        if (b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        if (b[0] == '%' && b[1] == 'P' && b[2] == 'D' && b[3] == 'F') return "application/pdf";
        return null;
    }

    private static String cleanName(String n) {
        if (n == null || n.isBlank()) return "file";
        String base = n.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1).replaceAll("[^A-Za-z0-9._ ()-]", "_");
        return base.length() > 120 ? base.substring(base.length() - 120) : base;
    }
}
