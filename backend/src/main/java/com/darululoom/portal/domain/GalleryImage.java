package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A picture shown on the public website Gallery. The image itself lives on Cloudinary (public delivery URL). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "gallery_image")
public class GalleryImage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, length = 60)
    private String category;

    /** https delivery URL on Cloudinary */
    @Column(nullable = false, length = 500)
    private String url;

    @JsonIgnore
    @Column(nullable = false, length = 255)
    private String publicId;

    private LocalDateTime addedAt = LocalDateTime.now();

    @PostRemove
    void removeFromCloud() {
        com.darululoom.portal.service.CloudinaryService.destroyQuietly(publicId, "image", "upload");
    }
}
