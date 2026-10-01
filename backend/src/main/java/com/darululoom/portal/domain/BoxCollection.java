package com.darululoom.portal.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Money found when a Sadqa Box was opened. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "box_collection", indexes = @Index(name = "ix_box_collection_date", columnList = "collected_on"))
public class BoxCollection {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "box_id")
    private SadqaBox box;

    @Column(name = "collected_on", nullable = false)
    private LocalDate date;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(length = 120)
    private String collectedBy;

    @Column(length = 300)
    private String notes;

    @JsonProperty("boxId")
    public Long boxId() {
        return box == null ? null : box.getId();
    }
}
