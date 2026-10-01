package com.darululoom.portal.web;

import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.AttendanceRecord;
import com.darululoom.portal.domain.SalaryRecord;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.StudentLeave;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.domain.TeacherLeave;
import com.darululoom.portal.dto.Dtos.AttendanceRequest;
import com.darululoom.portal.dto.Dtos.LeaveBalance;
import com.darululoom.portal.dto.Dtos.StudentLeaveRequest;
import com.darululoom.portal.dto.Dtos.TeacherLeaveRequest;
import com.darululoom.portal.security.AuthUser;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.AttendanceService;
import com.darululoom.portal.service.LeaveService;
import com.darululoom.portal.service.PayrollService;
import com.darululoom.portal.service.StudentService;
import com.darululoom.portal.service.TeacherService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The teacher's own portal. Every call is automatically limited to the signed-in teacher
 * (their students, their leave, their salary) — a teacher id is never taken from the request.
 */
@RestController
@RequestMapping("/api/teacher")
@RequiredArgsConstructor
public class TeacherController {

    private final StudentService students;
    private final TeacherService teachers;
    private final AttendanceService attendance;
    private final LeaveService leaves;
    private final PayrollService payroll;

    @GetMapping("/me")
    public Map<String, Object> me() {
        AuthUser me = CurrentUser.get();
        Teacher t = teachers.get(me.teacherId());
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("teacher", t);
        m.put("studentCount", students.list(null, StudentStatus.ACTIVE, me.teacherId(), false, null, null, null, null).size());
        m.put("leaveBalance", leaves.balance(me.teacherId(), Year.now().getValue()));
        return m;
    }

    @GetMapping("/students")
    public List<Student> myStudents() {
        return students.list(null, StudentStatus.ACTIVE, CurrentUser.get().teacherId(), false, null, null, null, null);
    }

    /* ---------- attendance ---------- */

    @GetMapping("/attendance")
    public List<AttendanceRecord> attendance(@RequestParam LocalDate date) {
        return attendance.forDate(date, CurrentUser.get(), null);
    }

    @PostMapping("/attendance")
    public Map<String, Integer> saveAttendance(@Valid @RequestBody AttendanceRequest r) {
        return Map.of("saved", attendance.save(r, CurrentUser.get()));
    }

    /** Attendance of my students between two dates (at most 400 days). */
    @GetMapping("/attendance/range")
    public List<AttendanceRecord> attendanceRange(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        return attendance.range(from, to, CurrentUser.get(), null);
    }

    @GetMapping("/attendance/monthly")
    public List<Map<String, Object>> monthly(@RequestParam String month) {
        return attendance.monthly(month, CurrentUser.get(), null);
    }

    /* ---------- leave given to students ---------- */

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

    /* ---------- my own leave ---------- */

    @GetMapping("/leaves")
    public List<TeacherLeave> myLeaves() {
        return leaves.mine(CurrentUser.get().teacherId());
    }

    /** Sends a request to the admin (status PENDING). */
    @PostMapping("/leaves")
    @ResponseStatus(HttpStatus.CREATED)
    public TeacherLeave requestLeave(@Valid @RequestBody TeacherLeaveRequest r) {
        return leaves.request(CurrentUser.get(), r);
    }

    @DeleteMapping("/leaves/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelLeave(@PathVariable Long id) {
        leaves.cancelOwn(id, CurrentUser.get());
    }

    @GetMapping("/leaves/balance")
    public LeaveBalance balance() {
        return leaves.balance(CurrentUser.get().teacherId(), Year.now().getValue());
    }

    /* ---------- my salary slips ---------- */

    @GetMapping("/salary")
    public List<SalaryRecord> salary() {
        return payroll.history(CurrentUser.get().teacherId());
    }
}
