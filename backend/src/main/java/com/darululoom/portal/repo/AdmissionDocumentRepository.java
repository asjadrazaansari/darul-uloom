package com.darululoom.portal.repo;

import com.darululoom.portal.domain.AdmissionDocument;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdmissionDocumentRepository extends JpaRepository<AdmissionDocument, Long> {
    List<AdmissionDocument> findByApplication_Id(Long applicationId);
}
