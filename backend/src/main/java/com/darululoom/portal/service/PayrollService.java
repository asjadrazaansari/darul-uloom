package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.money;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.TeacherStatus;
import com.darululoom.portal.domain.SalaryRecord;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.dto.Dtos.SalaryRequest;
import com.darululoom.portal.dto.Dtos.SalaryRow;
import com.darululoom.portal.repo.SalaryRepository;
import com.darululoom.portal.repo.TeacherRepository;
import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.YearMonth;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Monthly teacher salary: automatic unpaid-leave deduction, payment record, history. */
@Service
@RequiredArgsConstructor
public class PayrollService {

    private final TeacherRepository teachers;
    private final SalaryRepository salaries;
    private final LeaveService leaves;
    private final LogService log;

    /** One row per teacher for a month: what is payable and whether it was paid. */
    @Transactional(readOnly = true)
    public List<SalaryRow> month(String month) {
        YearMonth ym = parse(month);
        List<SalaryRecord> paid = salaries.findByMonth(month);
        return teachers.findAll(Sort.by("name")).stream().map(t -> {
            SalaryRecord rec = paid.stream().filter(p -> p.getTeacher().getId().equals(t.getId())).findFirst().orElse(null);
            if (rec == null && t.getStatus() != TeacherStatus.ACTIVE) return null;
            long unpaid = leaves.unpaidDaysIn(t.getId(), ym);
            BigDecimal ded = PayrollMath.deduction(t.getSalary(), unpaid, ym.lengthOfMonth());
            return new SalaryRow(t.getId(), t.getName(), t.getSubject(), t.getStatus(), t.getSalary(), unpaid, ded, t.getSalary().subtract(ded), rec);
        }).filter(Objects::nonNull).toList();
    }

    @Transactional(readOnly = true)
    public List<SalaryRecord> history(Long teacherId) {
        return salaries.findByTeacher_IdOrderByMonthDesc(teacherId);
    }

    /** Records a payment (or corrects an earlier one for the same teacher and month). */
    @Transactional
    public SalaryRecord pay(SalaryRequest r, String actor) {
        Teacher t = teachers.findById(r.teacherId()).orElseThrow(() -> ApiException.notFound("Teacher not found"));
        YearMonth ym = parse(r.month());
        BigDecimal net = PayrollMath.net(r.base(), r.leaveDeduction(), r.bonus(), r.otherDeduction());
        if (net.signum() < 0) throw ApiException.bad("Deductions are more than the salary");

        SalaryRecord rec = salaries.findByTeacher_IdAndMonth(t.getId(), r.month()).orElseGet(SalaryRecord::new);
        rec.setTeacher(t);
        rec.setMonth(r.month());
        rec.setBase(r.base());
        rec.setUnpaidDays(leaves.unpaidDaysIn(t.getId(), ym));
        rec.setLeaveDeduction(money(r.leaveDeduction()));
        rec.setBonus(money(r.bonus()));
        rec.setOtherDeduction(money(r.otherDeduction()));
        rec.setNet(net);
        rec.setPaidOn(r.paidOn());
        rec.setMode(r.mode());
        rec.setRef(r.ref());
        rec.setNotes(r.notes());
        rec.setPaidBy(actor);
        log.log(actor, "Salary paid to " + t.getName() + " for " + r.month() + " — ₹ " + net.toPlainString());
        return salaries.save(rec);
    }

    @Transactional
    public void undo(Long id, String actor) {
        SalaryRecord r = salaries.findById(id).orElseThrow(() -> ApiException.notFound("Payment not found"));
        log.log(actor, "Salary payment reversed for " + r.getTeacher().getName() + " (" + r.getMonth() + ")");
        salaries.delete(r);
    }

    private static YearMonth parse(String month) {
        try {
            return YearMonth.parse(month);
        } catch (DateTimeException e) {
            throw ApiException.bad("Month must look like 2026-05");
        }
    }
}
