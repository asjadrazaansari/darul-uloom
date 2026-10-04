package com.darululoom.portal.repo;

import com.darululoom.portal.domain.MadarsaDocument;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MadarsaDocumentRepository extends JpaRepository<MadarsaDocument, Long> {
    List<MadarsaDocument> findAllByOrderByIdAsc();
}
