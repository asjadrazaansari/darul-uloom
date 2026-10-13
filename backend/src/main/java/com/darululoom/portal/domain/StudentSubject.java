package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A student studies a subject (Hindi, English, Math, Marathi, Science, Computer) with one teacher. A student can have many of these rows. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "student_subject",
    uniqueConstraints = @UniqueConstraint(name = "uq_student_subject", columnNames = {"student_id", "subject"}),
    indexes = @Index(name = "ix_student_subject_teacher", columnList = "teacher_id"))
public class StudentSubject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id")
    private Student student;

    @Column(nullable = false, length = 40)
    private String subject;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id")
    private Teacher teacher;
}
