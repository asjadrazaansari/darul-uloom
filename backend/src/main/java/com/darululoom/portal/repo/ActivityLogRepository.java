package com.darululoom.portal.repo;

import com.darululoom.portal.domain.ActivityLog;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {
    List<ActivityLog> findTop150ByOrderByLoggedAtDesc();
}
