package com.darululoom.portal.repo;

import com.darululoom.portal.domain.Donation;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DonationRepository extends JpaRepository<Donation, Long> {
    Optional<Donation> findByReferenceNo(String referenceNo);

    List<Donation> findAllByOrderByCreatedAtDesc();
}
