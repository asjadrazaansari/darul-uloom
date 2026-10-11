package com.darululoom.portal.repo;

import com.darululoom.portal.domain.SupportStaffDocument;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportStaffDocumentRepository extends JpaRepository<SupportStaffDocument, Long> {
    List<SupportStaffDocument> findByStaff_IdOrderByAddedAtDesc(Long staffId);
}
