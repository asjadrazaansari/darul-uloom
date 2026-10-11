package com.darululoom.portal.repo;

import com.darululoom.portal.domain.SupportStaffPayment;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportStaffPaymentRepository extends JpaRepository<SupportStaffPayment, Long> {
    List<SupportStaffPayment> findByStaff_IdOrderByForMonthDescIdDesc(Long staffId);
}
