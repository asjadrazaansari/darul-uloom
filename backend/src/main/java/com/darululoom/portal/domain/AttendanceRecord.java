package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.AttendanceStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One row per student per day. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "attendance_record",
    uniqueConstraints = @UniqueConstraint(name = "uq_attendance_day_student", columnNames = {"attendance_date", "student_id"}),
    indexes = @Index(name = "ix_attendance_date", columnList = "attendance_date"))
public class AttendanceRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate date;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id")
    private Student student;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 1)
    private AttendanceStatus status;

    /** name of the teacher / "Admin" who saved it */
    @Column(length = 120)
    private String markedBy;

    private LocalDateTime markedAt = LocalDateTime.now();

    @JsonProperty("studentId")
    public Long studentId() {
        return student == null ? null : student.getId();
    }
}
