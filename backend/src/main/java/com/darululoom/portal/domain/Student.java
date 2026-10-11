package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.StudentStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** An enrolled student (created when an application is approved, or added by hand). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "student", indexes = {
    @Index(name = "ix_student_status", columnList = "status"),
    @Index(name = "ix_student_name", columnList = "name")
})
public class Student {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** e.g. STU-2026-003 */
    @Column(nullable = false, unique = true, length = 30)
    private String code;

    /** the application this student came from (if any) */
    @Column(length = 30)
    private String applicationNo;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(length = 120)
    private String fatherName;

    @Column(length = 10)
    private String mobile;

    private LocalDate dob;

    @Column(length = 500)
    private String address;

    @Column(length = 60)
    private String program;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "teacher_id")
    private Teacher teacher;

    private boolean hostel;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "room_id")
    private Room room;

    private LocalDate joinedAt;

    /** expected course completion */
    private LocalDate courseEnd;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StudentStatus status = StudentStatus.ACTIVE;

    private LocalDate releasedAt;

    @Column(length = 80)
    private String releaseReason;

    @Column(length = 500)
    private String releaseRemarks;

    @Column(length = 1000)
    private String notes;

    /**
     * Extra admission details (address parts, parents, education …) as one JSON object, stored encrypted.
     * Never sent with the student list (teachers get that too) — admins read it from /students/{id}/profile.
     */
    @JsonIgnore
    @Convert(converter = EncryptedStringConverter.class)
    @Column(columnDefinition = "TEXT")
    private String profile;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "photo_file_id")
    private StoredFile photo;

    @JsonProperty("teacherId")
    public Long teacherId() {
        return teacher == null ? null : teacher.getId();
    }

    @JsonProperty("roomId")
    public Long roomId() {
        return room == null ? null : room.getId();
    }

    @JsonProperty("photoFileId")
    public Long photoFileId() {
        return photo == null ? null : photo.getId();
    }
}
