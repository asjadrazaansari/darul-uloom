package com.darululoom.portal.repo;

import com.darululoom.portal.domain.TeacherDocument;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TeacherDocumentRepository extends JpaRepository<TeacherDocument, Long> {
    List<TeacherDocument> findByTeacher_IdOrderByAddedAtDesc(Long teacherId);

    Optional<TeacherDocument> findFirstByTeacher_IdAndFile_Id(Long teacherId, Long fileId);
}
