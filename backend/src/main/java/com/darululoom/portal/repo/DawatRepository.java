package com.darululoom.portal.repo;

import com.darululoom.portal.domain.DawatEntry;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DawatRepository extends JpaRepository<DawatEntry, Long> {
    List<DawatEntry> findAllByOrderByFromDateDescIdDesc();
}
