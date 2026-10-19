package com.darululoom.portal.repo;

import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.Student;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentRepository extends JpaRepository<Student, Long> {
    List<Student> findByStatus(StudentStatus status);

    List<Student> findByTeacher_IdAndStatus(Long teacherId, StudentStatus status);

    List<Student> findByRoom_IdAndStatus(Long roomId, StudentStatus status);

    boolean existsByApplicationNo(String applicationNo);

    java.util.Optional<Student> findFirstByApplicationNo(String applicationNo);
}
