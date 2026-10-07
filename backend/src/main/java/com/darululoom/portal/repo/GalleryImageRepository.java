package com.darululoom.portal.repo;

import com.darululoom.portal.domain.GalleryImage;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GalleryImageRepository extends JpaRepository<GalleryImage, Long> {
    List<GalleryImage> findAllByOrderByAddedAtDesc();

    boolean existsByPublicId(String publicId);
}
