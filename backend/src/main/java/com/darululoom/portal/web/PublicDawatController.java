package com.darululoom.portal.web;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.DawatRecord;
import com.darululoom.portal.repo.DawatRecordRepository;
import com.darululoom.portal.security.AccessModule;
import com.darululoom.portal.service.NotificationService;
import com.darululoom.portal.service.LogService;
import com.darululoom.portal.service.WhatsAppService;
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
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public website: a visitor asks for a Dawat (students to be sent for Fatiha, Quran Khwani ...).
 * The request lands in the admin "Dawat record" list as PENDING (entered by "Website"); the admin then accepts or rejects it.
 * No login; /api/public POSTs are already rate-limited per IP by PublicRateLimitFilter.
 * The form has every field of the admin form. The amount is NOT saved in the amount column (that would
 * count as Maintenance collection on the next admin edit); it is written into the notes for staff to verify.
 */
@RestController
@RequestMapping("/api/public/dawat-requests")
@RequiredArgsConstructor
public class PublicDawatController {

    private static final List<String> PURPOSES =
        List.of("Fatiha", "Quran Khwani", "Milad / Naat", "Khatm-e-Quran", "Niyaz / Dawat", "Other");

    private final DawatRecordRepository repo;
    private final LogService log;
    private final WhatsAppService whatsapp;
    private final NotificationService notifications;

    public record DawatRequestForm(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Pattern(regexp = "\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @Size(max = 300) String address,
        @NotBlank @Size(max = 40) String purpose,
        @Min(0) @Max(2000) Integer studentCount,
        @DecimalMin("0") @Digits(integer = 10, fraction = 2) BigDecimal amount,
        @Size(max = 300) String reason,
        LocalDate takenDate,
        LocalTime takenTime,
        LocalDate nextDate,
        LocalTime nextTime,
        @Size(max = 300) String notes,
        /** honeypot: real visitors never see or fill this */
        @Size(max = 100) String website) {}

    public record DawatReceipt(String requestNo, LocalDateTime createdAt) {}

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public DawatReceipt request(@Valid @RequestBody DawatRequestForm f) {
        if (f.website() != null && !f.website().isBlank()) {
            // a bot filled the hidden field: look successful, store nothing
            return new DawatReceipt("DWT-00000", LocalDateTime.now());
        }
        String purpose = f.purpose().trim();
        if (!PURPOSES.contains(purpose)) throw ApiException.bad("Please choose a valid purpose");

        DawatRecord e = new DawatRecord();
        e.setName(f.name().trim());
        e.setMobile(f.mobile());
        e.setAddress(clean(f.address()));
        e.setPurpose(purpose);
        e.setReason(clean(f.reason()));
        e.setStudentCount(f.studentCount());
        e.setTakenDate(f.takenDate());
        e.setTakenTime(f.takenDate() == null ? null : f.takenTime());
        e.setNextDate(f.nextDate());
        e.setNextTime(f.nextDate() == null ? null : f.nextTime());
        StringBuilder notes = new StringBuilder("Request from website");
        if (f.amount() != null && f.amount().signum() > 0) {
            notes.append(" | Amount told by visitor: Rs ").append(f.amount().toPlainString()).append(" (to be verified)");
        }
        String extra = clean(f.notes());
        if (extra != null) notes.append(" | ").append(extra);
        e.setNotes(notes.toString());
        e.setCreatedBy("Website");
        e.setStatus("PENDING"); // waits for the admin to accept or reject it
        e = repo.save(e);

        log.log("Website", "New Dawat request from the website: " + e.getName() + " (" + e.getPurpose() + ")");
        String requestNo = String.format("DWT-%05d", e.getId());
        // "Dawat request submitted" WhatsApp (goes out after the save has committed); "Dawat accepted" follows when the admin accepts
        whatsapp.notify(WhatsAppService.Event.DAWAT_REQUESTED, e.getMobile(), e.getName(), e.getPurpose(), requestNo);
        // bell + pop-up for the admin and for the staff who were given the Dawat Record section
        notifications.publish(AccessModule.DAWAT_RECORD, NotificationService.Kind.DAWAT, "New Dawat request",
            e.getName() + " · " + e.getPurpose() + " · " + requestNo, requestNo);
        return new DawatReceipt(requestNo, e.getCreatedAt());
    }

    private static String clean(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
