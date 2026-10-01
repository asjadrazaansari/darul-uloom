package com.darululoom.portal.repo;

import com.darululoom.portal.domain.MaintenanceTask;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MaintenanceRepository extends JpaRepository<MaintenanceTask, Long> {
    List<MaintenanceTask> findAllByOrderByReportedOnDesc();
}
