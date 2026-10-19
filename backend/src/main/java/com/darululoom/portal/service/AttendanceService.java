package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.AttendanceStatus;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.AttendanceRecord;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.dto.Dtos.AttendanceDay;
import com.darululoom.portal.dto.Dtos.AttendanceRequest;
import com.darululoom.portal.dto.Dtos.Mark;
import com.darululoom.portal.repo.AttendanceRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.security.AuthUser;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AttendanceService {

    private final AttendanceRepository attendance;
    private final StudentRepository students;
    private final LogService log;
    private final WhatsAppService whatsapp;

    /** Students a person may work with: a teacher sees only their own, the admin sees everyone. */
    private List<Student> scope(AuthUser me, Long teacherFilter) {
        if (me.isAdmin()) {
            List<Student> all = students.findByStatus(StudentStatus.ACTIVE);
            if (teacherFilter == null) return all;
            return all.stream().filter(s -> s.getTeacher() != null && teacherFilter.equals(s.getTeacher().getId())).toList();
        }
        return students.findByTeacher_IdAndStatus(me.teacherId(), StudentStatus.ACTIVE);
    }

    @Transactional(readOnly = true)
    public List<AttendanceRecord> forDate(LocalDate date, AuthUser me, Long teacherFilter) {
        Set<Long> ids = scope(me, teacherFilter).stream().map(Student::getId).collect(Collectors.toSet());
        return attendance.findByDate(date).stream().filter(a -> ids.contains(a.getStudent().getId())).toList();
    }

    /** Attendance rows between two dates (at most 400 days) — used by the portal's reports. */
    @Transactional(readOnly = true)
    public List<AttendanceRecord> range(LocalDate from, LocalDate to, AuthUser me, Long teacherFilter) {
        if (to.isBefore(from) || java.time.temporal.ChronoUnit.DAYS.between(from, to) > 400) {
            throw ApiException.bad("Choose a range of at most 400 days");
        }
        Set<Long> ids = scope(me, teacherFilter).stream().map(Student::getId).collect(Collectors.toSet());
        return attendance.findByDateBetween(from, to).stream().filter(a -> ids.contains(a.getStudent().getId())).toList();
    }

    /**
     * Same data as {@link #range}, but one small record per DAY instead of one JSON object per student per day
     * (about 60 times less to send and to hold in the browser).
     */
    @Transactional(readOnly = true)
    public List<AttendanceDay> compactRange(LocalDate from, LocalDate to, AuthUser me, Long teacherFilter) {
        Map<LocalDate, List<AttendanceRecord>> byDate = new java.util.TreeMap<>();
        for (AttendanceRecord r : range(from, to, me, teacherFilter)) {
            byDate.computeIfAbsent(r.getDate(), k -> new java.util.ArrayList<>()).add(r);
        }
        List<AttendanceDay> out = new java.util.ArrayList<>();
        for (Map.Entry<LocalDate, List<AttendanceRecord>> e : byDate.entrySet()) {
            List<Long> ids = new java.util.ArrayList<>();
            List<String> people = new java.util.ArrayList<>();
            StringBuilder s = new StringBuilder();
            StringBuilder m = new StringBuilder();
            for (AttendanceRecord r : e.getValue()) {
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
            out.add(new AttendanceDay(e.getKey(), ids, s.toString(), m.toString(), people));
        }
        return out;
    }

    /** Saves (or updates) the marks of a day. A teacher can only mark their own students. */
    @Transactional
    public int save(AttendanceRequest r, AuthUser me) {
        if (r.date().isAfter(LocalDate.now())) throw ApiException.bad("Attendance cannot be marked for a future date");
        Map<Long, Student> allowed = scope(me, null).stream().collect(Collectors.toMap(Student::getId, s -> s));
        // one query for the whole day instead of one per student
        Map<Long, AttendanceRecord> existing = new java.util.HashMap<>();
        for (AttendanceRecord a : attendance.findByDate(r.date())) existing.put(a.getStudent().getId(), a);
        int n = 0;
        for (Mark m : r.marks()) {
            Student s = allowed.get(m.studentId());
            if (s == null) throw ApiException.forbidden("Student " + m.studentId() + " is not in your class");
            AttendanceRecord rec = existing.get(s.getId());
            if (rec == null) {
                rec = new AttendanceRecord();
                existing.put(s.getId(), rec);
            }
            AttendanceStatus before = rec.getId() == null ? null : rec.getStatus();
            rec.setDate(r.date());
            rec.setStudent(s);
            rec.setStatus(m.status());
            rec.setMarkedBy(me.displayName());
            rec.setMarkedAt(java.time.LocalDateTime.now());
            attendance.save(rec);
            n++;
            // only when the student is NEWLY absent: saving the same register again must not message the family again
            if (m.status() == AttendanceStatus.A && before != AttendanceStatus.A && r.date().equals(LocalDate.now())) {
                whatsapp.notify(WhatsAppService.Event.STUDENT_ABSENT, s.getMobile(), s.getName(),
                    r.date().format(java.time.format.DateTimeFormatter.ofPattern("dd-MM-yyyy")));
            }
        }
        log.log(me.displayName(), "Attendance saved for " + r.date() + " — " + n + " student(s)");
        return n;
    }

    /** Month report: present / absent / leave days and percentage (leave is not counted as absent). */
    @Transactional(readOnly = true)
    public List<Map<String, Object>> monthly(String month, AuthUser me, Long teacherFilter) {
        YearMonth ym = YearMonth.parse(month);
        List<Student> scoped = scope(me, teacherFilter);
        Map<Long, List<AttendanceRecord>> byStudent = attendance.findByDateBetween(ym.atDay(1), ym.atEndOfMonth()).stream()
            .collect(Collectors.groupingBy(a -> a.getStudent().getId()));
        return scoped.stream().map(s -> {
            List<AttendanceRecord> rs = byStudent.getOrDefault(s.getId(), List.of());
            long p = rs.stream().filter(a -> a.getStatus() == AttendanceStatus.P).count();
            long a = rs.stream().filter(x -> x.getStatus() == AttendanceStatus.A).count();
            long l = rs.stream().filter(x -> x.getStatus() == AttendanceStatus.L).count();
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", s.getId());
            row.put("code", s.getCode());
            row.put("name", s.getName());
            row.put("daysMarked", rs.size());
            row.put("present", p);
            row.put("absent", a);
            row.put("leave", l);
            row.put("percent", p + a == 0 ? null : Math.round(p * 100.0 / (p + a)));
            return row;
        }).toList();
    }
}
