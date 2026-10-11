package com.darululoom.portal.repo;

import com.darululoom.portal.domain.FatihaVisit;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface FatihaVisitRepository extends JpaRepository<FatihaVisit, Long> {
    List<FatihaVisit> findAllByOrderByVisitDateDescIdDesc();
}
