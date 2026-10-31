package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;
import static com.darululoom.portal.common.Txt.money;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.domain.SupportStaff;
import com.darululoom.portal.domain.SupportStaffDocument;
import com.darululoom.portal.domain.SupportStaffPayment;
import com.darululoom.portal.repo.SupportStaffDocumentRepository;
import com.darululoom.portal.repo.SupportStaffPaymentRepository;
import com.darululoom.portal.repo.SupportStaffRepository;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/** Records of the non-teaching staff: details, documents and salary payments. Admin only (/api/admin/**). */
@Service
@RequiredArgsConstructor
public class SupportStaffService {

    public static final List<String> DOCUMENT_LABELS =
        List.of("Aadhaar Card", "PAN Card", "Photograph", "Appointment Letter", "Police Verification", "Other");

    public record StaffRequest(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Size(max = 80) String role,
        @Pattern(regexp = "^$|\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @Size(max = 300) String address,
        LocalDate dob,
        LocalDate joinedAt,
        @Pattern(regexp = "^$|\\d{12}", message = "Aadhaar must be 12 digits") String aadhaar,
        @Pattern(regexp = "^$|[A-Za-z]{5}[0-9]{4}[A-Za-z]", message = "PAN must look like ABCDE1234F") String pan,
        @Size(max = 100) String bankName,
        @Size(max = 120) String accountHolder,
        @Pattern(regexp = "^$|\\d{9,18}", message = "Account number must be 9 to 18 digits") String accountNumber,
        @Pattern(regexp = "^$|[A-Za-z]{4}0[A-Za-z0-9]{6}", message = "IFSC must look like SBIN0001234") String ifsc,
        @DecimalMin("0") BigDecimal salary,
        @Size(max = 500) String notes,
        boolean active,
        Boolean temporary,
        @Size(max = 120) String eventName,
        LocalDate validTill) {}

    /**
     * One salary payment. Send <b>base</b> (the month's salary) with absentDays / otherDeduction / bonus and the server
     * works out the net — the same way the teacher payroll does. Or send only <b>amount</b> for a plain entry.
     */
    public record PaymentRequest(
        @NotBlank @Pattern(regexp = "\\d{4}-(0[1-9]|1[0-2])", message = "Month must look like 2026-10") String forMonth,
        @DecimalMin("0") BigDecimal amount,
        LocalDate paidOn,
        @Size(max = 200) String note,
        @DecimalMin("0") BigDecimal base,
        @Min(0) @Max(31) Integer absentDays,
        @DecimalMin("0") BigDecimal otherDeduction,
        @DecimalMin("0") BigDecimal bonus,
        @Size(max = 30) String mode) {}

    public record StaffView(SupportStaff staff, List<SupportStaffDocument> documents, List<SupportStaffPayment> payments) {}

    private final SupportStaffRepository staff;
    private final SupportStaffDocumentRepository docs;
    private final SupportStaffPaymentRepository payments;
    private final FileService files;
    private final LogService log;

    @Transactional(readOnly = true)
    public List<StaffView> list() {
        return staff.findAll(Sort.by("name")).stream()
            .map(s -> new StaffView(s, docs.findByStaff_IdOrderByAddedAtDesc(s.getId()), payments.findByStaff_IdOrderByForMonthDescIdDesc(s.getId())))
            .toList();
    }

    @Transactional(readOnly = true)
    public SupportStaff get(Long id) {
        return staff.findById(id).orElseThrow(() -> ApiException.notFound("Staff member not found"));
    }

    @Transactional
    public SupportStaff create(StaffRequest r, String actor) {
        SupportStaff s = new SupportStaff();
        apply(s, r);
        SupportStaff saved = staff.save(s);
        log.log(actor, "Added non-teaching staff " + saved.getName() + " (" + saved.getRole() + ")");
        return saved;
    }

    @Transactional
    public SupportStaff update(Long id, StaffRequest r, String actor) {
        SupportStaff s = get(id);
        apply(s, r);
        log.log(actor, "Updated non-teaching staff " + s.getName());
        return staff.save(s);
    }

    @Transactional
    public void delete(Long id, String actor) {
        SupportStaff s = get(id);
        docs.deleteAll(docs.findByStaff_IdOrderByAddedAtDesc(id)); // the stored files go with them
        payments.deleteAll(payments.findByStaff_IdOrderByForMonthDescIdDesc(id));
        log.log(actor, "Deleted non-teaching staff " + s.getName());
        staff.delete(s);
    }

    private void apply(SupportStaff s, StaffRequest r) {
        s.setName(r.name().trim());
        s.setRole(r.role().trim());
        s.setMobile(blank(r.mobile()) ? null : r.mobile().trim());
        s.setAddress(blank(r.address()) ? null : r.address().trim());
        s.setDob(r.dob());
        s.setJoinedAt(r.joinedAt() != null ? r.joinedAt() : LocalDate.now());
        s.setAadhaar(blank(r.aadhaar()) ? null : r.aadhaar().trim());
        s.setPan(blank(r.pan()) ? null : r.pan().trim().toUpperCase());
        s.setBankName(blank(r.bankName()) ? null : r.bankName().trim());
        s.setAccountHolder(blank(r.accountHolder()) ? null : r.accountHolder().trim());
        s.setAccountNumber(blank(r.accountNumber()) ? null : r.accountNumber().trim());
        s.setIfsc(blank(r.ifsc()) ? null : r.ifsc().trim().toUpperCase());
        s.setSalary(money(r.salary()));
        s.setNotes(blank(r.notes()) ? null : r.notes().trim());
        s.setActive(r.active());
        boolean temp = Boolean.TRUE.equals(r.temporary());
        if (temp && blank(r.mobile())) throw ApiException.bad("Please enter the mobile number of the helper");
        s.setTemporary(temp);
        s.setEventName(blank(r.eventName()) ? null : r.eventName().trim());
        s.setValidTill(temp ? r.validTill() : null);
    }

    /* ---------------- documents ---------------- */

    @Transactional
    public SupportStaffDocument addDocument(Long staffId, String label, MultipartFile file, String actor) {
        SupportStaff s = get(staffId);
        if (!DOCUMENT_LABELS.contains(label)) throw ApiException.bad("Unknown document type");
        StoredFile sf = files.store(file);
        SupportStaffDocument d = new SupportStaffDocument();
        d.setStaff(s);
        d.setLabel(label);
        d.setFile(sf);
        d.setFileName(sf.getFileName());
        d.setContentType(sf.getContentType());
        d.setSizeBytes(sf.getSizeBytes());
        log.log(actor, "Uploaded " + label + " for " + s.getName());
        return docs.save(d);
    }

    @Transactional
    public void deleteDocument(Long staffId, Long docId, String actor) {
        SupportStaffDocument d = docs.findById(docId).orElseThrow(() -> ApiException.notFound("Document not found"));
        if (d.getStaff() == null || !d.getStaff().getId().equals(staffId)) throw ApiException.notFound("Document not found");
        log.log(actor, "Deleted a document (" + d.getLabel() + ") of " + d.getStaff().getName());
        docs.delete(d);
    }

    /* ---------------- salary payments ---------------- */

    @Transactional
    public SupportStaffPayment addPayment(Long staffId, PaymentRequest r, String actor) {
        SupportStaff s = get(staffId);
        SupportStaffPayment p = new SupportStaffPayment();
        p.setStaff(s);
        p.setForMonth(r.forMonth());
        if (r.base() != null) {
            // salary calculation, same rules as the teacher payroll: base − (base ÷ days × absent days) − other deduction + bonus
            int days = YearMonth.parse(r.forMonth()).lengthOfMonth();
            int absent = r.absentDays() == null ? 0 : r.absentDays();
            BigDecimal absentDed = PayrollMath.deduction(r.base(), absent, days);
            BigDecimal net = PayrollMath.net(r.base(), absentDed, r.bonus(), r.otherDeduction());
            if (net.signum() < 0) throw ApiException.bad("Deductions are more than the salary");
            p.setBase(money(r.base()));
            p.setAbsentDays(absent);
            p.setAbsentDeduction(money(absentDed));
            p.setOtherDeduction(money(r.otherDeduction()));
            p.setBonus(money(r.bonus()));
            p.setAmount(money(net));
        } else {
            if (r.amount() == null) throw ApiException.bad("Please enter the amount paid");
            p.setAmount(money(r.amount()));
        }
        p.setMode(blank(r.mode()) ? null : r.mode().trim());
        p.setPaidOn(r.paidOn() != null ? r.paidOn() : LocalDate.now());
        p.setNote(blank(r.note()) ? null : r.note().trim());
        log.log(actor, "Recorded salary payment of Rs " + p.getAmount() + " (" + p.getForMonth() + ") for " + s.getName());
        return payments.save(p);
    }

    @Transactional
    public void deletePayment(Long staffId, Long paymentId, String actor) {
        SupportStaffPayment p = payments.findById(paymentId).orElseThrow(() -> ApiException.notFound("Payment not found"));
        if (p.getStaff() == null || !p.getStaff().getId().equals(staffId)) throw ApiException.notFound("Payment not found");
        log.log(actor, "Deleted a salary payment (" + p.getForMonth() + ") of " + p.getStaff().getName());
        payments.delete(p);
    }
}
