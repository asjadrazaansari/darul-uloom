package com.darululoom.portal.repo;

import com.darululoom.portal.domain.AttendanceRecord;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttendanceRepository extends JpaRepository<AttendanceRecord, Long> {
    List<AttendanceRecord> findByDate(LocalDate date);

    List<AttendanceRecord> findByDateBetween(LocalDate from, LocalDate to);
}
