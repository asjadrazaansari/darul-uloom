package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.nz;

import com.darululoom.portal.common.Enums.BillStatus;
import com.darululoom.portal.common.Enums.DonationStatus;
import com.darululoom.portal.dto.Dtos.LedgerResponse;
import com.darululoom.portal.dto.Dtos.MonthSummary;
import com.darululoom.portal.dto.Dtos.Tx;
import com.darululoom.portal.repo.BillRepository;
import com.darululoom.portal.repo.BoxCollectionRepository;
import com.darululoom.portal.repo.DonationRepository;
import com.darululoom.portal.repo.ExpenseRepository;
import com.darululoom.portal.repo.MaintenanceRepository;
import com.darululoom.portal.repo.MessRepository;
import com.darululoom.portal.repo.SalaryRepository;
import com.darululoom.portal.repo.SupportStaffPaymentRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Builds one combined ledger of every rupee that came in (received donations, Sadqa box collections)
 * and went out (teacher salary, non-teaching staff salary, paid bills, repairs, mess, other expenses).
 */
@Service
@RequiredArgsConstructor
public class LedgerService {

    public static final List<String> IN_SOURCES = List.of("Donation", "Sadqa Box");
    public static final List<String> OUT_SOURCES = List.of("Teacher Salary", "Staff Salary", "Bill", "Maintenance", "Mess / Kitchen", "Other Expense");

    private final DonationRepository donations;
    private final BoxCollectionRepository collections;
    private final SalaryRepository salaries;
    private final SupportStaffPaymentRepository staffPayments;
    private final BillRepository bills;
    private final MaintenanceRepository maint;
    private final ExpenseRepository expenses;
    private final MessRepository mess;

    @Transactional(readOnly = true)
    public List<Tx> all() {
        List<Tx> out = new ArrayList<>();

        donations.findAll().stream().filter(d -> d.getStatus() == DonationStatus.RECEIVED).forEach(d -> out.add(new Tx(
            "don-" + d.getReferenceNo(),
            d.getReceivedAt() != null ? d.getReceivedAt() : d.getCreatedAt().toLocalDate(),
            "in", "Donation", d.getPurpose(), d.getName(), d.getReferenceNo(), d.getMode(),
            d.getReceivedAmount() != null ? d.getReceivedAmount() : d.getAmount(),
            d.isAnonymous() ? "Donor asked to keep the name private" : (nz(d.getEsaal()).isEmpty() ? "" : "Esaal-e-Sawab: " + d.getEsaal()))));

        collections.findAll().forEach(c -> out.add(new Tx(
            "box-" + c.getId(), c.getDate(), "in", "Sadqa Box", "Box collection",
            c.getBox().getHolderName(), c.getBox().getSerial(), "Cash", c.getAmount(),
            nz(c.getNotes()).isEmpty() ? "Collected by " + nz(c.getCollectedBy()) : c.getNotes())));

        salaries.findAll().forEach(r -> out.add(new Tx(
            "sal-" + r.getId(), r.getPaidOn(), "out", "Teacher Salary", "Salary",
            r.getTeacher().getName(), nz(r.getRef()).isEmpty() ? r.getMonth() : r.getRef(), nz(r.getMode()),
            r.getNet(), "Salary for " + r.getMonth())));

        // non-teaching staff (cook, peon …) salary is an expense too
        staffPayments.findAll().forEach(p -> out.add(new Tx(
            "ssal-" + p.getId(), p.getPaidOn(), "out", "Staff Salary", "Salary",
            p.getStaff().getName() + " (" + p.getStaff().getRole() + ")", p.getForMonth(), nz(p.getMode()),
            p.getAmount(), "Salary for " + p.getForMonth() + (nz(p.getNote()).isEmpty() ? "" : " — " + p.getNote()))));

        bills.findAll().stream().filter(b -> b.getStatus() == BillStatus.PAID && b.getPaidOn() != null).forEach(b -> out.add(new Tx(
            "bill-" + b.getId(), b.getPaidOn(), "out", "Bill", b.getKind(),
            b.getKind() + " — " + nz(b.getPeriod()), nz(b.getRef()), nz(b.getMode()), b.getAmount(), nz(b.getNotes()))));

        maint.findAll().stream().filter(m -> m.getCost().signum() > 0).forEach(m -> out.add(new Tx(
            "mt-" + m.getId(), m.getDoneOn() != null ? m.getDoneOn() : m.getReportedOn(), "out", "Maintenance", nz(m.getArea()),
            m.getTitle(), nz(m.getVendor()), "", m.getCost(), m.getStatus().name())));

        expenses.findAll().forEach(e -> out.add(new Tx(
            "ex-" + e.getId(), e.getDate(), "out", "Other Expense", e.getCategory(),
            nz(e.getPaidTo()).isEmpty() ? nz(e.getDescription()) : e.getPaidTo(), "", "", e.getAmount(), nz(e.getDescription()))));

        mess.findAll().stream().filter(m -> m.getActualCost().signum() > 0).forEach(m -> out.add(new Tx(
            "ms-" + m.getId(), m.getDate(), "out", "Mess / Kitchen", m.getMeal().name(),
            m.getDish(), "", "", m.getActualCost(), m.getPersons() + " persons")));

        out.sort(Comparator.comparing(Tx::date, Comparator.nullsLast(Comparator.reverseOrder())));
        return out;
    }

    /** Filtered ledger + totals. kind = "in" / "out" / null. */
    @Transactional(readOnly = true)
    public LedgerResponse query(LocalDate from, LocalDate to, String q, String kind, String source) {
        String ql = nz(q).trim().toLowerCase();
        List<Tx> rows = all().stream()
            .filter(t -> from == null || (t.date() != null && !t.date().isBefore(from)))
            .filter(t -> to == null || (t.date() != null && !t.date().isAfter(to)))
            .filter(t -> kind == null || kind.isBlank() || kind.equals(t.kind()))
            .filter(t -> source == null || source.isBlank() || source.equals(t.source()))
            .filter(t -> ql.isEmpty() || (t.name() + " " + t.ref() + " " + t.category() + " " + t.note() + " " + t.source()).toLowerCase().contains(ql))
            .toList();
        return new LedgerResponse(rows, sum(rows, "in"), sum(rows, "out"));
    }

    /** 12 rows (Jan–Dec) of collection and expenses for a year. */
    @Transactional(readOnly = true)
    public List<MonthSummary> year(int year) {
        List<Tx> rows = all().stream().filter(t -> t.date() != null && t.date().getYear() == year).toList();
        List<MonthSummary> out = new ArrayList<>();
        for (int m = 1; m <= 12; m++) {
            final int month = m;
            List<Tx> mm = rows.stream().filter(t -> t.date().getMonthValue() == month).toList();
            out.add(new MonthSummary(String.format("%d-%02d", year, m), sum(mm, "in"), sum(mm, "out")));
        }
        return out;
    }

    @Transactional(readOnly = true)
    public Map<String, BigDecimal> overall() {
        List<Tx> rows = all();
        BigDecimal in = sum(rows, "in"), out = sum(rows, "out");
        Map<String, BigDecimal> m = new LinkedHashMap<>();
        m.put("collection", in);
        m.put("expenses", out);
        m.put("balance", in.subtract(out));
        return m;
    }

    public static BigDecimal sum(List<Tx> rows, String kind) {
        return rows.stream().filter(t -> kind.equals(t.kind())).map(Tx::amount).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
