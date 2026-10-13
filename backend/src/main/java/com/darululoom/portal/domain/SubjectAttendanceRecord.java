package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.AttendanceStatus;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** One row per student per subject per day. The class teacher's daily attendance stays in {@link AttendanceRecord}. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "subject_attendance_record",
    uniqueConstraints = @UniqueConstraint(name = "uq_subject_att", columnNames = {"attendance_date", "student_id", "subject"}),
    indexes = @Index(name = "ix_subject_att_date", columnList = "attendance_date"))
public class SubjectAttendanceRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "attendance_date", nullable = false)
    private LocalDate date;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id")
    private Student student;

    @Column(nullable = false, length = 40)
    private String subject;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 1)
    private AttendanceStatus status;

    /** name of the teacher / "Admin" who saved it */
    @Column(length = 120)
    private String markedBy;

    private LocalDateTime markedAt = LocalDateTime.now();
}
