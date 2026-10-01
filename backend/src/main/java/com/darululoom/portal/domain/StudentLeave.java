package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A leave given to a student (by a teacher or by the admin). */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "student_leave", indexes = @Index(name = "ix_student_leave_from", columnList = "fromDate"))
public class StudentLeave {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id")
    private Student student;

    @Column(nullable = false)
    private LocalDate fromDate;

    @Column(nullable = false)
    private LocalDate toDate;

    @Column(nullable = false, length = 300)
    private String reason;

    /** display name of whoever gave the leave */
    @Column(length = 120)
    private String givenBy;

    /** set when a teacher gave it (null = admin) */
    private Long givenByTeacherId;

    private LocalDateTime createdAt = LocalDateTime.now();

    @JsonProperty("studentId")
    public Long studentId() {
        return student == null ? null : student.getId();
    }
}
