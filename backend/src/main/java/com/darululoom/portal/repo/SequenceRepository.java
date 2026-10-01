package com.darululoom.portal.repo;

import com.darululoom.portal.domain.SequenceCounter;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SequenceRepository extends JpaRepository<SequenceCounter, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from SequenceCounter c where c.name = :name")
    Optional<SequenceCounter> lockByName(@Param("name") String name);
}
