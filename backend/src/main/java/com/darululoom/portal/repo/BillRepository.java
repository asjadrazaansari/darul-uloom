package com.darululoom.portal.repo;

import com.darululoom.portal.domain.Bill;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BillRepository extends JpaRepository<Bill, Long> {
    List<Bill> findAllByOrderByDueDateDesc();
}
