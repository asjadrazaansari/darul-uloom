package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.nz;
import static com.darululoom.portal.common.Txt.pad;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.DonationStatus;
import com.darululoom.portal.domain.Donation;
import com.darululoom.portal.dto.Dtos.DonationForm;
import com.darululoom.portal.dto.Dtos.OfflineDonationForm;
import com.darululoom.portal.dto.Dtos.ReceiveRequest;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import com.darululoom.portal.repo.DonationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * A pledge is recorded from the website. It counts as collection only after the office marks it RECEIVED
 * (this backend never touches real money — no payment gateway).
 */
@Service
@RequiredArgsConstructor
public class DonationService {

    private final DonationRepository donations;
    private final SequenceService seq;
    private final LogService log;
    private final WhatsAppService whatsapp;

    @Transactional
    public Donation submit(DonationForm f) {
        Donation d = new Donation();
        d.setReferenceNo("DON-" + Year.now().getValue() + "-" + pad(seq.next("DON"), 6));
        d.setPurpose(f.purpose().trim());
        d.setPurposeUrdu(f.purposeUrdu());
        d.setAmount(f.amount());
        d.setMode(f.mode());
        d.setName(f.name().trim());
        d.setMobile(f.mobile());
        d.setEmail(f.email());
        d.setCity(f.city().trim());
        d.setAnonymous(f.anonymous());
        d.setEsaal(f.esaal());
        d.setNote(f.note());
        log.log("Website", "New donation pledge " + d.getReferenceNo() + " — ₹ " + d.getAmount().toPlainString() + " (" + d.getPurpose() + ")");
        d = donations.save(d);
        whatsapp.notify(WhatsAppService.Event.DONATION_PLEDGED, d.getMobile(), d.getName(), d.getAmount().toPlainString(), d.getPurpose(), d.getReferenceNo());
        return d;
    }

    /** The office records a donation that was handed over in person: it is RECEIVED at once and counts as collection. */
    @Transactional
    public Donation addOffline(OfflineDonationForm f, String actor) {
        if (f.date().isAfter(LocalDate.now())) throw ApiException.bad("Donation date cannot be in the future");
        Donation d = new Donation();
        d.setReferenceNo("DON-" + Year.now().getValue() + "-" + pad(seq.next("DON"), 6));
        d.setCreatedAt(f.date().equals(LocalDate.now()) ? LocalDateTime.now() : f.date().atTime(12, 0));
        d.setStatus(DonationStatus.RECEIVED);
        d.setPurpose(f.purpose().trim());
        d.setPurposeUrdu(f.purposeUrdu());
        d.setAmount(f.amount());
        d.setReceivedAt(f.date());
        d.setReceivedAmount(f.amount());
        d.setMode(f.mode());
        d.setReceiptRef(f.ref());
        d.setName(f.name().trim());
        d.setMobile(nz(f.mobile()));
        d.setEmail(f.email());
        d.setCity(nz(f.city()).trim());
        d.setAnonymous(f.anonymous());
        d.setEsaal(f.esaal());
        d.setNote(f.note());
        log.log(actor, "Offline donation " + d.getReferenceNo() + " recorded — ₹ " + d.getAmount().toPlainString() + " (" + d.getPurpose() + ", " + d.getMode() + ")");
        d = donations.save(d);
        whatsapp.notify(WhatsAppService.Event.DONATION_RECEIVED, d.getMobile(), d.getName(), d.getAmount().toPlainString(), d.getPurpose(), d.getReferenceNo());
        return d;
    }

    /** Purpose name under which the money given at a Dawat is counted in the collection. */
    public static final String DAWAT_PURPOSE = "Maintenance";

    /**
     * Dawat form: the amount given at a dawat is saved as RECEIVED collection (purpose "Maintenance"), so it shows in
     * Finance, Reports and the Dashboard. The giver gets the "dawat received" WhatsApp message when a mobile is given.
     */
    @Transactional
    public Donation addFromDawat(String name, String mobile, BigDecimal amount, LocalDate date, String note, String dawatPurpose, String actor) {
        LocalDate day = date == null || date.isAfter(LocalDate.now()) ? LocalDate.now() : date;
        Donation d = new Donation();
        d.setReferenceNo("DON-" + Year.now().getValue() + "-" + pad(seq.next("DON"), 6));
        d.setCreatedAt(day.equals(LocalDate.now()) ? LocalDateTime.now() : day.atTime(12, 0));
        d.setStatus(DonationStatus.RECEIVED);
        d.setPurpose(DAWAT_PURPOSE);
        d.setAmount(amount);
        d.setReceivedAt(day);
        d.setReceivedAmount(amount);
        d.setMode("Cash");
        d.setReceiptRef("Dawat record");
        d.setName(name.trim());
        d.setMobile(nz(mobile));
        d.setCity("");
        d.setNote(cut(note, 250));
        log.log(actor, "Dawat amount " + d.getReferenceNo() + " recorded as Maintenance collection — ₹ " + amount.toPlainString());
        d = donations.save(d);
        whatsapp.notify(WhatsAppService.Event.DAWAT_RECEIVED, d.getMobile(), d.getName(), amount.toPlainString(), dawatPurpose, d.getReferenceNo());
        return d;
    }

    /** The dawat record was edited: keep its collection entry in step (no new WhatsApp message). false = the entry no longer exists. */
    @Transactional
    public boolean updateFromDawat(String ref, String name, String mobile, BigDecimal amount, LocalDate date, String note) {
        Donation d = donations.findByReferenceNo(nz(ref)).orElse(null);
        if (d == null) return false;
        LocalDate day = date == null || date.isAfter(LocalDate.now()) ? LocalDate.now() : date;
        d.setName(name.trim());
        d.setMobile(nz(mobile));
        d.setAmount(amount);
        d.setReceivedAmount(amount);
        d.setReceivedAt(day);
        d.setNote(cut(note, 250));
        donations.save(d);
        return true;
    }

    /** The dawat record (or its amount) was removed: its collection entry goes too. */
    @Transactional
    public void deleteFromDawat(String ref, String actor) {
        donations.findByReferenceNo(nz(ref)).ifPresent(d -> {
            log.log(actor, "Removed the Dawat collection entry " + d.getReferenceNo());
            donations.delete(d);
        });
    }

    private static String cut(String s, int max) {
        String v = s == null ? null : s.trim();
        if (v == null || v.isEmpty()) return null;
        return v.length() > max ? v.substring(0, max) : v;
    }

    /** What a donor may see about their own pledge: no phone or address. */
    @Transactional(readOnly = true)
    public Map<String, Object> publicStatus(String ref, String mobile) {
        // the reference alone is not enough: the donor's mobile must match (stops reference-guessing)
        Donation d = donations.findByReferenceNo(nz(ref).trim().toUpperCase())
            .filter(x -> com.darululoom.portal.common.Txt.sameMobile(mobile, x.getMobile()))
            .orElseThrow(() -> ApiException.notFound("No donation found for this reference and mobile"));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("referenceNo", d.getReferenceNo());
        m.put("status", d.getStatus());
        m.put("purpose", d.getPurpose());
        m.put("amount", d.getAmount());
        m.put("mode", d.getMode());
        m.put("createdAt", d.getCreatedAt());
        m.put("receivedAt", d.getReceivedAt());
        return m;
    }

    @Transactional(readOnly = true)
    public List<Donation> list(DonationStatus status, String q, String purpose, String mode, LocalDate from, LocalDate to) {
        String ql = nz(q).trim().toLowerCase();
        return donations.findAllByOrderByCreatedAtDesc().stream()
            .filter(d -> status == null || d.getStatus() == status)
            .filter(d -> purpose == null || purpose.isBlank() || purpose.equals(d.getPurpose()))
            .filter(d -> mode == null || mode.isBlank() || mode.equals(d.getMode()))
            .filter(d -> {
                LocalDate day = d.getReceivedAt() != null ? d.getReceivedAt() : d.getCreatedAt().toLocalDate();
                return (from == null || !day.isBefore(from)) && (to == null || !day.isAfter(to));
            })
            .filter(d -> ql.isEmpty() || (d.getReferenceNo() + " " + d.getName() + " " + d.getMobile() + " " + nz(d.getCity()) + " " + d.getPurpose()
                + " " + nz(d.getEsaal()) + " " + nz(d.getReceiptRef())).toLowerCase().contains(ql))
            .toList();
    }

    @Transactional
    public Donation receive(Long id, ReceiveRequest r, String actor) {
        Donation d = donations.findById(id).orElseThrow(() -> ApiException.notFound("Donation not found"));
        if (d.getStatus() != DonationStatus.AWAITING_PAYMENT) throw ApiException.conflict("Only a pledge that is awaiting payment can be marked received");
        if (r.date().isAfter(LocalDate.now())) throw ApiException.bad("Received date cannot be in the future");
        d.setStatus(DonationStatus.RECEIVED);
        d.setReceivedAt(r.date());
        d.setReceivedAmount(r.amount());
        d.setMode(r.mode());
        d.setReceiptRef(r.ref());
        log.log(actor, "Donation " + d.getReferenceNo() + " received — ₹ " + r.amount().toPlainString());
        d = donations.save(d);
        whatsapp.notify(WhatsAppService.Event.DONATION_RECEIVED, d.getMobile(), d.getName(), r.amount().toPlainString(), d.getPurpose(), d.getReferenceNo());
        return d;
    }

    @Transactional
    public Donation cancel(Long id, String actor) {
        Donation d = donations.findById(id).orElseThrow(() -> ApiException.notFound("Donation not found"));
        if (d.getStatus() != DonationStatus.AWAITING_PAYMENT) throw ApiException.conflict("Only a pledge that is awaiting payment can be cancelled");
        d.setStatus(DonationStatus.CANCELLED);
        log.log(actor, "Donation pledge " + d.getReferenceNo() + " cancelled");
        return donations.save(d);
    }
}
