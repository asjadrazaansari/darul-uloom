package com.darululoom.portal.repo;

import com.darululoom.portal.domain.SalaryRecord;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SalaryRepository extends JpaRepository<SalaryRecord, Long> {
    Optional<SalaryRecord> findByTeacher_IdAndMonth(Long teacherId, String month);

    List<SalaryRecord> findByMonth(String month);

    List<SalaryRecord> findByTeacher_IdOrderByMonthDesc(Long teacherId);
}
