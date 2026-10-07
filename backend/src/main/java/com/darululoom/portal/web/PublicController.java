package com.darululoom.portal.web;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Catalog;
import com.darululoom.portal.common.Txt;
import com.darululoom.portal.domain.AdmissionApplication;
import com.darululoom.portal.domain.Donation;
import com.darululoom.portal.domain.SadqaRequest;
import com.darululoom.portal.dto.Dtos.ApplicationForm;
import com.darululoom.portal.dto.Dtos.DonationForm;
import com.darululoom.portal.dto.Dtos.PublicApplicationStatus;
import com.darululoom.portal.dto.Dtos.PublicRequestStatus;
import com.darululoom.portal.dto.Dtos.SadqaForm;
import com.darululoom.portal.dto.ViewDtos.PledgeReceipt;
import com.darululoom.portal.dto.ViewDtos.RequestReceipt;
import com.darululoom.portal.service.ApplicationService;
import com.darululoom.portal.service.DonationService;
import com.darululoom.portal.service.GalleryService;
import com.darululoom.portal.service.SadqaService;
import jakarta.validation.Valid;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * Everything the public website calls. No login; POSTs and status look-ups are rate-limited per IP.
 * Responses are small receipts — never the stored entity. Status look-ups need the registered mobile number.
 */
@RestController
@RequestMapping("/api/public")
@RequiredArgsConstructor
public class PublicController {

    private final ApplicationService applications;
    private final DonationService donations;
    private final SadqaService sadqa;
    private final GalleryService gallery;

    /** Pictures the admin added for the Gallery page (title, category, Cloudinary URL). */
    @GetMapping("/gallery")
    public java.util.List<Map<String, Object>> gallery() {
        return gallery.list().stream().map(g -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", g.getId());
            m.put("title", g.getTitle());
            m.put("category", g.getCategory());
            m.put("url", g.getUrl());
            return m;
        }).toList();
    }

    /** Programmes and document names the forms use. */
    @GetMapping("/catalog")
    public Map<String, Object> catalog() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("programmes", Catalog.PROGRAMMES);
        m.put("admissionDocuments", Catalog.APPLICATION_DOCUMENTS);
        return m;
    }

    /**
     * Admission form. multipart/form-data with:
     * <ul>
     *   <li><b>data</b> — JSON part (Content-Type application/json) = {@link ApplicationForm}</li>
     *   <li><b>photo</b> — the student photograph</li>
     *   <li><b>doc:&lt;label&gt;</b> — one file per document, e.g. <code>doc:Student Aadhaar</code></li>
     * </ul>
     */
    @PostMapping(value = "/applications", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PublicApplicationStatus submitApplication(
        @RequestPart("data") @Valid ApplicationForm data,
        @RequestPart("photo") MultipartFile photo,
        @RequestParam MultiValueMap<String, MultipartFile> files) {

        Map<String, MultipartFile> docs = new LinkedHashMap<>();
        files.forEach((key, list) -> {
            if (key.startsWith("doc:") && list != null && !list.isEmpty() && !list.get(0).isEmpty()) {
                docs.put(key.substring(4), list.get(0));
            }
        });
        if (docs.size() > Catalog.APPLICATION_DOCUMENTS.size()) throw ApiException.bad("Too many documents");

        AdmissionApplication a = applications.submit(data, photo, docs);
        return new PublicApplicationStatus(a.getAppNo(), a.getStatus(), Txt.maskName(a.getStudent().getFullName()), a.getProgram(), a.getSubmittedAt(), a.getRemarks());
    }

    /** The registered mobile number (student's, father's or mother's) must be sent with the application number. */
    @GetMapping("/applications/{appNo}/status")
    public PublicApplicationStatus applicationStatus(@PathVariable String appNo, @RequestParam String mobile) {
        return applications.publicStatus(appNo, mobile);
    }

    @PostMapping("/donations")
    @ResponseStatus(HttpStatus.CREATED)
    public PledgeReceipt pledge(@Valid @RequestBody DonationForm f) {
        Donation d = donations.submit(f);
        return new PledgeReceipt(d.getReferenceNo(), d.getStatus(), d.getPurpose(), d.getAmount(), d.getMode(), d.getCreatedAt());
    }

    @GetMapping("/donations/{ref}/status")
    public Map<String, Object> donationStatus(@PathVariable String ref, @RequestParam String mobile) {
        return donations.publicStatus(ref, mobile);
    }

    @PostMapping("/sadqa-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public RequestReceipt requestBox(@Valid @RequestBody SadqaForm f) {
        SadqaRequest r = sadqa.submit(f);
        return new RequestReceipt(r.getRequestNo(), r.getStatus(), r.getBoxes(), r.getCreatedAt());
    }

    @GetMapping("/sadqa-requests/{no}/status")
    public PublicRequestStatus requestStatus(@PathVariable String no, @RequestParam String mobile) {
        return sadqa.publicStatus(no, mobile);
    }
}
