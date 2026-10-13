package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Catalog;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.common.Enums.TeacherStatus;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.StudentSubject;
import com.darululoom.portal.domain.SubjectAttendanceRecord;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.dto.Dtos.Mark;
import com.darululoom.portal.dto.Dtos.SubjectAttendanceDay;
import com.darululoom.portal.dto.Dtos.SubjectAttendanceRequest;
import com.darululoom.portal.dto.Dtos.SubjectEnrollment;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.StudentSubjectRepository;
import com.darululoom.portal.repo.SubjectAttendanceRepository;
import com.darululoom.portal.repo.TeacherRepository;
import com.darululoom.portal.security.AuthUser;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Subject-wise teaching: which student studies which subject with which teacher (a student can study several
 * subjects, each with a different teacher), and the attendance of each subject.
 * The class teacher's daily attendance ({@link AttendanceService}) is separate and untouched.
 */
@Service
@RequiredArgsConstructor
public class SubjectService {

    private final StudentSubjectRepository enrolments;
    private final SubjectAttendanceRepository attendance;
    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final LogService log;

    /** Returns the catalog spelling of a subject, or fails. */
    static String cleanSubject(String s) {
        if (s != null) {
            for (String c : Catalog.SUBJECTS) if (c.equalsIgnoreCase(s.trim())) return c;
        }
        throw ApiException.bad("Unknown subject. Choose one of: " + String.join(", ", Catalog.SUBJECTS));
    }

    private static SubjectEnrollment dto(StudentSubject e) {
        return new SubjectEnrollment(e.getStudent().getId(), e.getSubject(), e.getTeacher().getId());
    }

    /* ---------------- who studies what ---------------- */

    /** Admin: every active student's subjects. */
    @Transactional(readOnly = true)
    public List<SubjectEnrollment> all() {
        return enrolments.findByStudent_Status(StudentStatus.ACTIVE).stream().map(SubjectService::dto).toList();
    }

    /** Teacher: only the subjects this teacher teaches. */
    @Transactional(readOnly = true)
    public List<SubjectEnrollment> mine(AuthUser me) {
        return enrolments.findByTeacher_IdAndStudent_Status(me.teacherId(), StudentStatus.ACTIVE).stream().map(SubjectService::dto).toList();
    }

    /** Students (no matter who their class teacher is) that this teacher teaches at least one subject to. */
    @Transactional(readOnly = true)
    public List<Student> studentsOfMySubjects(AuthUser me) {
        Set<Long> ids = new LinkedHashSet<>();
        for (StudentSubject e : enrolments.findByTeacher_IdAndStudent_Status(me.teacherId(), StudentStatus.ACTIVE)) {
            ids.add(e.getStudent().getId());
        }
        // real (loaded) students, not lazy proxies — the controller reads them after this transaction has ended
        return students.findAllById(ids);
    }

    /** teacherId = null removes the subject from the students. Returns how many students really changed. */
    @Transactional
    public int assign(List<Long> studentIds, String subjectRaw, Long teacherId, String actor) {
        String subject = cleanSubject(subjectRaw);
        Teacher to = null;
        if (teacherId != null) {
            to = teachers.findById(teacherId).orElseThrow(() -> ApiException.notFound("Teacher not found"));
            if (to.getStatus() != TeacherStatus.ACTIVE) throw ApiException.conflict("This teacher is inactive");
        }
        int changed = 0;
        for (Long id : new HashSet<>(studentIds)) {
            Student s = students.findById(id).orElseThrow(() -> ApiException.notFound("Student " + id + " not found"));
            if (s.getStatus() != StudentStatus.ACTIVE) continue;
            StudentSubject cur = enrolments.findByStudent_IdAndSubject(id, subject).orElse(null);
            if (to == null) {
                if (cur != null) {
                    enrolments.delete(cur);
                    changed++;
                }
                continue;
            }
            if (cur == null) {
                cur = new StudentSubject();
                cur.setStudent(s);
                cur.setSubject(subject);
            } else if (Objects.equals(cur.getTeacher().getId(), teacherId)) {
                continue;
            }
            cur.setTeacher(to);
            enrolments.save(cur);
            changed++;
        }
        if (changed > 0) {
            log.log(actor, to == null
                ? subject + " removed from " + changed + " student(s)"
                : changed + " student(s) set to study " + subject + " with " + to.getName());
        }
        return changed;
    }

    /* ---------------- attendance ---------------- */

    /** subject → ids of the students a person may mark for that subject (teacher: only their own; admin: everyone, optionally one teacher's). */
    private Map<String, Set<Long>> scope(AuthUser me, Long teacherFilter) {
        List<StudentSubject> rows = me.isAdmin()
            ? enrolments.findByStudent_Status(StudentStatus.ACTIVE)
            : enrolments.findByTeacher_IdAndStudent_Status(me.teacherId(), StudentStatus.ACTIVE);
        Map<String, Set<Long>> out = new HashMap<>();
        for (StudentSubject e : rows) {
            if (me.isAdmin() && teacherFilter != null && !teacherFilter.equals(e.getTeacher().getId())) continue;
            out.computeIfAbsent(e.getSubject(), k -> new HashSet<>()).add(e.getStudent().getId());
        }
        return out;
    }

    /** One small record per subject per day (same compact shape as the class attendance). */
    @Transactional(readOnly = true)
    public List<SubjectAttendanceDay> compactRange(LocalDate from, LocalDate to, AuthUser me, Long teacherFilter) {
        if (to.isBefore(from) || ChronoUnit.DAYS.between(from, to) > 400) throw ApiException.bad("Choose a range of at most 400 days");
        Map<String, Set<Long>> allowed = scope(me, teacherFilter);
        Map<String, Map<LocalDate, List<SubjectAttendanceRecord>>> grouped = new TreeMap<>();
        for (SubjectAttendanceRecord r : attendance.findByDateBetween(from, to)) {
            Set<Long> ok = allowed.get(r.getSubject());
            if (ok == null || !ok.contains(r.getStudent().getId())) continue;
            grouped.computeIfAbsent(r.getSubject(), k -> new TreeMap<>()).computeIfAbsent(r.getDate(), k -> new ArrayList<>()).add(r);
        }
        List<SubjectAttendanceDay> out = new ArrayList<>();
        grouped.forEach((subject, byDate) -> byDate.forEach((date, recs) -> {
            List<Long> ids = new ArrayList<>();
            List<String> people = new ArrayList<>();
            StringBuilder s = new StringBuilder();
            StringBuilder m = new StringBuilder();
            for (SubjectAttendanceRecord r : recs) {
                ids.add(r.getStudent().getId());
                s.append(r.getStatus().name());
                String who = r.getMarkedBy() == null ? "" : r.getMarkedBy();
                int idx = people.indexOf(who);
                if (idx < 0) {
                    idx = people.size();
                    people.add(who);
                }
                m.append((char) ('0' + idx));
            }
            out.add(new SubjectAttendanceDay(subject, date, ids, s.toString(), m.toString(), people));
        }));
        return out;
    }

    /** Saves (or updates) one subject's marks for a day. A teacher can only mark students who study that subject with them. */
    @Transactional
    public int save(SubjectAttendanceRequest r, AuthUser me) {
        String subject = cleanSubject(r.subject());
        if (r.date().isAfter(LocalDate.now())) throw ApiException.bad("Attendance cannot be marked for a future date");
        Set<Long> allowed = scope(me, null).getOrDefault(subject, Set.of());
        Map<Long, SubjectAttendanceRecord> existing = new HashMap<>();
        for (SubjectAttendanceRecord a : attendance.findByDateAndSubject(r.date(), subject)) existing.put(a.getStudent().getId(), a);
        int n = 0;
        for (Mark m : r.marks()) {
            if (!allowed.contains(m.studentId())) {
                throw ApiException.forbidden("Student " + m.studentId() + " does not study " + subject + (me.isAdmin() ? "" : " with you"));
            }
            SubjectAttendanceRecord rec = existing.get(m.studentId());
            if (rec == null) {
                rec = new SubjectAttendanceRecord();
                rec.setStudent(students.getReferenceById(m.studentId()));
                rec.setSubject(subject);
                existing.put(m.studentId(), rec);
            }
            rec.setDate(r.date());
            rec.setStatus(m.status());
            rec.setMarkedBy(me.displayName());
            rec.setMarkedAt(LocalDateTime.now());
            attendance.save(rec);
            n++;
        }
        log.log(me.displayName(), subject + " attendance saved for " + r.date() + " — " + n + " student(s)");
        return n;
    }
}
