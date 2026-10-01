package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.money;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.BillStatus;
import com.darululoom.portal.common.Enums.MaintStatus;
import com.darululoom.portal.common.Enums.Priority;
import com.darululoom.portal.domain.Bill;
import com.darululoom.portal.domain.Expense;
import com.darululoom.portal.domain.MaintenanceTask;
import com.darululoom.portal.dto.Dtos.BillPay;
import com.darululoom.portal.dto.Dtos.BillRequest;
import com.darululoom.portal.dto.Dtos.ExpenseRequest;
import com.darululoom.portal.dto.Dtos.MaintRequest;
import com.darululoom.portal.repo.BillRepository;
import com.darululoom.portal.repo.ExpenseRepository;
import com.darululoom.portal.repo.MaintenanceRepository;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Bills (light, water…), maintenance / repairs, and other expenses. */
@Service
@RequiredArgsConstructor
public class FinanceService {

    private final BillRepository bills;
    private final MaintenanceRepository maint;
    private final ExpenseRepository expenses;
    private final LogService log;

    /* ================= bills ================= */

    @Transactional(readOnly = true)
    public List<Bill> bills() {
        return bills.findAllByOrderByDueDateDesc();
    }

    @Transactional
    public Bill saveBill(Long id, BillRequest r, String actor) {
        Bill b = id == null ? new Bill() : bills.findById(id).orElseThrow(() -> ApiException.notFound("Bill not found"));
        b.setKind(r.kind().trim());
        b.setPeriod(r.period());
        b.setAmount(r.amount());
        b.setDueDate(r.dueDate());
        b.setNotes(r.notes());
        log.log(actor, (id == null ? "Added " : "Updated ") + b.getKind() + " bill (" + b.getPeriod() + ")");
        return bills.save(b);
    }

    @Transactional
    public Bill payBill(Long id, BillPay p, String actor) {
        Bill b = bills.findById(id).orElseThrow(() -> ApiException.notFound("Bill not found"));
        if (b.getStatus() == BillStatus.PAID) throw ApiException.conflict("This bill is already paid");
        b.setStatus(BillStatus.PAID);
        b.setPaidOn(p.paidOn());
        b.setMode(p.mode());
        b.setRef(p.ref());
        log.log(actor, "Paid " + b.getKind() + " (" + b.getPeriod() + ") — ₹ " + b.getAmount().toPlainString());
        return bills.save(b);
    }

    @Transactional
    public void deleteBill(Long id, String actor) {
        Bill b = bills.findById(id).orElseThrow(() -> ApiException.notFound("Bill not found"));
        log.log(actor, "Deleted " + b.getKind() + " bill");
        bills.delete(b);
    }

    /* ================= maintenance ================= */

    @Transactional(readOnly = true)
    public List<MaintenanceTask> maintenance() {
        return maint.findAllByOrderByReportedOnDesc();
    }

    @Transactional
    public MaintenanceTask saveMaint(Long id, MaintRequest r, String actor) {
        MaintenanceTask m = id == null ? new MaintenanceTask() : maint.findById(id).orElseThrow(() -> ApiException.notFound("Item not found"));
        m.setTitle(r.title().trim());
        m.setArea(r.area());
        m.setPriority(r.priority() == null ? Priority.MEDIUM : r.priority());
        m.setStatus(r.status() == null ? MaintStatus.OPEN : r.status());
        m.setReportedOn(r.reportedOn() == null ? LocalDate.now() : r.reportedOn());
        m.setCost(money(r.cost()));
        m.setVendor(r.vendor());
        m.setNotes(r.notes());
        m.setDoneOn(m.getStatus() == MaintStatus.DONE ? (r.doneOn() == null ? LocalDate.now() : r.doneOn()) : null);
        log.log(actor, (id == null ? "Logged" : "Updated") + " maintenance: " + m.getTitle());
        return maint.save(m);
    }

    @Transactional
    public void deleteMaint(Long id, String actor) {
        MaintenanceTask m = maint.findById(id).orElseThrow(() -> ApiException.notFound("Item not found"));
        log.log(actor, "Deleted maintenance: " + m.getTitle());
        maint.delete(m);
    }

    /* ================= other expenses ================= */

    @Transactional(readOnly = true)
    public List<Expense> expensesRange(LocalDate from, LocalDate to) {
        return expenses.findByDateBetweenOrderByDateDesc(from, to);
    }

    /** @param month "2026-05"; empty = current month */
    @Transactional(readOnly = true)
    public List<Expense> expenses(String month) {
        YearMonth ym = month == null || month.isBlank() ? YearMonth.now() : YearMonth.parse(month);
        return expenses.findByDateBetweenOrderByDateDesc(ym.atDay(1), ym.atEndOfMonth());
    }

    @Transactional
    public Expense saveExpense(Long id, ExpenseRequest r, String actor) {
        Expense e = id == null ? new Expense() : expenses.findById(id).orElseThrow(() -> ApiException.notFound("Expense not found"));
        e.setDate(r.date());
        e.setCategory(r.category().trim());
        e.setAmount(r.amount());
        e.setDescription(r.description());
        e.setPaidTo(r.paidTo());
        log.log(actor, (id == null ? "Expense added: " : "Expense updated: ") + e.getCategory() + " ₹ " + e.getAmount().toPlainString());
        return expenses.save(e);
    }

    @Transactional
    public void deleteExpense(Long id, String actor) {
        Expense e = expenses.findById(id).orElseThrow(() -> ApiException.notFound("Expense not found"));
        log.log(actor, "Deleted an expense (" + e.getCategory() + ")");
        expenses.delete(e);
    }
}
