package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.MadarsaDocument;
import com.darululoom.portal.domain.SequenceCounter;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.repo.MadarsaDocumentRepository;
import com.darululoom.portal.repo.SequenceRepository;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/** Institution documents. Only reachable through /api/admin/** (ADMIN role). */
@Service
@RequiredArgsConstructor
public class MadarsaDocumentService {

    private static final org.slf4j.Logger slf = org.slf4j.LoggerFactory.getLogger(MadarsaDocumentService.class);
    private static final String SEED_MARK = "MDOC_SEED";

    private record Seed(String resource, String fileName, String title, String category, String notes) {}

    private static final List<Seed> SEEDS = List.of(
        new Seed("certificate-of-registration-1.jpg", "Certificate of Registration 1.jpg", "Certificate of Registration (Page 1)", "Registration", ""),
        new Seed("certificate-of-registration-2.jpg", "Certificate of Registration 2.jpg", "Certificate of Registration (Page 2)", "Registration", ""),
        new Seed("madarsa-pan.jpg", "Madarsa PAN.jpg", "Madarsa PAN Card", "PAN", ""),
        new Seed("tax-pavti-1.jpg", "Madarsa Tax Pavti 1.jpg", "Property Tax Receipt / Tax Pavti (Page 1)", "Tax", ""),
        new Seed("tax-pavti-2.jpg", "Madarsa Tax Pavti 2.jpg", "Property Tax Receipt / Tax Pavti (Page 2)", "Tax", ""),
        new Seed("light-bill-march-2026-1.jpg", "Light Bill March 2026 Page 1.jpg", "Electricity Bill — March 2026 (Page 1)", "Utility Bill", ""),
        new Seed("light-bill-march-2026-2.jpg", "Light Bill March 2026 Page 2.jpg", "Electricity Bill — March 2026 (Page 2)", "Utility Bill", ""));

    private final MadarsaDocumentRepository docs;
    private final FileService files;
    private final LogService log;
    private final SequenceRepository sequences;

    @Transactional(readOnly = true)
    public List<MadarsaDocument> list() {
        return docs.findAllByOrderByIdAsc();
    }

    @Transactional
    public MadarsaDocument add(String title, String category, String notes, MultipartFile file, String actor) {
        String t = title == null ? "" : title.trim();
        String c = category == null ? "" : category.trim();
        if (t.isEmpty()) throw ApiException.bad("Please enter a document name");
        if (t.length() > 150) throw ApiException.bad("The document name is too long");
        if (c.isEmpty()) c = "Other";
        if (c.length() > 60) throw ApiException.bad("The category is too long");
        String n = notes == null ? "" : notes.trim();
        if (n.length() > 300) throw ApiException.bad("The note is too long (300 characters at most)");
        StoredFile sf = files.store(file);
        MadarsaDocument d = fill(new MadarsaDocument(), t, c, n, sf);
        log.log(actor, "Added madarsa document: " + t);
        return docs.save(d);
    }

    @Transactional
    public void delete(Long id, String actor) {
        MadarsaDocument d = docs.findById(id).orElseThrow(() -> ApiException.notFound("Document not found"));
        log.log(actor, "Deleted madarsa document: " + d.getTitle());
        docs.delete(d); // the stored file goes with it (cascade REMOVE)
    }

    /** First start only: puts the documents shipped in resources/seed-docs into the table. A deleted one never comes back. */
    @Transactional
    public void seedOnce() {
        if (sequences.existsById(SEED_MARK)) return;
        if (!files.cloudReady()) {
            slf.warn("Starter madarsa documents are not added: Cloudinary is not configured. They will be added on a later start once it is.");
            return;
        }
        if (docs.count() == 0) {
            for (Seed s : SEEDS) {
                try (InputStream in = new ClassPathResource("seed-docs/" + s.resource()).getInputStream()) {
                    StoredFile sf = files.storeBytes(s.fileName(), in.readAllBytes());
                    docs.save(fill(new MadarsaDocument(), s.title(), s.category(), s.notes(), sf));
                } catch (IOException | RuntimeException e) {
                    slf.warn("Could not load seed document {}: {}", s.resource(), e.getMessage());
                }
            }
        }
        sequences.save(new SequenceCounter(SEED_MARK, 1L));
    }

    private static MadarsaDocument fill(MadarsaDocument d, String title, String category, String notes, StoredFile sf) {
        d.setTitle(title);
        d.setCategory(category);
        d.setNotes(notes.isEmpty() ? null : notes);
        d.setFile(sf);
        d.setFileName(sf.getFileName());
        d.setContentType(sf.getContentType());
        d.setSizeBytes(sf.getSizeBytes());
        return d;
    }
}
