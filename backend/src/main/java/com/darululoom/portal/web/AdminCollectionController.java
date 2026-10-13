package com.darululoom.portal.web;

import com.darululoom.portal.common.Enums.BoxStatus;
import com.darululoom.portal.common.Enums.DonationStatus;
import com.darululoom.portal.common.Enums.RequestStatus;
import com.darululoom.portal.domain.BoxCollection;
import com.darululoom.portal.domain.Donation;
import com.darululoom.portal.domain.SadqaBox;
import com.darululoom.portal.domain.SadqaRequest;
import com.darululoom.portal.dto.Dtos.BoxRequest;
import com.darululoom.portal.dto.Dtos.CollectionRequest;
import com.darululoom.portal.dto.Dtos.OfflineDonationForm;
import com.darululoom.portal.dto.Dtos.ReceiveRequest;
import com.darululoom.portal.dto.Dtos.RequestDecision;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.DonationService;
import com.darululoom.portal.service.SadqaService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Admin: donation pledges, Sadqa Box requests, the box register and collections. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminCollectionController {

    private final DonationService donations;
    private final SadqaService sadqa;

    /* ---------- donations ---------- */

    @GetMapping("/donations")
    public List<Donation> donations(
        @RequestParam(required = false) DonationStatus status,
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String purpose,
        @RequestParam(required = false) String mode,
        @RequestParam(required = false) LocalDate from,
        @RequestParam(required = false) LocalDate to) {
        return donations.list(status, q, purpose, mode, from, to);
    }

    /** Offline donation entered by the office — saved as already received. */
    @PostMapping("/donations")
    public Donation addOffline(@Valid @RequestBody OfflineDonationForm f) {
        return donations.addOffline(f, CurrentUser.actor());
    }

    /** Mark a pledge as received once the money has really arrived — only then it counts as collection. */
    @PutMapping("/donations/{id}/receive")
    public Donation receive(@PathVariable Long id, @Valid @RequestBody ReceiveRequest r) {
        return donations.receive(id, r, CurrentUser.actor());
    }

    @PutMapping("/donations/{id}/cancel")
    public Donation cancel(@PathVariable Long id) {
        return donations.cancel(id, CurrentUser.actor());
    }

    /* ---------- Sadqa Box requests ---------- */

    @GetMapping("/sadqa-requests")
    public List<SadqaRequest> requests(@RequestParam(required = false) RequestStatus status) {
        return sadqa.requests(status);
    }

    /** Approve (adds the boxes to the register), decline (reason required) or move back to REQUEST_RECEIVED. */
    @PutMapping("/sadqa-requests/{id}/decision")
    public SadqaRequest decide(@PathVariable Long id, @Valid @RequestBody RequestDecision d) {
        return sadqa.decide(id, d.status(), d.remarks(), CurrentUser.actor());
    }

    /* ---------- box register ---------- */

    @GetMapping("/boxes")
    public List<SadqaBox> boxes(@RequestParam(required = false) String q, @RequestParam(required = false) BoxStatus status) {
        return sadqa.boxes(q, status);
    }

    @PostMapping("/boxes")
    @ResponseStatus(HttpStatus.CREATED)
    public SadqaBox addBox(@Valid @RequestBody BoxRequest r) {
        return sadqa.saveBox(null, r, CurrentUser.actor());
    }

    @PutMapping("/boxes/{id}")
    public SadqaBox updateBox(@PathVariable Long id, @Valid @RequestBody BoxRequest r) {
        return sadqa.saveBox(id, r, CurrentUser.actor());
    }

    /** box id → total collected */
    @GetMapping("/boxes/totals")
    public Map<Long, BigDecimal> totals() {
        return sadqa.totalsByBox();
    }

    /* ---------- collections ---------- */

    @GetMapping("/box-collections")
    public List<BoxCollection> collections(
        @RequestParam(required = false) Long boxId,
        @RequestParam(required = false) LocalDate from,
        @RequestParam(required = false) LocalDate to,
        @RequestParam(required = false) String q) {
        return sadqa.collections(boxId, from, to, q);
    }

    @PostMapping("/box-collections")
    @ResponseStatus(HttpStatus.CREATED)
    public BoxCollection collect(@Valid @RequestBody CollectionRequest r) {
        return sadqa.collect(r, CurrentUser.actor());
    }

    @DeleteMapping("/box-collections/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCollection(@PathVariable Long id) {
        sadqa.deleteCollection(id, CurrentUser.actor());
    }
}
