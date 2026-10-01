package com.darululoom.portal.repo;

import com.darululoom.portal.domain.MessEntry;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MessRepository extends JpaRepository<MessEntry, Long> {
    List<MessEntry> findByDate(LocalDate date);

    List<MessEntry> findByDateBetweenOrderByDateDesc(LocalDate from, LocalDate to);

    Optional<MessEntry> findFirstByDateLessThanOrderByDateDesc(LocalDate date);
}
