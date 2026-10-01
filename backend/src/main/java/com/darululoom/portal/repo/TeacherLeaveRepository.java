package com.darululoom.portal.repo;

import com.darululoom.portal.common.Enums.LeaveStatus;
import com.darululoom.portal.domain.TeacherLeave;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeacherLeaveRepository extends JpaRepository<TeacherLeave, Long> {
    List<TeacherLeave> findAllByOrderByFromDateDesc();

    List<TeacherLeave> findByTeacher_IdOrderByFromDateDesc(Long teacherId);

    long countByStatus(LeaveStatus status);
}
