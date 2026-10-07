package com.darululoom.portal.repo;

import com.darululoom.portal.domain.StudentDocument;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface StudentDocumentRepository extends JpaRepository<StudentDocument, Long> {
    List<StudentDocument> findByStudent_IdOrderByAddedAtDesc(Long studentId);
}
