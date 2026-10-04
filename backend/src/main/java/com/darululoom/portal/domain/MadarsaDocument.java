package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** An institution-level document (registration certificate, PAN, tax receipt, bills …). Admin only. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "madarsa_document")
public class MadarsaDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 150)
    private String title;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(length = 300)
    private String notes;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false, cascade = CascadeType.REMOVE)
    @JoinColumn(name = "file_id")
    private StoredFile file;

    private String fileName;
    private String contentType;
    private long sizeBytes;
    private LocalDateTime addedAt = LocalDateTime.now();

    @JsonProperty("fileId")
    public Long fileId() {
        return file == null ? null : file.getId();
    }
}
