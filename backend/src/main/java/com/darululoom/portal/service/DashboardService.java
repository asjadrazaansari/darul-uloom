package com.darululoom.portal.service;

import static com.darululoom.portal.service.LedgerService.sum;

import com.darululoom.portal.common.Catalog;
import com.darululoom.portal.common.Enums.ApplicationStatus;
import com.darululoom.portal.common.Enums.AttendanceStatus;
import com.darululoom.portal.common.Enums.BillStatus;
import com.darululoom.portal.common.Enums.BoxStatus;
import com.darululoom.portal.common.Enums.LeaveStatus;
import com.darululoom.portal.common.Enums.MaintStatus;
import com.darululoom.portal.common.Enums.Priority;
import com.darululoom.portal.common.Enums.RequestStatus;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.common.Enums.TeacherStatus;
import com.darululoom.portal.domain.AttendanceRecord;
import com.darululoom.portal.domain.PortalSetting;
import com.darululoom.portal.domain.Room;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.dto.Dtos.Alert;
import com.darululoom.portal.dto.Dtos.Tx;
import com.darululoom.portal.repo.AdmissionApplicationRepository;
import com.darululoom.portal.repo.AttendanceRepository;
import com.darululoom.portal.repo.BillRepository;
import com.darululoom.portal.repo.MaintenanceRepository;
import com.darululoom.portal.repo.MessRepository;
import com.darululoom.portal.repo.PortalSettingRepository;
import com.darululoom.portal.repo.RoomRepository;
import com.darululoom.portal.repo.SadqaBoxRepository;
import com.darululoom.portal.repo.SadqaRequestRepository;
import com.darululoom.portal.repo.SalaryRepository;
import com.darululoom.portal.repo.StudentLeaveRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.TeacherDocumentRepository;
import com.darululoom.portal.repo.TeacherLeaveRepository;
import com.darululoom.portal.repo.TeacherRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Numbers for the dashboard and the list of reminders ("alerts"). */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private final AdmissionApplicationRepository apps;
    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final TeacherDocumentRepository teacherDocs;
    private final TeacherLeaveRepository teacherLeaves;
    private final StudentLeaveRepository studentLeaves;
    private final RoomRepository rooms;
    private final AttendanceRepository attendance;
    private final MessRepository mess;
    private final BillRepository bills;
    private final MaintenanceRepository maint;
    private final SalaryRepository salaries;
    private final SadqaRequestRepository requests;
    private final SadqaBoxRepository boxes;
    private final PortalSettingRepository settings;
    private final LedgerService ledger;

    private PortalSetting setting() {
        return settings.findById(1L).orElseGet(PortalSetting::defaults);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> stats() {
        LocalDate today = LocalDate.now();
        String ym = YearMonth.from(today).toString();
        List<Student> active = students.findByStatus(StudentStatus.ACTIVE);
        List<Student> hostel = active.stream().filter(Student::isHostel).toList();
        int beds = rooms.findAll().stream().mapToInt(Room::getCapacity).sum();
        Set<Long> activeIds = active.stream().map(Student::getId).collect(Collectors.toSet());
        List<AttendanceRecord> todays = attendance.findByDate(today).stream().filter(a -> activeIds.contains(a.getStudent().getId())).toList();
        long present = todays.stream().filter(a -> a.getStatus() == AttendanceStatus.P).count();
        long absent = todays.stream().filter(a -> a.getStatus() == AttendanceStatus.A).count();
        long onLeave = todays.stream().filter(a -> a.getStatus() == AttendanceStatus.L).count();

        List<Tx> tx = ledger.all();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("applicationsToReview", apps.countByStatus(ApplicationStatus.UNDER_REVIEW));
        m.put("applicationsTotal", apps.count());
        m.put("activeStudents", active.size());
        m.put("releasedStudents", students.findByStatus(StudentStatus.RELEASED).size());
        m.put("unassignedStudents", active.stream().filter(s -> s.getTeacher() == null).count());
        m.put("hostelResidents", hostel.size());
        m.put("beds", beds);
        m.put("occupiedBeds", hostel.stream().filter(s -> s.getRoom() != null).count());
        m.put("activeTeachers", teachers.findAll().stream().filter(t -> t.getStatus() == TeacherStatus.ACTIVE).count());
        m.put("teacherLeaveRequests", teacherLeaves.countByStatus(LeaveStatus.PENDING));
        m.put("teachersOnLeaveToday", teacherLeaves.findAll().stream()
            .filter(l -> l.getStatus() == LeaveStatus.APPROVED && !l.getFromDate().isAfter(today) && !l.getToDate().isBefore(today)).count());
        m.put("studentsOnLeaveToday", studentLeaves.findAll().stream().filter(l -> !l.getFromDate().isAfter(today) && !l.getToDate().isBefore(today)).count());
        m.put("sadqaRequestsToReview", requests.countByStatus(RequestStatus.REQUEST_RECEIVED));
        m.put("activeBoxes", boxes.findAll().stream().filter(b -> b.getStatus() == BoxStatus.ACTIVE).count());
        var pending = bills.findAll().stream().filter(b -> b.getStatus() == BillStatus.PENDING).toList();
        m.put("billsPending", pending.size());
        m.put("billsPendingAmount", pending.stream().map(b -> b.getAmount()).reduce(BigDecimal.ZERO, BigDecimal::add));
        m.put("openMaintenance", maint.findAll().stream().filter(x -> x.getStatus() != MaintStatus.DONE).count());
        m.put("attendanceToday", Map.of("present", present, "absent", absent, "leave", onLeave, "notMarked", Math.max(0, active.size() - todays.size())));
        var todayMess = mess.findByDate(today);
        m.put("messToday", Map.of(
            "entries", todayMess.size(),
            "cost", todayMess.stream().map(x -> x.getActualCost().signum() > 0 ? x.getActualCost() : x.getEstCost()).reduce(BigDecimal.ZERO, BigDecimal::add)));

        List<Tx> month = tx.stream().filter(t -> t.date() != null && t.date().toString().startsWith(ym)).toList();
        List<Tx> year = tx.stream().filter(t -> t.date() != null && t.date().getYear() == today.getYear()).toList();
        m.put("thisMonth", Map.of("collection", sum(month, "in"), "expenses", sum(month, "out")));
        m.put("thisYear", Map.of("collection", sum(year, "in"), "expenses", sum(year, "out")));
        m.put("overall", Map.of("collection", sum(tx, "in"), "expenses", sum(tx, "out")));
        return m;
    }

    @Transactional(readOnly = true)
    public List<Alert> alerts() {
        List<Alert> out = new ArrayList<>();
        LocalDate t = LocalDate.now();
        PortalSetting st = setting();

        long pa = apps.countByStatus(ApplicationStatus.UNDER_REVIEW);
        if (pa > 0) out.add(new Alert("medium", pa + " admission application" + (pa > 1 ? "s" : "") + " waiting for review", "applications"));
        long pr = requests.countByStatus(RequestStatus.REQUEST_RECEIVED);
        if (pr > 0) out.add(new Alert("medium", pr + " Sadqa Box request" + (pr > 1 ? "s" : "") + " waiting for review", "boxes"));
        long pd = requests.countByStatus(RequestStatus.APPROVED);
        if (pd > 0) out.add(new Alert("info", pd + " approved Sadqa Box request" + (pd > 1 ? "s" : "") + " waiting to be delivered", "boxes"));
        long pl = teacherLeaves.countByStatus(LeaveStatus.PENDING);
        if (pl > 0) out.add(new Alert("medium", pl + " teacher leave request" + (pl > 1 ? "s" : "") + " waiting for approval", "leaves"));

        List<Student> active = students.findByStatus(StudentStatus.ACTIVE);
        Map<Long, Long> perRoom = active.stream().filter(s -> s.getRoom() != null).collect(Collectors.groupingBy(s -> s.getRoom().getId(), Collectors.counting()));
        for (Room r : rooms.findAll()) {
            long n = perRoom.getOrDefault(r.getId(), 0L);
            if (n > r.getCapacity()) out.add(new Alert("high", r.getName() + " is over capacity (" + n + " / " + r.getCapacity() + ")", "hostel"));
            else if (n == r.getCapacity() && n > 0) out.add(new Alert("info", r.getName() + " is full (" + n + " / " + r.getCapacity() + ")", "hostel"));
        }
        long noRoom = active.stream().filter(s -> s.isHostel() && s.getRoom() == null).count();
        if (noRoom > 0) out.add(new Alert("medium", noRoom + " hostel student" + (noRoom > 1 ? "s have" : " has") + " no room assigned", "hostel"));
        long noTeacher = active.stream().filter(s -> s.getTeacher() == null).count();
        if (noTeacher > 0) out.add(new Alert("medium", noTeacher + " student" + (noTeacher > 1 ? "s have" : " has") + " no teacher assigned", "assign"));

        for (Student s : active) {
            if (s.getCourseEnd() == null) continue;
            long d = ChronoUnit.DAYS.between(t, s.getCourseEnd());
            if (d < 0) out.add(new Alert("high", s.getName() + ": course end date passed " + (-d) + " day(s) ago — release or extend", "students"));
            else if (d <= st.getAlertDays()) {
                out.add(new Alert("medium", s.getName() + ": course ends in " + d + " day(s)" + (s.getRoom() != null ? " — " + s.getRoom().getName() + " to be vacated" : ""), s.getRoom() != null ? "hostel" : "students"));
            }
        }

        List<Teacher> allTeachers = teachers.findAll();
        Set<Long> onLeaveToday = teacherLeaves.findAll().stream()
            .filter(l -> l.getStatus() == LeaveStatus.APPROVED && !l.getFromDate().isAfter(t) && !l.getToDate().isBefore(t))
            .map(l -> l.getTeacher().getId()).collect(Collectors.toSet());
        Set<Long> markedToday = attendance.findByDate(t).stream().map(a -> a.getStudent().getId()).collect(Collectors.toSet());

        for (Teacher tc : allTeachers) {
            List<Student> mine = active.stream().filter(s -> s.getTeacher() != null && s.getTeacher().getId().equals(tc.getId())).toList();
            if (tc.getStatus() == TeacherStatus.INACTIVE) {
                if (!mine.isEmpty()) out.add(new Alert("medium", tc.getName() + " is inactive but still has " + mine.size() + " student(s) — reassign them", "assign"));
                continue;
            }
            List<String> have = teacherDocs.findByTeacher_IdOrderByAddedAtDesc(tc.getId()).stream().map(d -> d.getLabel()).toList();
            List<String> missing = Catalog.TEACHER_REQUIRED_DOCUMENTS.stream().filter(l -> !have.contains(l)).toList();
            if (!missing.isEmpty()) out.add(new Alert("medium", tc.getName() + ": documents missing (" + String.join(", ", missing) + ")", "teachers"));
            if (onLeaveToday.contains(tc.getId())) {
                if (!mine.isEmpty()) out.add(new Alert("info", tc.getName() + " is on leave today — " + mine.size() + " student(s) without their teacher", "assign"));
            } else if (!mine.isEmpty() && mine.stream().noneMatch(s -> markedToday.contains(s.getId()))) {
                out.add(new Alert("info", "Attendance not yet taken today by " + tc.getName(), "attendance"));
            }
        }

        String prev = YearMonth.from(t).minusMonths(1).toString();
        Set<Long> paidPrev = salaries.findByMonth(prev).stream().map(r -> r.getTeacher().getId()).collect(Collectors.toSet());
        List<Teacher> duePrev = allTeachers.stream()
            .filter(x -> x.getStatus() == TeacherStatus.ACTIVE && x.getSalary().signum() > 0 && !paidPrev.contains(x.getId())
                && x.getJoinedAt() != null && YearMonth.from(x.getJoinedAt()).toString().compareTo(prev) <= 0)
            .toList();
        if (!duePrev.isEmpty()) {
            BigDecimal amt = duePrev.stream().map(Teacher::getSalary).reduce(BigDecimal.ZERO, BigDecimal::add);
            out.add(new Alert("medium", "Salary for " + prev + " is pending for " + duePrev.size() + " teacher(s) (₹ " + amt.toPlainString() + ")", "payroll"));
        }
        long noSalary = allTeachers.stream().filter(x -> x.getStatus() == TeacherStatus.ACTIVE && x.getSalary().signum() <= 0).count();
        if (noSalary > 0) out.add(new Alert("info", noSalary + " teacher(s) have no monthly salary set", "teachers"));

        for (var b : bills.findAll()) {
            if (b.getStatus() != BillStatus.PENDING) continue;
            long d = ChronoUnit.DAYS.between(t, b.getDueDate());
            String label = b.getKind() + " (" + b.getPeriod() + ") ₹ " + b.getAmount().toPlainString();
            if (d < 0) out.add(new Alert("high", label + " overdue since " + b.getDueDate(), "finance"));
            else if (d <= 5) out.add(new Alert("medium", label + " due in " + d + " day(s)", "finance"));
        }
        maint.findAll().stream().filter(x -> x.getPriority() == Priority.HIGH && x.getStatus() != MaintStatus.DONE)
            .forEach(x -> out.add(new Alert("high", "High priority maintenance: " + x.getTitle() + " (" + x.getArea() + ")", "finance")));

        if (active.stream().anyMatch(Student::isHostel) && mess.findByDate(t).isEmpty()) {
            out.add(new Alert("info", "Today's mess menu has not been set", "mess"));
        }

        out.sort(Comparator.comparingInt(a -> switch (a.level()) {
            case "high" -> 0;
            case "medium" -> 1;
            default -> 2;
        }));
        return out;
    }
}
