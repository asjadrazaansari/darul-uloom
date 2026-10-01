package com.darululoom.portal.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@Embeddable
public class AddressInfo {

    @NotBlank(message = "Address is required")
    @Size(max = 300)
    @Column(name = "addr_line", length = 300)
    private String address;

    @Size(max = 120)
    @Column(name = "addr_mohalla", length = 120)
    private String mohalla;

    @Size(max = 120)
    @Column(name = "addr_corporation", length = 120)
    private String corporation;

    @NotBlank(message = "City is required")
    @Size(max = 80)
    @Column(name = "addr_city", length = 80)
    private String city;

    @Size(max = 80)
    @Column(name = "addr_taluqa", length = 80)
    private String taluqa;

    @NotBlank(message = "District is required")
    @Size(max = 80)
    @Column(name = "addr_district", length = 80)
    private String district;

    @NotBlank(message = "State is required")
    @Size(max = 80)
    @Column(name = "addr_state", length = 80)
    private String state;

    @NotBlank(message = "PIN code is required")
    @Pattern(regexp = "\\d{6}", message = "PIN code must be 6 digits")
    @Column(name = "addr_pin", length = 6)
    private String pin;
}
