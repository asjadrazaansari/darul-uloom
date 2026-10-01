package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "teacher_document")
public class TeacherDocument {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id")
    private Teacher teacher;

    /** one of Catalog.TEACHER_DOCUMENTS */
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

    @JsonProperty("teacherId")
    public Long teacherId() {
        return teacher == null ? null : teacher.getId();
    }

    @JsonProperty("fileId")
    public Long fileId() {
        return file == null ? null : file.getId();
    }
}
