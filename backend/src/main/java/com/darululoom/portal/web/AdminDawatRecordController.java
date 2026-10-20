package com.darululoom.portal.web;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.DawatRecord;
import com.darululoom.portal.repo.DawatRecordRepository;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.DonationService;
import com.darululoom.portal.service.LogService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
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

/** Admin: the Dawat record (whose dawat, contact, reason, when taken, when next). */
@RestController
@RequestMapping("/api/admin/dawat-record")
@RequiredArgsConstructor
public class AdminDawatRecordController {

    private final DawatRecordRepository repo;
    private final LogService log;
    private final DonationService donations;

    public record DawatRecordRequest(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 300) String address,
        @Pattern(regexp = "^$|\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @NotBlank @Size(max = 40) String purpose,
        @Size(max = 300) String reason,
        LocalDate takenDate,
        LocalTime takenTime,
        LocalDate nextDate,
        LocalTime nextTime,
        @Min(0) @Max(2000) Integer studentCount,
        @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal amount,
        @Size(max = 500) String notes) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<DawatRecord> list() {
        return repo.findAllByOrderByIdDesc();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public DawatRecord add(@Valid @RequestBody DawatRecordRequest r) {
        DawatRecord e = new DawatRecord();
        apply(e, r);
        e.setCreatedBy(CurrentUser.actor());
        e = repo.save(e);
        syncCollection(e, CurrentUser.actor());
        log.log(CurrentUser.actor(), "Added a Dawat record for " + e.getName() + " (" + e.getPurpose() + ")");
        return e;
    }

    @PutMapping("/{id}")
    @Transactional
    public DawatRecord update(@PathVariable Long id, @Valid @RequestBody DawatRecordRequest r) {
        DawatRecord e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Dawat record not found"));
        apply(e, r);
        e = repo.save(e);
        // a request that is still waiting (or was rejected) is not counted in the collection / WhatsApp until it is accepted
        if ("ACCEPTED".equals(e.getStatus())) syncCollection(e, CurrentUser.actor());
        log.log(CurrentUser.actor(), "Edited the Dawat record of " + e.getName());
        return e;
    }

    /** Admin accepts a request (typically one that came from the website). */
    @PostMapping("/{id}/accept")
    @Transactional
    public DawatRecord accept(@PathVariable Long id) {
        DawatRecord e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Dawat record not found"));
        e.setStatus("ACCEPTED");
        e.setReviewedBy(CurrentUser.actor());
        e.setReviewedAt(LocalDateTime.now());
        e = repo.save(e);
        // the amount (if any) now becomes Maintenance collection and the giver gets the "Dawat accepted" WhatsApp
        syncCollection(e, CurrentUser.actor());
        log.log(CurrentUser.actor(), "Accepted the Dawat request of " + e.getName());
        return e;
    }

    /** Admin rejects a pending request. */
    @PostMapping("/{id}/reject")
    @Transactional
    public DawatRecord reject(@PathVariable Long id) {
        DawatRecord e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Dawat record not found"));
        if (!"PENDING".equals(e.getStatus())) throw ApiException.bad("Only a pending request can be rejected");
        e.setStatus("REJECTED");
        e.setReviewedBy(CurrentUser.actor());
        e.setReviewedAt(LocalDateTime.now());
        e = repo.save(e);
        log.log(CurrentUser.actor(), "Rejected the Dawat request of " + e.getName());
        return e;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        DawatRecord e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Dawat record not found"));
        if (e.getDonationRef() != null) donations.deleteFromDawat(e.getDonationRef(), CurrentUser.actor());
        repo.delete(e);
        log.log(CurrentUser.actor(), "Deleted the Dawat record of " + e.getName());
    }

    /** The amount given at the dawat is counted as received collection under "Maintenance" (and kept in step when edited). */
    private void syncCollection(DawatRecord e, String actor) {
        boolean has = e.getAmount() != null && e.getAmount().signum() > 0;
        if (!has) {
            if (e.getDonationRef() != null) {
                donations.deleteFromDawat(e.getDonationRef(), actor);
                e.setDonationRef(null);
                repo.save(e);
            }
            return;
        }
        String note = "Dawat — " + e.getPurpose() + (e.getReason() == null ? "" : ": " + e.getReason());
        if (e.getDonationRef() == null
            || !donations.updateFromDawat(e.getDonationRef(), e.getName(), e.getMobile(), e.getAmount(), e.getTakenDate(), note)) {
            e.setDonationRef(donations.addFromDawat(e.getName(), e.getMobile(), e.getAmount(), e.getTakenDate(), note, e.getPurpose(), actor).getReferenceNo());
            repo.save(e);
        }
    }

    private static String clean(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static void apply(DawatRecord e, DawatRecordRequest r) {
        e.setName(r.name().trim());
        e.setAddress(clean(r.address()));
        e.setMobile(clean(r.mobile()));
        e.setPurpose(r.purpose().trim());
        e.setReason(clean(r.reason()));
        e.setTakenDate(r.takenDate());
        e.setTakenTime(r.takenDate() == null ? null : r.takenTime());
        e.setNextDate(r.nextDate());
        e.setNextTime(r.nextDate() == null ? null : r.nextTime());
        e.setStudentCount(r.studentCount());
        e.setAmount(r.amount() != null && r.amount().signum() > 0 ? r.amount() : null);
        e.setNotes(clean(r.notes()));
    }
}
