package com.darululoom.portal.domain;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Gap-free counters for application / donation / request numbers (read with a row lock). */
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "sequence_counter")
public class SequenceCounter {

    @Id
    @Column(length = 30)
    private String name;

    @Column(nullable = false)
    private long counterValue;
}
