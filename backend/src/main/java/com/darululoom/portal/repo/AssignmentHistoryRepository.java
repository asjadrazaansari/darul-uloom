package com.darululoom.portal.repo;

import com.darululoom.portal.domain.AssignmentHistory;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AssignmentHistoryRepository extends JpaRepository<AssignmentHistory, Long> {
    List<AssignmentHistory> findTop200ByOrderByChangedAtDesc();
}
