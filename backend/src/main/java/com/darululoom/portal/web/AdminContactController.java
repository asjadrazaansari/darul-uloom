package com.darululoom.portal.web;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.DonationStatus;
import com.darululoom.portal.domain.Contact;
import com.darululoom.portal.domain.Donation;
import com.darululoom.portal.repo.ContactRepository;
import com.darululoom.portal.repo.DonationRepository;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.LogService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Admin: contact list. Donors come from the received donations; other people are added by hand. */
@RestController
@RequestMapping("/api/admin/contacts")
@RequiredArgsConstructor
public class AdminContactController {

    private final ContactRepository repo;
    private final DonationRepository donations;
    private final LogService log;

    public record ContactRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Pattern(regexp = "\\d{10}", message = "Mobile must be 10 digits") String mobile) {}

    /** one donor (grouped by mobile number) */
    public record DonorRow(String name, String mobile, int count, BigDecimal total, LocalDate last) {}

    /** contacts added by hand */
    @GetMapping
    @Transactional(readOnly = true)
    public List<Contact> list() {
        return repo.findAllByOrderByIdDesc();
    }

    /** everyone whose donation has been received: name, mobile, how many times and how much (newest name wins) */
    @GetMapping("/donors")
    @Transactional(readOnly = true)
    public List<DonorRow> donors() {
        record Acc(String name, int count, BigDecimal total, LocalDate last) {}
        Map<String, Acc> by = new LinkedHashMap<>();
        // newest first, so the first name seen for a mobile is the latest one
        for (Donation d : donations.findAllByOrderByCreatedAtDesc()) {
            if (d.getStatus() != DonationStatus.RECEIVED || d.getMobile() == null || d.getMobile().isBlank()) continue;
            BigDecimal amt = d.getReceivedAmount() != null ? d.getReceivedAmount() : d.getAmount();
            LocalDate when = d.getReceivedAt() != null ? d.getReceivedAt() : d.getCreatedAt().toLocalDate();
            Acc a = by.get(d.getMobile());
            by.put(d.getMobile(), a == null
                ? new Acc(d.getName(), 1, amt, when)
                : new Acc(a.name(), a.count() + 1, a.total().add(amt), when.isAfter(a.last()) ? when : a.last()));
        }
        List<DonorRow> out = new ArrayList<>();
        by.forEach((m, a) -> out.add(new DonorRow(a.name(), m, a.count(), a.total(), a.last())));
        return out;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Contact add(@Valid @RequestBody ContactRequest r) {
        String mobile = r.mobile().trim();
        if (repo.existsByMobile(mobile)) throw ApiException.bad("A contact with this mobile number already exists");
        Contact c = new Contact();
        c.setName(r.name().trim());
        c.setMobile(mobile);
        c.setCreatedBy(CurrentUser.actor());
        c = repo.save(c);
        log.log(CurrentUser.actor(), "Added the contact " + c.getName());
        return c;
    }

    @PutMapping("/{id}")
    @Transactional
    public Contact update(@PathVariable Long id, @Valid @RequestBody ContactRequest r) {
        Contact c = repo.findById(id).orElseThrow(() -> ApiException.notFound("Contact not found"));
        String mobile = r.mobile().trim();
        if (repo.existsByMobileAndIdNot(mobile, id)) throw ApiException.bad("A contact with this mobile number already exists");
        c.setName(r.name().trim());
        c.setMobile(mobile);
        c = repo.save(c);
        log.log(CurrentUser.actor(), "Edited the contact " + c.getName());
        return c;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        Contact c = repo.findById(id).orElseThrow(() -> ApiException.notFound("Contact not found"));
        repo.delete(c);
        log.log(CurrentUser.actor(), "Deleted the contact " + c.getName());
    }
}
