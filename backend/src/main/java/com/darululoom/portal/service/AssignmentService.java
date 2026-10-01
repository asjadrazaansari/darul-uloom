package com.darululoom.portal.service;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.common.Enums.TeacherStatus;
import com.darululoom.portal.domain.AssignmentHistory;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.repo.AssignmentHistoryRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.TeacherRepository;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Assign / reassign students to teachers, one by one or in bulk. */
@Service
@RequiredArgsConstructor
public class AssignmentService {

    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final AssignmentHistoryRepository history;
    private final LogService log;

    /** @param teacherId null = unassign. Returns how many students really changed. */
    @Transactional
    public int assign(List<Long> studentIds, Long teacherId, String reason, String actor) {
        Teacher to = null;
        if (teacherId != null) {
            to = teachers.findById(teacherId).orElseThrow(() -> ApiException.notFound("Teacher not found"));
            if (to.getStatus() != TeacherStatus.ACTIVE) throw ApiException.conflict("This teacher is inactive");
        }
        int changed = 0;
        for (Long id : studentIds) {
            Student s = students.findById(id).orElseThrow(() -> ApiException.notFound("Student " + id + " not found"));
            if (s.getStatus() != StudentStatus.ACTIVE) continue;
            Long current = s.getTeacher() == null ? null : s.getTeacher().getId();
            if (Objects.equals(current, teacherId)) continue;

            AssignmentHistory h = new AssignmentHistory();
            h.setStudent(s);
            h.setFromTeacher(s.getTeacher());
            h.setToTeacher(to);
            h.setChangedBy(actor);
            h.setReason(reason);
            history.save(h);
            s.setTeacher(to);
            students.save(s);
            changed++;
        }
        if (changed > 0) {
            log.log(actor, to == null
                ? changed + " student(s) unassigned from their teacher"
                : changed + " student(s) assigned to " + to.getName() + (reason == null || reason.isBlank() ? "" : " (" + reason + ")"));
        }
        return changed;
    }

    /** Move every active student of one teacher to another (e.g. teacher on long leave). */
    @Transactional
    public int transferAll(Long fromTeacherId, Long toTeacherId, String reason, String actor) {
        if (Objects.equals(fromTeacherId, toTeacherId)) throw ApiException.bad("Choose two different teachers");
        List<Long> ids = students.findByTeacher_IdAndStatus(fromTeacherId, StudentStatus.ACTIVE).stream().map(Student::getId).toList();
        if (ids.isEmpty()) throw ApiException.bad("This teacher has no students to transfer");
        return assign(ids, toTeacherId, reason == null || reason.isBlank() ? "Bulk transfer" : reason, actor);
    }

    @Transactional(readOnly = true)
    public List<AssignmentHistory> recent() {
        return history.findTop200ByOrderByChangedAtDesc();
    }
}
