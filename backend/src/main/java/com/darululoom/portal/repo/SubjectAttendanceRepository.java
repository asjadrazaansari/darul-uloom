package com.darululoom.portal.repo;

import com.darululoom.portal.domain.SubjectAttendanceRecord;
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SubjectAttendanceRepository extends JpaRepository<SubjectAttendanceRecord, Long> {
    List<SubjectAttendanceRecord> findByDateAndSubject(LocalDate date, String subject);

    List<SubjectAttendanceRecord> findByDateBetween(LocalDate from, LocalDate to);
}
