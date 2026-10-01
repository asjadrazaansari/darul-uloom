package com.darululoom.portal.repo;

import com.darululoom.portal.domain.StudentLeave;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentLeaveRepository extends JpaRepository<StudentLeave, Long> {
    List<StudentLeave> findAllByOrderByFromDateDesc();
}
