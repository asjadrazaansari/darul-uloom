package com.darululoom.portal.web;

import com.darululoom.portal.common.Enums.ApplicationStatus;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.AdmissionApplication;
import com.darululoom.portal.domain.AssignmentHistory;
import com.darululoom.portal.domain.AttendanceRecord;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.StudentDocument;
import com.darululoom.portal.dto.Dtos.AppDecision;
import com.darululoom.portal.dto.Dtos.ApplicationDetail;
import com.darululoom.portal.dto.Dtos.AssignRequest;
import com.darululoom.portal.dto.Dtos.AttendanceDay;
import com.darululoom.portal.dto.Dtos.AttendanceRequest;
import com.darululoom.portal.dto.Dtos.SubjectAssignRequest;
import com.darululoom.portal.dto.Dtos.SubjectAttendanceDay;
import com.darululoom.portal.dto.Dtos.SubjectAttendanceRequest;
import com.darululoom.portal.dto.Dtos.SubjectEnrollment;
import com.darululoom.portal.dto.Dtos.ReleaseRequest;
import com.darululoom.portal.dto.Dtos.StudentRequest;
import com.darululoom.portal.dto.Dtos.TransferRequest;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.ApplicationService;
import com.darululoom.portal.service.AssignmentService;
import com.darululoom.portal.service.AttendanceService;
import com.darululoom.portal.service.SubjectService;
import com.darululoom.portal.service.StudentService;
import jakarta.validation.Valid;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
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

/** Admin: admission applications, students, teacher assignment and attendance. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminAcademicController {

    private final ApplicationService applications;
    private final StudentService students;
    private final AssignmentService assignments;
    private final AttendanceService attendance;
    private final SubjectService subjects;

    /* ---------- applications ---------- */

    /** List view — no Aadhaar / PAN here. Open one application to see everything. */
    @GetMapping("/applications")
    public List<com.darululoom.portal.dto.ViewDtos.ApplicationSummary> applications(
        @RequestParam(required = false) ApplicationStatus status, @RequestParam(required = false) String q) {
        return applications.summaries(status, q);
    }

    /** Full application with documents and Aadhaar / PAN. Each opening is written to the AUDIT log. */
    @GetMapping("/applications/{id}")
    public ApplicationDetail application(@PathVariable Long id) {
        return applications.detail(id, CurrentUser.actor());
    }

    /** Approve (creates the student record), decline (reason required) or move back to UNDER_REVIEW. */
    @PutMapping("/applications/{id}/decision")
    public AdmissionApplication decide(@PathVariable Long id, @Valid @RequestBody AppDecision d) {
        return applications.decide(id, d.status(), d.remarks(), CurrentUser.actor());
    }

    /* ---------- students ---------- */

    @GetMapping("/students")
    public List<Student> students(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) StudentStatus status,
        @RequestParam(required = false) Long teacherId,
        @RequestParam(defaultValue = "false") boolean unassigned,
        @RequestParam(required = false) Boolean hostel,
        @RequestParam(required = false) String program,
        @RequestParam(required = false) LocalDate joinedFrom,
        @RequestParam(required = false) LocalDate joinedTo) {
        return students.list(q, status, teacherId, unassigned, hostel, program, joinedFrom, joinedTo);
    }

    @GetMapping("/students/{id}")
    public Student student(@PathVariable Long id) {
        return students.get(id);
    }

    /** Extra admission details (parents, address parts, education) — admin only, never in the list. */
    @GetMapping("/students/{id}/profile")
    public Map<String, String> studentProfile(@PathVariable Long id) {
        return students.profile(id);
    }

    @PostMapping("/students")
    @ResponseStatus(HttpStatus.CREATED)
    public Student addStudent(@Valid @RequestBody StudentRequest r) {
        return students.save(null, r, CurrentUser.actor());
    }

    @PutMapping("/students/{id}")
    public Student updateStudent(@PathVariable Long id, @Valid @RequestBody StudentRequest r) {
        return students.save(id, r, CurrentUser.actor());
    }

    @PostMapping("/students/{id}/release")
    public Student release(@PathVariable Long id, @Valid @RequestBody ReleaseRequest r) {
        return students.release(id, r, CurrentUser.actor());
    }

    @PostMapping("/students/{id}/readmit")
    public Student readmit(@PathVariable Long id) {
        return students.readmit(id, CurrentUser.actor());
    }

    /* ---------- student documents (uploaded while editing a student) ---------- */

    @GetMapping("/students/{id}/documents")
    public List<StudentDocument> studentDocuments(@PathVariable Long id) {
        return students.documents(id);
    }

    /** multipart/form-data: <b>label</b> (text) + <b>file</b>. The file is shown through GET /api/admin/files/{fileId}. */
    @PostMapping(value = "/students/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public StudentDocument addStudentDocument(@PathVariable Long id, @RequestParam String label, @RequestParam("file") MultipartFile file) {
        return students.addDocument(id, label, file, CurrentUser.actor());
    }

    @DeleteMapping("/students/{id}/documents/{docId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteStudentDocument(@PathVariable Long id, @PathVariable Long docId) {
        students.deleteDocument(id, docId, CurrentUser.actor());
    }

    /* ---------- assignment of students to teachers ---------- */

    /** teacherId = null unassigns. */
    @PostMapping("/assignments")
    public Map<String, Integer> assign(@Valid @RequestBody AssignRequest r) {
        return Map.of("changed", assignments.assign(r.studentIds(), r.teacherId(), r.reason(), CurrentUser.actor()));
    }

    @PostMapping("/assignments/transfer")
    public Map<String, Integer> transfer(@Valid @RequestBody TransferRequest r) {
        return Map.of("changed", assignments.transferAll(r.fromTeacherId(), r.toTeacherId(), r.reason(), CurrentUser.actor()));
    }

    @GetMapping("/assignments/history")
    public List<AssignmentHistory> history() {
        return assignments.recent();
    }

    /* ---------- attendance ---------- */

    @GetMapping("/attendance")
    public List<AttendanceRecord> attendanceOf(@RequestParam LocalDate date, @RequestParam(required = false) Long teacherId) {
        return attendance.forDate(date, CurrentUser.get(), teacherId);
    }

    @PostMapping("/attendance")
    public Map<String, Integer> saveAttendance(@Valid @RequestBody AttendanceRequest r) {
        return Map.of("saved", attendance.save(r, CurrentUser.get()));
    }

    /** Attendance between two dates (at most 400 days). */
    @GetMapping("/attendance/range")
    public List<AttendanceRecord> attendanceRange(
        @RequestParam LocalDate from, @RequestParam LocalDate to, @RequestParam(required = false) Long teacherId) {
        return attendance.range(from, to, CurrentUser.get(), teacherId);
    }

    /** Same as /attendance/range, but one compact record per day (status string per student) — much lighter. */
    @GetMapping("/attendance/compact")
    public List<AttendanceDay> attendanceCompact(
        @RequestParam LocalDate from, @RequestParam LocalDate to, @RequestParam(required = false) Long teacherId) {
        return attendance.compactRange(from, to, CurrentUser.get(), teacherId);
    }

    @GetMapping("/attendance/monthly")
    public List<Map<String, Object>> monthly(@RequestParam String month, @RequestParam(required = false) Long teacherId) {
        return attendance.monthly(month, CurrentUser.get(), teacherId);
    }

    /* ---------- subjects: which student studies what, with which teacher ---------- */

    @GetMapping("/assignments/subjects")
    public List<SubjectEnrollment> subjectEnrollments() {
        return subjects.all();
    }

    /** teacherId = null removes the subject from the students. */
    @PostMapping("/assignments/subjects")
    public Map<String, Integer> assignSubject(@Valid @RequestBody SubjectAssignRequest r) {
        return Map.of("changed", subjects.assign(r.studentIds(), r.subject(), r.teacherId(), CurrentUser.actor()));
    }

    /* ---------- subject-wise attendance ---------- */

    @GetMapping("/attendance/subjects/compact")
    public List<SubjectAttendanceDay> subjectAttendanceCompact(
        @RequestParam LocalDate from, @RequestParam LocalDate to, @RequestParam(required = false) Long teacherId) {
        return subjects.compactRange(from, to, CurrentUser.get(), teacherId);
    }

    @PostMapping("/attendance/subjects")
    public Map<String, Integer> saveSubjectAttendance(@Valid @RequestBody SubjectAttendanceRequest r) {
        return Map.of("saved", subjects.save(r, CurrentUser.get()));
    }
}
