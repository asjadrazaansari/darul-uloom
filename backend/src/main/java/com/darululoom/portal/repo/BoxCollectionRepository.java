package com.darululoom.portal.repo;

import com.darululoom.portal.domain.BoxCollection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BoxCollectionRepository extends JpaRepository<BoxCollection, Long> {
    List<BoxCollection> findAllByOrderByDateDesc();

    List<BoxCollection> findByBox_Id(Long boxId);
}
