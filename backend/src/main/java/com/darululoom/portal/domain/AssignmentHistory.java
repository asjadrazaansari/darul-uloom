package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Every assign / reassign of a student to a teacher. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "assignment_history", indexes = @Index(name = "ix_assignment_changed", columnList = "changedAt"))
public class AssignmentHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id")
    private Student student;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_teacher_id")
    private Teacher fromTeacher;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_teacher_id")
    private Teacher toTeacher;

    private LocalDateTime changedAt = LocalDateTime.now();

    @Column(length = 120)
    private String changedBy;

    @Column(length = 300)
    private String reason;

    @JsonProperty("studentId")
    public Long studentId() {
        return student == null ? null : student.getId();
    }

    @JsonProperty("fromTeacherId")
    public Long fromTeacherId() {
        return fromTeacher == null ? null : fromTeacher.getId();
    }

    @JsonProperty("toTeacherId")
    public Long toTeacherId() {
        return toTeacher == null ? null : toTeacher.getId();
    }
}
