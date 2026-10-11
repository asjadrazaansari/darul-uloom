package com.darululoom.portal.repo;

import com.darululoom.portal.domain.DawatRecord;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DawatRecordRepository extends JpaRepository<DawatRecord, Long> {
    List<DawatRecord> findAllByOrderByIdDesc();
}
