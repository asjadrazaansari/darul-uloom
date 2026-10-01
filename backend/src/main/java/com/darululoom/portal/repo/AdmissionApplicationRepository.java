package com.darululoom.portal.repo;

import com.darululoom.portal.common.Enums.ApplicationStatus;
import com.darululoom.portal.domain.AdmissionApplication;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AdmissionApplicationRepository extends JpaRepository<AdmissionApplication, Long> {
    Optional<AdmissionApplication> findByAppNo(String appNo);

    List<AdmissionApplication> findAllByOrderBySubmittedAtDesc();

    long countByStatus(ApplicationStatus status);
}
