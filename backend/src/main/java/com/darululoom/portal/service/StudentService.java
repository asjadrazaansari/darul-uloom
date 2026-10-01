package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;
import static com.darululoom.portal.common.Txt.nz;
import static com.darululoom.portal.common.Txt.pad;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.AdmissionApplication;
import com.darululoom.portal.domain.AssignmentHistory;
import com.darululoom.portal.domain.Room;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.dto.Dtos.ReleaseRequest;
import com.darululoom.portal.dto.Dtos.StudentRequest;
import com.darululoom.portal.repo.AssignmentHistoryRepository;
import com.darululoom.portal.repo.RoomRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.TeacherRepository;
import java.time.LocalDate;
import java.time.Year;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class StudentService {

    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final RoomRepository rooms;
    private final AssignmentHistoryRepository history;
    private final SequenceService seq;
    private final LogService log;

    @Transactional(readOnly = true)
    public List<Student> list(String q, StudentStatus status, Long teacherId, boolean unassigned, Boolean hostel,
                              String program, LocalDate joinedFrom, LocalDate joinedTo) {
        String ql = nz(q).trim().toLowerCase();
        return students.findAll(Sort.by("name")).stream()
            .filter(s -> status == null || s.getStatus() == status)
            .filter(s -> !unassigned || s.getTeacher() == null)
            .filter(s -> teacherId == null || (s.getTeacher() != null && teacherId.equals(s.getTeacher().getId())))
            .filter(s -> hostel == null || s.isHostel() == hostel)
            .filter(s -> blank(program) || program.equals(s.getProgram()))
            .filter(s -> joinedFrom == null || (s.getJoinedAt() != null && !s.getJoinedAt().isBefore(joinedFrom)))
            .filter(s -> joinedTo == null || (s.getJoinedAt() != null && !s.getJoinedAt().isAfter(joinedTo)))
            .filter(s -> ql.isEmpty() || (s.getCode() + " " + s.getName() + " " + nz(s.getFatherName()) + " " + nz(s.getMobile())
                + " " + nz(s.getProgram()) + " " + nz(s.getApplicationNo())).toLowerCase().contains(ql))
            .toList();
    }

    @Transactional(readOnly = true)
    public Student get(Long id) {
        return students.findById(id).orElseThrow(() -> ApiException.notFound("Student not found"));
    }

    @Transactional
    public Student save(Long id, StudentRequest r, String actor) {
        Student s;
        if (id == null) {
            s = new Student();
            s.setCode(nextCode());
            s.setStatus(StudentStatus.ACTIVE);
        } else {
            s = get(id);
        }
        if (r.courseEnd() != null && r.joinedAt() != null && r.courseEnd().isBefore(r.joinedAt())) {
            throw ApiException.bad("Course end date cannot be before the joining date");
        }

        Long before = s.getTeacher() == null ? null : s.getTeacher().getId();
        Teacher teacher = r.teacherId() == null ? null
            : teachers.findById(r.teacherId()).orElseThrow(() -> ApiException.bad("Selected teacher does not exist"));

        Room room = null;
        if (r.hostel() && r.roomId() != null) {
            room = rooms.findById(r.roomId()).orElseThrow(() -> ApiException.bad("Selected room does not exist"));
            final Long selfId = s.getId(); // "s" is reassigned below, so the lambda must not capture it
            long occupied = students.findByRoom_IdAndStatus(room.getId(), StudentStatus.ACTIVE).stream()
                .filter(x -> !Objects.equals(x.getId(), selfId)).count();
            if (occupied >= room.getCapacity()) throw ApiException.conflict(room.getName() + " is already full (" + room.getCapacity() + " beds)");
        }

        s.setName(r.name().trim());
        s.setFatherName(r.fatherName());
        s.setMobile(r.mobile());
        s.setDob(r.dob());
        s.setAddress(r.address());
        s.setProgram(r.program());
        s.setTeacher(teacher);
        s.setHostel(r.hostel());
        s.setRoom(room);
        s.setJoinedAt(r.joinedAt() != null ? r.joinedAt() : (s.getJoinedAt() != null ? s.getJoinedAt() : LocalDate.now()));
        s.setCourseEnd(r.courseEnd());
        s.setNotes(r.notes());
        s = students.save(s);

        if (!Objects.equals(before, r.teacherId())) {
            AssignmentHistory h = new AssignmentHistory();
            h.setStudent(s);
            h.setFromTeacher(before == null ? null : teachers.getReferenceById(before));
            h.setToTeacher(teacher);
            h.setChangedBy(actor);
            history.save(h);
        }
        log.log(actor, (id == null ? "Added" : "Updated") + " student " + s.getName() + " (" + s.getCode() + ")");
        return s;
    }

    /** Release a student (course completed, left…). The room becomes free, history is kept. */
    @Transactional
    public Student release(Long id, ReleaseRequest r, String actor) {
        Student s = get(id);
        if (s.getStatus() == StudentStatus.RELEASED) throw ApiException.conflict("Student is already released");
        s.setStatus(StudentStatus.RELEASED);
        s.setReleasedAt(r.date());
        s.setReleaseReason(r.reason());
        s.setReleaseRemarks(r.remarks());
        s.setRoom(null);
        log.log(actor, "Released student " + s.getName() + " — " + r.reason());
        return students.save(s);
    }

    @Transactional
    public Student readmit(Long id, String actor) {
        Student s = get(id);
        s.setStatus(StudentStatus.ACTIVE);
        s.setReleasedAt(null);
        s.setReleaseReason(null);
        s.setReleaseRemarks(null);
        log.log(actor, "Re-admitted student " + s.getName());
        return students.save(s);
    }

    /** Called when an application is approved. */
    @Transactional
    public Student createFromApplication(AdmissionApplication a) {
        Student s = new Student();
        s.setCode(nextCode());
        s.setApplicationNo(a.getAppNo());
        s.setName(a.getStudent().getFullName());
        s.setFatherName(a.getFather() == null ? null : a.getFather().getFullName());
        s.setMobile(a.getFather() != null && !blank(a.getFather().getMobile()) ? a.getFather().getMobile() : a.getStudent().getContact());
        s.setDob(a.getStudent().getDob());
        AddressInfoText.apply(s, a);
        s.setProgram(a.getProgram());
        s.setJoinedAt(LocalDate.now());
        s.setPhoto(a.getPhoto());
        return students.save(s);
    }

    private String nextCode() {
        return "STU-" + Year.now().getValue() + "-" + pad(seq.next("STU"), 3);
    }

    /** one-line address from the application */
    private static final class AddressInfoText {
        static void apply(Student s, AdmissionApplication a) {
            var ad = a.getAddress();
            if (ad == null) return;
            s.setAddress(String.join(", ", java.util.stream.Stream.of(ad.getAddress(), ad.getMohalla(), ad.getCity(), ad.getPin())
                .filter(x -> !blank(x)).toList()));
        }
    }
}
