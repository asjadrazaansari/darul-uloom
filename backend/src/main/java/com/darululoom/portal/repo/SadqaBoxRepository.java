package com.darululoom.portal.repo;

import com.darululoom.portal.domain.SadqaBox;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SadqaBoxRepository extends JpaRepository<SadqaBox, Long> {
    List<SadqaBox> findAllByOrderBySerialAsc();

    boolean existsByRequest_Id(Long requestId);

    List<SadqaBox> findByRequest_IdOrderBySerialAsc(Long requestId);

    boolean existsBySerial(String serial);
}
