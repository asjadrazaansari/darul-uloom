package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "admission_document")
public class AdmissionDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id")
    private AdmissionApplication application;

    /** one of Catalog.APPLICATION_DOCUMENTS */
    @Column(nullable = false, length = 60)
    private String label;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false, cascade = CascadeType.REMOVE)
    @JoinColumn(name = "file_id")
    private StoredFile file;

    private String fileName;
    private String contentType;
    private long sizeBytes;

    @JsonProperty("fileId")
    public Long fileId() {
        return file == null ? null : file.getId();
    }
}
