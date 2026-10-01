package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.LeaveStatus;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.StudentLeave;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.domain.TeacherLeave;
import com.darululoom.portal.dto.Dtos.LeaveBalance;
import com.darululoom.portal.dto.Dtos.LeaveDecision;
import com.darululoom.portal.dto.Dtos.StudentLeaveRequest;
import com.darululoom.portal.dto.Dtos.TeacherLeaveRequest;
import com.darululoom.portal.repo.StudentLeaveRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.TeacherLeaveRepository;
import com.darululoom.portal.repo.TeacherRepository;
import com.darululoom.portal.security.AuthUser;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Student leave (given by teachers / admin) and teacher leave (requested by teachers, decided by admin). */
@Service
@RequiredArgsConstructor
public class LeaveService {

    private final StudentLeaveRepository studentLeaves;
    private final TeacherLeaveRepository teacherLeaves;
    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final SettingsService settings;
    private final LogService log;

    /* ================= student leave ================= */

    @Transactional(readOnly = true)
    public List<StudentLeave> studentLeaves(AuthUser me) {
        List<StudentLeave> all = studentLeaves.findAllByOrderByFromDateDesc();
        if (me.isAdmin()) return all;
        Set<Long> mine = students.findByTeacher_IdAndStatus(me.teacherId(), StudentStatus.ACTIVE).stream().map(Student::getId).collect(Collectors.toSet());
        return all.stream().filter(l -> mine.contains(l.getStudent().getId())).toList();
    }

    @Transactional
    public StudentLeave giveStudentLeave(StudentLeaveRequest r, AuthUser me) {
        if (r.to().isBefore(r.from())) throw ApiException.bad("'To' date cannot be before 'From' date");
        Student s = students.findById(r.studentId()).orElseThrow(() -> ApiException.notFound("Student not found"));
        if (s.getStatus() != StudentStatus.ACTIVE) throw ApiException.conflict("This student is not active");
        if (!me.isAdmin() && (s.getTeacher() == null || !me.teacherId().equals(s.getTeacher().getId()))) {
            throw ApiException.forbidden("This student is not in your class");
        }
        StudentLeave l = new StudentLeave();
        l.setStudent(s);
        l.setFromDate(r.from());
        l.setToDate(r.to());
        l.setReason(r.reason().trim());
        l.setGivenBy(me.displayName());
        l.setGivenByTeacherId(me.isAdmin() ? null : me.teacherId());
        log.log(me.displayName(), "Leave recorded for " + s.getName() + " (" + r.from() + " – " + r.to() + ")");
        return studentLeaves.save(l);
    }

    @Transactional
    public void deleteStudentLeave(Long id, AuthUser me) {
        StudentLeave l = studentLeaves.findById(id).orElseThrow(() -> ApiException.notFound("Leave not found"));
        if (!me.isAdmin() && !me.teacherId().equals(l.getGivenByTeacherId())) throw ApiException.forbidden("You can delete only the leaves you gave");
        log.log(me.displayName(), "Deleted student leave of " + l.getStudent().getName());
        studentLeaves.delete(l);
    }

    /* ================= teacher leave ================= */

    @Transactional(readOnly = true)
    public List<TeacherLeave> teacherLeaves(LeaveStatus status, Long teacherId) {
        return teacherLeaves.findAllByOrderByFromDateDesc().stream()
            .filter(l -> status == null || l.getStatus() == status)
            .filter(l -> teacherId == null || teacherId.equals(l.getTeacher().getId()))
            .toList();
    }

    @Transactional(readOnly = true)
    public List<TeacherLeave> mine(Long teacherId) {
        return teacherLeaves.findByTeacher_IdOrderByFromDateDesc(teacherId);
    }

    /** A teacher sends a request → PENDING. */
    @Transactional
    public TeacherLeave request(AuthUser me, TeacherLeaveRequest r) {
        Teacher t = teachers.findById(me.teacherId()).orElseThrow(() -> ApiException.notFound("Teacher not found"));
        TeacherLeave l = build(t, r);
        l.setStatus(LeaveStatus.PENDING);
        log.log(me.displayName(), "Requested " + r.type() + " (" + r.from() + " – " + r.to() + ")");
        return teacherLeaves.save(l);
    }

    /** The admin records a leave directly → APPROVED. */
    @Transactional
    public TeacherLeave record(TeacherLeaveRequest r, String actor) {
        if (r.teacherId() == null) throw ApiException.bad("Select a teacher");
        Teacher t = teachers.findById(r.teacherId()).orElseThrow(() -> ApiException.notFound("Teacher not found"));
        TeacherLeave l = build(t, r);
        l.setStatus(LeaveStatus.APPROVED);
        l.setPaid(r.paid() == null || r.paid());
        l.setRecordedByAdmin(true);
        l.setDecidedAt(LocalDateTime.now());
        l.setRemarks("Recorded by admin");
        log.log(actor, "Recorded " + r.type() + " for " + t.getName() + " (" + r.from() + " – " + r.to() + ")");
        return teacherLeaves.save(l);
    }

    private TeacherLeave build(Teacher t, TeacherLeaveRequest r) {
        if (r.to().isBefore(r.from())) throw ApiException.bad("'To' date cannot be before 'From' date");
        boolean clash = teacherLeaves.findByTeacher_IdOrderByFromDateDesc(t.getId()).stream()
            .anyMatch(x -> x.getStatus() != LeaveStatus.DECLINED && !x.getFromDate().isAfter(r.to()) && !r.from().isAfter(x.getToDate()));
        if (clash) throw ApiException.conflict("This overlaps with another leave of the same teacher");
        TeacherLeave l = new TeacherLeave();
        l.setTeacher(t);
        l.setType(r.type().trim());
        l.setFromDate(r.from());
        l.setToDate(r.to());
        l.setReason(r.reason().trim());
        return l;
    }

    /** Approve / decline / re-open. Approving chooses paid or unpaid; declining needs a reason. */
    @Transactional
    public TeacherLeave decide(Long id, LeaveDecision d, String actor) {
        TeacherLeave l = teacherLeaves.findById(id).orElseThrow(() -> ApiException.notFound("Leave not found"));
        if (d.status() == LeaveStatus.DECLINED && blank(d.remarks())) throw ApiException.bad("Please write a reason for declining");
        l.setStatus(d.status());
        if (d.status() == LeaveStatus.APPROVED) l.setPaid(d.paid() == null || d.paid());
        l.setRemarks(blank(d.remarks()) ? null : d.remarks().trim());
        l.setDecidedAt(d.status() == LeaveStatus.PENDING ? null : LocalDateTime.now());
        log.log(actor, d.status() + " leave of " + l.getTeacher().getName() + " (" + l.getFromDate() + " – " + l.getToDate() + ")"
            + (d.status() == LeaveStatus.APPROVED ? (l.isPaid() ? " — paid" : " — unpaid") : ""));
        return teacherLeaves.save(l);
    }

    /** A teacher may withdraw their own request while it is still pending. */
    @Transactional
    public void cancelOwn(Long id, AuthUser me) {
        TeacherLeave l = teacherLeaves.findById(id).orElseThrow(() -> ApiException.notFound("Leave not found"));
        if (!l.getTeacher().getId().equals(me.teacherId())) throw ApiException.forbidden("This is not your request");
        if (l.getStatus() != LeaveStatus.PENDING) throw ApiException.conflict("Only a pending request can be cancelled");
        teacherLeaves.delete(l);
        log.log(me.displayName(), "Cancelled a leave request");
    }

    @Transactional
    public void delete(Long id, String actor) {
        TeacherLeave l = teacherLeaves.findById(id).orElseThrow(() -> ApiException.notFound("Leave not found"));
        log.log(actor, "Removed leave of " + l.getTeacher().getName());
        teacherLeaves.delete(l);
    }

    /* ================= balances used by leave page and payroll ================= */

    private static long overlap(LocalDate a1, LocalDate a2, LocalDate b1, LocalDate b2) {
        LocalDate s = a1.isAfter(b1) ? a1 : b1;
        LocalDate e = a2.isBefore(b2) ? a2 : b2;
        return e.isBefore(s) ? 0 : ChronoUnit.DAYS.between(s, e) + 1;
    }

    @Transactional(readOnly = true)
    public long paidDaysUsed(Long teacherId, int year) {
        LocalDate a = LocalDate.of(year, 1, 1), b = LocalDate.of(year, 12, 31);
        return teacherLeaves.findByTeacher_IdOrderByFromDateDesc(teacherId).stream()
            .filter(l -> l.getStatus() == LeaveStatus.APPROVED && l.isPaid())
            .mapToLong(l -> overlap(l.getFromDate(), l.getToDate(), a, b)).sum();
    }

    /** Approved UNPAID leave days of a teacher inside one month — these are deducted from salary. */
    @Transactional(readOnly = true)
    public long unpaidDaysIn(Long teacherId, YearMonth ym) {
        return teacherLeaves.findByTeacher_IdOrderByFromDateDesc(teacherId).stream()
            .filter(l -> l.getStatus() == LeaveStatus.APPROVED && !l.isPaid())
            .mapToLong(l -> overlap(l.getFromDate(), l.getToDate(), ym.atDay(1), ym.atEndOfMonth())).sum();
    }

    @Transactional(readOnly = true)
    public LeaveBalance balance(Long teacherId, int year) {
        int quota = settings.get().getLeaveQuota();
        long used = paidDaysUsed(teacherId, year);
        LocalDate a = LocalDate.of(year, 1, 1), b = LocalDate.of(year, 12, 31);
        var all = teacherLeaves.findByTeacher_IdOrderByFromDateDesc(teacherId);
        long unpaid = all.stream().filter(l -> l.getStatus() == LeaveStatus.APPROVED && !l.isPaid())
            .mapToLong(l -> overlap(l.getFromDate(), l.getToDate(), a, b)).sum();
        long pending = all.stream().filter(l -> l.getStatus() == LeaveStatus.PENDING).count();
        return new LeaveBalance(teacherId, year, quota, used, quota - used, unpaid, pending);
    }
}
