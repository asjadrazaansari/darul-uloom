package com.darululoom.portal.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Single-row table (id = 1) holding portal settings. */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "portal_setting")
public class PortalSetting {

    @Id
    private Long id = 1L;

    /** warn this many days before a student's course end */
    private int alertDays = 30;

    /** mess budget per student per day */
    @Column(precision = 10, scale = 2)
    private BigDecimal messBudget = BigDecimal.valueOf(80);

    /** paid leave days per teacher per calendar year */
    private int leaveQuota = 12;

    public static PortalSetting defaults() {
        return new PortalSetting();
    }
}
