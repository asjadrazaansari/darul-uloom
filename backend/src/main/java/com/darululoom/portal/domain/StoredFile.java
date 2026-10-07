package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** An uploaded photo / PDF. The bytes live on Cloudinary when it is configured (cloudPublicId set), otherwise in MySQL (LONGBLOB). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "stored_file")
public class StoredFile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String fileName;

    @Column(length = 100)
    private String contentType;

    private long sizeBytes;

    @JsonIgnore
    @Lob
    @Column(columnDefinition = "LONGBLOB")
    private byte[] content;

    /** set when the file is stored on Cloudinary (then `content` stays empty) */
    @JsonIgnore
    @Column(length = 255)
    private String cloudPublicId;

    @JsonIgnore
    @Column(length = 20)
    private String cloudResourceType;

    private LocalDateTime createdAt = LocalDateTime.now();

    /** deleting the record also removes the file from Cloudinary (best effort) */
    @PostRemove
    void removeFromCloud() {
        com.darululoom.portal.service.CloudinaryService.destroyQuietly(cloudPublicId, cloudResourceType);
    }
}
