package com.darululoom.portal.repo;

import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.StudentSubject;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentSubjectRepository extends JpaRepository<StudentSubject, Long> {
    Optional<StudentSubject> findByStudent_IdAndSubject(Long studentId, String subject);

    List<StudentSubject> findByStudent_Status(StudentStatus status);

    List<StudentSubject> findByTeacher_IdAndStudent_Status(Long teacherId, StudentStatus status);
}
