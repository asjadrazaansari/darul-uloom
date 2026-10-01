package com.darululoom.portal.domain;

import com.darululoom.portal.common.Enums.LeaveStatus;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** A teacher's own leave: requested by the teacher, approved / declined by the admin. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "teacher_leave", indexes = @Index(name = "ix_teacher_leave_status", columnList = "status"))
public class TeacherLeave {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "teacher_id")
    private Teacher teacher;

    @Column(nullable = false, length = 40)
    private String type;

    @Column(nullable = false)
    private LocalDate fromDate;

    @Column(nullable = false)
    private LocalDate toDate;

    @Column(nullable = false, length = 300)
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private LeaveStatus status = LeaveStatus.PENDING;

    /** paid leave counts against the yearly quota; unpaid leave is deducted from salary */
    private boolean paid = true;

    private LocalDateTime requestedAt = LocalDateTime.now();
    private LocalDateTime decidedAt;

    @Column(length = 500)
    private String remarks;

    /** true when the admin recorded the leave directly */
    private boolean recordedByAdmin;

    @JsonProperty("teacherId")
    public Long teacherId() {
        return teacher == null ? null : teacher.getId();
    }
}
