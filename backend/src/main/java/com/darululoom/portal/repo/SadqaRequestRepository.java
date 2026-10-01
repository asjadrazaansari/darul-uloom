package com.darululoom.portal.repo;

import com.darululoom.portal.common.Enums.RequestStatus;
import com.darululoom.portal.domain.SadqaRequest;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SadqaRequestRepository extends JpaRepository<SadqaRequest, Long> {
    Optional<SadqaRequest> findByRequestNo(String requestNo);

    List<SadqaRequest> findAllByOrderByCreatedAtDesc();

    long countByStatus(RequestStatus status);
}
