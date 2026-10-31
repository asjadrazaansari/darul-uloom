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
import java.util.Comparator;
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

    /** one received donation: when and how much */
    public record Gift(LocalDate date, BigDecimal amount) {}

    /** one donor (grouped by mobile number), with every gift newest first */
    public record DonorRow(String name, String mobile, int count, BigDecimal total, LocalDate last, List<Gift> gifts) {}

    /** contacts added by hand */
    @GetMapping
    @Transactional(readOnly = true)
    public List<Contact> list() {
        return repo.findAllByOrderByIdDesc();
    }

    /** everyone whose donation has been received: name, mobile, how many times, how much and when (newest name wins) */
    @GetMapping("/donors")
    @Transactional(readOnly = true)
    public List<DonorRow> donors() {
        return buildDonors();
    }

    private List<DonorRow> buildDonors() {
        Map<String, List<Gift>> gifts = new LinkedHashMap<>();
        Map<String, String> names = new LinkedHashMap<>();
        // newest first, so the first name seen for a mobile is the latest one
        for (Donation d : donations.findAllByOrderByCreatedAtDesc()) {
            if (d.getStatus() != DonationStatus.RECEIVED || d.getMobile() == null || d.getMobile().isBlank()) continue;
            BigDecimal amt = d.getReceivedAmount() != null ? d.getReceivedAmount() : d.getAmount();
            LocalDate when = d.getReceivedAt() != null ? d.getReceivedAt() : d.getCreatedAt().toLocalDate();
            names.putIfAbsent(d.getMobile(), d.getName());
            gifts.computeIfAbsent(d.getMobile(), k -> new ArrayList<>()).add(new Gift(when, amt));
        }
        List<DonorRow> out = new ArrayList<>();
        gifts.forEach((m, list) -> {
            list.sort(Comparator.comparing(Gift::date).reversed());
            BigDecimal total = list.stream().map(Gift::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
            out.add(new DonorRow(names.get(m), m, list.size(), total, list.get(0).date(), list));
        });
        return out;
    }

    /** a mobile number that already gave a received donation -> explain who it is, how often and how much */
    private void rejectIfDonor(String mobile) {
        for (DonorRow d : buildDonors()) {
            if (!d.mobile().equals(mobile)) continue;
            throw ApiException.bad("This number already exists as donor " + d.name() + " - donated " + d.count()
                + (d.count() == 1 ? " time" : " times") + ", total Rs " + d.total().stripTrailingZeros().toPlainString()
                + ". It is already in the contact list.");
        }
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Contact add(@Valid @RequestBody ContactRequest r) {
        String mobile = r.mobile().trim();
        repo.findAllByOrderByIdDesc().stream().filter(x -> x.getMobile().equals(mobile)).findFirst().ifPresent(x -> {
            throw ApiException.bad("This number already exists as contact " + x.getName());
        });
        rejectIfDonor(mobile);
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
        if (!mobile.equals(c.getMobile())) rejectIfDonor(mobile);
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
