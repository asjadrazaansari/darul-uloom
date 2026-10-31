package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;
import static com.darululoom.portal.common.Txt.nz;
import static com.darululoom.portal.common.Txt.pad;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.BoxStatus;
import com.darululoom.portal.common.Enums.RequestStatus;
import com.darululoom.portal.domain.BoxCollection;
import com.darululoom.portal.domain.SadqaBox;
import com.darululoom.portal.domain.SadqaRequest;
import com.darululoom.portal.dto.Dtos.BoxRequest;
import com.darululoom.portal.dto.Dtos.CollectionRequest;
import com.darululoom.portal.dto.Dtos.PublicRequestStatus;
import com.darululoom.portal.dto.Dtos.SadqaForm;
import com.darululoom.portal.repo.BoxCollectionRepository;
import com.darululoom.portal.repo.SadqaBoxRepository;
import com.darululoom.portal.repo.SadqaRequestRepository;
import com.darululoom.portal.security.AccessModule;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Sadqa Box requests (website), the box register, and every collection. */
@Service
@RequiredArgsConstructor
public class SadqaService {

    private final SadqaRequestRepository requests;
    private final SadqaBoxRepository boxes;
    private final BoxCollectionRepository collections;
    private final SequenceService seq;
    private final LogService log;
    private final WhatsAppService whatsapp;
    private final NotificationService notifications;

    /* ================= website ================= */

    @Transactional
    public SadqaRequest submit(SadqaForm f) {
        SadqaRequest r = new SadqaRequest();
        r.setRequestNo("SBX-" + Year.now().getValue() + "-" + pad(seq.next("SBX"), 6));
        r.setName(f.name().trim());
        r.setMobile(f.mobile());
        r.setEmail(f.email());
        r.setLocationType(f.locationType());
        r.setPlaceName(f.placeName());
        r.setAddress(f.address().trim());
        r.setArea(f.area());
        r.setCity(f.city().trim());
        r.setPin(f.pin());
        r.setBoxes(f.boxes());
        r.setFrequency(f.frequency());
        r.setContactTime(f.contactTime());
        r.setNote(f.note());
        log.log("Website", "New Sadqa Box request " + r.getRequestNo() + " — " + r.getName());
        SadqaRequest saved = requests.save(r);
        whatsapp.notify(WhatsAppService.Event.SADQA_REQUESTED, saved.getMobile(), saved.getName(), saved.getRequestNo());
        // bell + pop-up for the admin and for the staff who were given the Sadqa Boxes section
        notifications.publish(AccessModule.BOXES, NotificationService.Kind.SADQA, "New Sadqa Box request",
            saved.getName() + " · " + saved.getBoxes() + (saved.getBoxes() == 1 ? " box" : " boxes") + " · " + saved.getCity() + " · " + saved.getRequestNo(), saved.getRequestNo());
        return saved;
    }

    @Transactional(readOnly = true)
    public PublicRequestStatus publicStatus(String no, String mobile) {
        // the number alone is not enough: the mobile used in the request must match (stops number-guessing)
        SadqaRequest r = requests.findByRequestNo(nz(no).trim().toUpperCase())
            .filter(x -> com.darululoom.portal.common.Txt.sameMobile(mobile, x.getMobile()))
            .orElseThrow(() -> ApiException.notFound("No request found for this number and mobile"));
        return new PublicRequestStatus(r.getRequestNo(), r.getStatus(), com.darululoom.portal.common.Txt.maskName(r.getName()), r.getBoxes(), r.getCity(), r.getCreatedAt(), r.getRemarks());
    }

    /* ================= requests (admin) ================= */

    @Transactional(readOnly = true)
    public List<SadqaRequest> requests(RequestStatus status) {
        return requests.findAllByOrderByCreatedAtDesc().stream().filter(r -> status == null || r.getStatus() == status).toList();
    }

    /**
     * REQUEST_RECEIVED → APPROVED → DELIVERED. Approving only accepts the request; the requested number of boxes is
     * added to the register (with serial numbers) when the request is marked DELIVERED. The person is told on WhatsApp
     * when the request is approved and when it is delivered (each only when the status really changes).
     */
    @Transactional
    public SadqaRequest decide(Long id, RequestStatus status, String remarks, String actor) {
        SadqaRequest r = requests.findById(id).orElseThrow(() -> ApiException.notFound("Request not found"));
        RequestStatus before = r.getStatus();
        if (status == RequestStatus.DECLINED && blank(remarks)) throw ApiException.bad("Please write a reason before declining");
        if (before == RequestStatus.DELIVERED && status != RequestStatus.DELIVERED) {
            throw ApiException.conflict("This request is already delivered — its boxes are in the register");
        }
        if (status == RequestStatus.DELIVERED && before != RequestStatus.APPROVED && before != RequestStatus.DELIVERED) {
            throw ApiException.conflict("Approve the request first, then mark it as delivered");
        }
        r.setStatus(status);
        r.setRemarks(blank(remarks) ? null : remarks.trim());
        if (before != status) r.setDecidedAt(status == RequestStatus.REQUEST_RECEIVED ? null : LocalDateTime.now());
        if (status == RequestStatus.DELIVERED && !boxes.existsByRequest_Id(r.getId())) {
            for (int i = 0; i < r.getBoxes(); i++) {
                SadqaBox b = new SadqaBox();
                b.setSerial(nextSerial());
                b.setRequest(r);
                b.setHolderName(r.getName());
                b.setMobile(r.getMobile());
                b.setPlace(blank(r.getPlaceName()) ? r.getLocationType() : r.getPlaceName());
                b.setArea(blank(r.getArea()) ? null : r.getArea().trim());
                b.setAddress(String.join(", ", java.util.stream.Stream.of(r.getAddress(), r.getCity(), r.getPin()).filter(x -> !blank(x)).toList()));
                b.setIssuedOn(LocalDate.now());
                b.setFrequency(r.getFrequency());
                boxes.save(b);
            }
        }
        SadqaRequest saved = requests.save(r);
        if (status == RequestStatus.DELIVERED) {
            String serials = boxes.findByRequest_IdOrderBySerialAsc(saved.getId()).stream().map(SadqaBox::getSerial).collect(Collectors.joining(", "));
            log.log(actor, "Delivered Sadqa Box request " + saved.getRequestNo() + " (" + saved.getName() + ") — added to the register: " + serials);
            if (before != status) whatsapp.notify(WhatsAppService.Event.SADQA_DELIVERED, saved.getMobile(), saved.getName(), serials);
        } else {
            log.log(actor, status + " Sadqa Box request " + saved.getRequestNo() + " (" + saved.getName() + ")");
            if (status == RequestStatus.APPROVED && before != status) {
                whatsapp.notify(WhatsAppService.Event.SADQA_APPROVED, saved.getMobile(), saved.getName(), String.valueOf(saved.getBoxes()), saved.getRequestNo());
            }
        }
        return saved;
    }

    private static final java.util.regex.Pattern SERIAL_NO = java.util.regex.Pattern.compile("^(?:BX|SB)-(\\d+)$", java.util.regex.Pattern.CASE_INSENSITIVE);

    /** BX-001, BX-002 … always one after the highest number in the register (imported BX-… and old SB-… serials count too). */
    private String nextSerial() {
        long n = 0;
        for (SadqaBox b : boxes.findAll()) {
            java.util.regex.Matcher m = SERIAL_NO.matcher(nz(b.getSerial()).trim());
            if (m.matches() && m.group(1).length() < 18) n = Math.max(n, Long.parseLong(m.group(1)));
        }
        String s;
        do {
            n = seq.nextAbove("BOX", n);
            s = "BX-" + pad(n, 3);
        } while (boxes.existsBySerial(s));
        return s;
    }

    /* ================= box register ================= */

    @Transactional(readOnly = true)
    public List<SadqaBox> boxes(String q, BoxStatus status) {
        String ql = nz(q).trim().toLowerCase();
        return boxes.findAllByOrderBySerialAsc().stream()
            .filter(b -> status == null || b.getStatus() == status)
            .filter(b -> ql.isEmpty() || (b.getSerial() + " " + b.getHolderName() + " " + nz(b.getMobile()) + " " + nz(b.getPlace()) + " " + nz(b.getArea()) + " " + nz(b.getAddress()) + " " + nz(b.getBoxPlace()) + " " + nz(b.getInspectedBy()) + " " + nz(b.getCondition())).toLowerCase().contains(ql))
            .toList();
    }

    @Transactional
    public SadqaBox saveBox(Long id, BoxRequest r, String actor) {
        SadqaBox b = id == null ? new SadqaBox() : boxes.findById(id).orElseThrow(() -> ApiException.notFound("Box not found"));
        if (id == null) {
            String serial = blank(r.serial()) ? nextSerial() : r.serial().trim().toUpperCase();
            if (boxes.existsBySerial(serial)) throw ApiException.conflict("This serial number already exists");
            b.setSerial(serial);
        } else if (!blank(r.serial())) {
            String serial = r.serial().trim().toUpperCase();
            if (!serial.equalsIgnoreCase(b.getSerial())) {
                if (boxes.existsBySerial(serial)) throw ApiException.conflict("This serial number already exists");
                b.setSerial(serial);
            }
        }
        b.setHolderName(r.holderName().trim());
        b.setMobile(r.mobile());
        b.setPlace(r.place());
        b.setArea(blank(r.area()) ? null : r.area().trim());
        b.setAddress(r.address());
        b.setIssuedOn(r.issuedOn() == null ? LocalDate.now() : r.issuedOn());
        b.setFrequency(r.frequency());
        b.setStatus(r.status() == null ? BoxStatus.ACTIVE : r.status());
        b.setNotes(r.notes());
        b.setInspectedBy(blank(r.inspectedBy()) ? null : r.inspectedBy().trim());
        b.setBoxPlace(blank(r.boxPlace()) ? null : r.boxPlace().trim());
        b.setLastInspected(r.lastInspected());
        b.setCondition(blank(r.condition()) ? null : r.condition().trim());
        log.log(actor, (id == null ? "Added" : "Updated") + " Sadqa Box " + b.getSerial() + " for " + b.getHolderName());
        return boxes.save(b);
    }

    /* ================= collections ================= */

    @Transactional(readOnly = true)
    public List<BoxCollection> collections(Long boxId, LocalDate from, LocalDate to, String q) {
        String ql = nz(q).trim().toLowerCase();
        return collections.findAllByOrderByDateDesc().stream()
            .filter(c -> boxId == null || boxId.equals(c.getBox().getId()))
            .filter(c -> from == null || !c.getDate().isBefore(from))
            .filter(c -> to == null || !c.getDate().isAfter(to))
            .filter(c -> ql.isEmpty() || (c.getBox().getHolderName() + " " + c.getBox().getSerial() + " " + nz(c.getBox().getMobile()) + " " + nz(c.getCollectedBy()) + " " + nz(c.getNotes())).toLowerCase().contains(ql))
            .toList();
    }

    @Transactional
    public BoxCollection collect(CollectionRequest r, String actor) {
        SadqaBox b = boxes.findById(r.boxId()).orElseThrow(() -> ApiException.notFound("Box not found"));
        if (b.getStatus() != BoxStatus.ACTIVE) throw ApiException.conflict("Only an active box can be collected");
        if (r.date().isAfter(LocalDate.now())) throw ApiException.bad("Collection date cannot be in the future");
        BoxCollection c = new BoxCollection();
        c.setBox(b);
        c.setDate(r.date());
        c.setAmount(r.amount());
        c.setCollectedBy(blank(r.collectedBy()) ? actor : r.collectedBy().trim());
        c.setNotes(r.notes());
        log.log(actor, "Collected ₹ " + r.amount().toPlainString() + " from " + b.getSerial() + " (" + b.getHolderName() + ")");
        BoxCollection saved = collections.save(c);
        // tell the box holder (nothing is sent when the box has no mobile number)
        whatsapp.notify(WhatsAppService.Event.SADQA_COLLECTED, b.getMobile(), b.getHolderName(), r.amount().toPlainString(), b.getSerial(), nz(b.getPlace()));
        return saved;
    }

    @Transactional
    public void deleteCollection(Long id, String actor) {
        BoxCollection c = collections.findById(id).orElseThrow(() -> ApiException.notFound("Collection not found"));
        log.log(actor, "Deleted a collection entry of " + c.getBox().getSerial());
        collections.delete(c);
    }

    /** Total money collected per box id. */
    @Transactional(readOnly = true)
    public Map<Long, BigDecimal> totalsByBox() {
        return collections.findAll().stream()
            .collect(Collectors.groupingBy(c -> c.getBox().getId(), Collectors.reducing(BigDecimal.ZERO, BoxCollection::getAmount, BigDecimal::add)));
    }
}
