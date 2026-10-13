package com.darululoom.portal.web;

import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.AttendanceRecord;
import com.darululoom.portal.domain.SalaryRecord;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.StudentLeave;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.domain.TeacherDocument;
import com.darululoom.portal.domain.TeacherLeave;
import com.darululoom.portal.dto.Dtos.AttendanceDay;
import com.darululoom.portal.dto.Dtos.AttendanceRequest;
import com.darululoom.portal.dto.Dtos.SubjectAttendanceDay;
import com.darululoom.portal.dto.Dtos.SubjectAttendanceRequest;
import com.darululoom.portal.dto.Dtos.SubjectEnrollment;
import com.darululoom.portal.dto.Dtos.LeaveBalance;
import com.darululoom.portal.dto.Dtos.StudentLeaveRequest;
import com.darululoom.portal.dto.Dtos.TeacherLeaveRequest;
import com.darululoom.portal.security.AuthUser;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.AttendanceService;
import com.darululoom.portal.service.FileService;
import com.darululoom.portal.service.LeaveService;
import com.darululoom.portal.service.PayrollService;
import com.darululoom.portal.service.StudentService;
import com.darululoom.portal.service.SubjectService;
import com.darululoom.portal.service.TeacherService;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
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
    private final SubjectService subjects;
    private final LeaveService leaves;
    private final PayrollService payroll;
    private final FileService files;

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
        return students.list(null, StudentStatus.ACTIVE, CurrentUser.get().teacherId(), false, null, null, null, null)
            .stream().map(TeacherController::withoutDetails).toList();
    }

    /** a copy without the admin-only "details" (parents' income, mobile …) — teachers do not need them */
    private static Student withoutDetails(Student s) {
        Student c = new Student();
        c.setId(s.getId());
        c.setCode(s.getCode());
        c.setApplicationNo(s.getApplicationNo());
        c.setName(s.getName());
        c.setFatherName(s.getFatherName());
        c.setMobile(s.getMobile());
        c.setDob(s.getDob());
        c.setAddress(s.getAddress());
        c.setProgram(s.getProgram());
        c.setTeacher(s.getTeacher());
        c.setHostel(s.isHostel());
        c.setRoom(s.getRoom());
        c.setJoinedAt(s.getJoinedAt());
        c.setCourseEnd(s.getCourseEnd());
        c.setStatus(s.getStatus());
        c.setReleasedAt(s.getReleasedAt());
        c.setReleaseReason(s.getReleaseReason());
        c.setReleaseRemarks(s.getReleaseRemarks());
        c.setNotes(s.getNotes());
        c.setPhoto(s.getPhoto());
        return c;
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

    /** Same as /attendance/range, but one compact record per day — much lighter. */
    @GetMapping("/attendance/compact")
    public List<AttendanceDay> attendanceCompact(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        return attendance.compactRange(from, to, CurrentUser.get(), null);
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

    /* ---------- my own documents (read only — the admin uploads them) ---------- */

    @GetMapping("/documents")
    public List<TeacherDocument> myDocuments() {
        return teachers.documents(CurrentUser.get().teacherId());
    }

    /** Opens / downloads one of MY documents. A file that is not mine answers 404. */
    @GetMapping("/files/{id}")
    public ResponseEntity<byte[]> myFile(@PathVariable Long id, @RequestParam(defaultValue = "false") boolean download) {
        AuthUser me = CurrentUser.get();
        StoredFile f = teachers.ownFile(me.teacherId(), id);
        org.slf4j.LoggerFactory.getLogger("AUDIT").info("file {} ({}) opened by teacher {}", f.getId(), f.getContentType(), me.username());
        ResponseEntity.BodyBuilder b = ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(f.getContentType()))
            .header(HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.builder(download ? "attachment" : "inline").filename(f.getFileName(), StandardCharsets.UTF_8).build().toString())
            .header("X-Content-Type-Options", "nosniff")
            .cacheControl(CacheControl.noStore());
        if (f.getContentType().startsWith("image/")) b = b.header("Content-Security-Policy", "default-src 'none'");
        return b.body(files.bytes(f));
    }

    /* ---------- my salary slips ---------- */

    @GetMapping("/salary")
    public List<SalaryRecord> salary() {
        return payroll.history(CurrentUser.get().teacherId());
    }

    /* ---------- subjects I teach ---------- */

    /** The students I teach a subject to + which subject (their class teacher may be someone else). */
    @GetMapping("/subjects")
    public List<SubjectEnrollment> mySubjects() {
        return subjects.mine(CurrentUser.get());
    }

    /** The students behind /subjects (same shape as /students, without the admin-only details). */
    @GetMapping("/subject-students")
    public List<Student> mySubjectStudents() {
        return subjects.studentsOfMySubjects(CurrentUser.get()).stream().map(TeacherController::withoutDetails).toList();
    }

    @GetMapping("/attendance/subjects/compact")
    public List<SubjectAttendanceDay> subjectAttendanceCompact(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        return subjects.compactRange(from, to, CurrentUser.get(), null);
    }

    @PostMapping("/attendance/subjects")
    public Map<String, Integer> saveSubjectAttendance(@Valid @RequestBody SubjectAttendanceRequest r) {
        return Map.of("saved", subjects.save(r, CurrentUser.get()));
    }
}
