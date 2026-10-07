package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A document uploaded for an enrolled student (usually while editing the student). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "student_document")
public class StudentDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id")
    private Student student;

    /** one of Catalog.STUDENT_DOCUMENTS */
    @Column(nullable = false, length = 60)
    private String label;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false, cascade = CascadeType.REMOVE)
    @JoinColumn(name = "file_id")
    private StoredFile file;

    private String fileName;
    private String contentType;
    private long sizeBytes;
    private LocalDateTime addedAt = LocalDateTime.now();

    @JsonProperty("studentId")
    public Long studentId() {
        return student == null ? null : student.getId();
    }

    @JsonProperty("fileId")
    public Long fileId() {
        return file == null ? null : file.getId();
    }
}
