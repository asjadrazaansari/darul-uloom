package com.darululoom.portal.web;

import com.darululoom.portal.common.Enums.LeaveStatus;
import com.darululoom.portal.domain.SalaryRecord;
import com.darululoom.portal.domain.StudentLeave;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.domain.TeacherDocument;
import com.darululoom.portal.domain.TeacherLeave;
import com.darululoom.portal.dto.Dtos.LeaveBalance;
import com.darululoom.portal.dto.Dtos.LeaveDecision;
import com.darululoom.portal.dto.Dtos.SalaryRequest;
import com.darululoom.portal.dto.Dtos.SalaryRow;
import com.darululoom.portal.dto.Dtos.StudentLeaveRequest;
import com.darululoom.portal.dto.Dtos.TeacherLeaveRequest;
import com.darululoom.portal.dto.Dtos.TeacherRequest;
import com.darululoom.portal.dto.Dtos.TeacherSummary;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.LeaveService;
import com.darululoom.portal.service.PayrollService;
import com.darululoom.portal.service.TeacherService;
import jakarta.validation.Valid;
import java.time.Year;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
import org.springframework.web.multipart.MultipartFile;

/** Admin: teachers (with documents), teacher leave, student leave, and salary. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminStaffController {

    private final TeacherService teachers;
    private final LeaveService leaves;
    private final PayrollService payroll;

    /* ---------- teachers ---------- */

    @GetMapping("/teachers")
    public List<TeacherSummary> teachers() {
        return teachers.list();
    }

    @GetMapping("/teachers/{id}")
    public Teacher teacher(@PathVariable Long id) {
        return teachers.get(id);
    }

    @PostMapping("/teachers")
    @ResponseStatus(HttpStatus.CREATED)
    public Teacher addTeacher(@Valid @RequestBody TeacherRequest r) {
        return teachers.create(r, CurrentUser.actor());
    }

    @PutMapping("/teachers/{id}")
    public Teacher updateTeacher(@PathVariable Long id, @Valid @RequestBody TeacherRequest r) {
        return teachers.update(id, r, CurrentUser.actor());
    }

    @GetMapping("/teachers/{id}/documents")
    public List<TeacherDocument> documents(@PathVariable Long id) {
        return teachers.documents(id);
    }

    /** multipart/form-data: <b>label</b> (text) + <b>file</b>. The file is shown through GET /api/admin/files/{fileId}. */
    @PostMapping(value = "/teachers/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public TeacherDocument addDocument(@PathVariable Long id, @RequestParam String label, @RequestParam("file") MultipartFile file) {
        return teachers.addDocument(id, label, file, CurrentUser.actor());
    }

    @DeleteMapping("/teachers/{id}/documents/{docId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDocument(@PathVariable Long id, @PathVariable Long docId) {
        teachers.deleteDocument(id, docId, CurrentUser.actor());
    }

    /* ---------- teacher leave ---------- */

    @GetMapping("/teacher-leaves")
    public List<TeacherLeave> teacherLeaves(@RequestParam(required = false) LeaveStatus status, @RequestParam(required = false) Long teacherId) {
        return leaves.teacherLeaves(status, teacherId);
    }

    /** The admin records a leave directly (saved as APPROVED). */
    @PostMapping("/teacher-leaves")
    @ResponseStatus(HttpStatus.CREATED)
    public TeacherLeave recordTeacherLeave(@Valid @RequestBody TeacherLeaveRequest r) {
        return leaves.record(r, CurrentUser.actor());
    }

    /** Approve (choose paid / unpaid), decline (reason required) or re-open (PENDING). */
    @PutMapping("/teacher-leaves/{id}/decision")
    public TeacherLeave decideTeacherLeave(@PathVariable Long id, @Valid @RequestBody LeaveDecision d) {
        return leaves.decide(id, d, CurrentUser.actor());
    }

    @DeleteMapping("/teacher-leaves/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteTeacherLeave(@PathVariable Long id) {
        leaves.delete(id, CurrentUser.actor());
    }

    @GetMapping("/teacher-leaves/balance")
    public LeaveBalance balance(@RequestParam Long teacherId, @RequestParam(required = false) Integer year) {
        return leaves.balance(teacherId, year == null ? Year.now().getValue() : year);
    }

    /* ---------- student leave (given by teachers / admin) ---------- */

    @GetMapping("/student-leaves")
    public List<StudentLeave> studentLeaves() {
        return leaves.studentLeaves(CurrentUser.get());
    }

    @PostMapping("/student-leaves")
    @ResponseStatus(HttpStatus.CREATED)
    public StudentLeave giveStudentLeave(@Valid @RequestBody StudentLeaveRequest r) {
        return leaves.giveStudentLeave(r, CurrentUser.get());
    }

    @DeleteMapping("/student-leaves/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteStudentLeave(@PathVariable Long id) {
        leaves.deleteStudentLeave(id, CurrentUser.get());
    }

    /* ---------- salary ---------- */

    /** month = 2026-05 → every teacher with payable amount (unpaid-leave deduction already applied) and payment status. */
    @GetMapping("/payroll")
    public List<SalaryRow> payroll(@RequestParam String month) {
        return payroll.month(month);
    }

    @PostMapping("/payroll/pay")
    @ResponseStatus(HttpStatus.CREATED)
    public SalaryRecord pay(@Valid @RequestBody SalaryRequest r) {
        return payroll.pay(r, CurrentUser.actor());
    }

    @DeleteMapping("/payroll/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void undo(@PathVariable Long id) {
        payroll.undo(id, CurrentUser.actor());
    }

    @GetMapping("/payroll/history/{teacherId}")
    public List<SalaryRecord> history(@PathVariable Long teacherId) {
        return payroll.history(teacherId);
    }
}
