package com.darululoom.portal.domain;

import jakarta.persistence.Convert;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Used twice inside {@link AdmissionApplication} (father and mother); the column names are
 * set there with @AttributeOverrides. Aadhaar and PAN are stored encrypted (see EncryptedStringConverter).
 */
@Getter
@Setter
@NoArgsConstructor
@Embeddable
public class ParentInfo {

    @Size(max = 120)
    private String fullName;

    @Size(max = 80)
    private String occupation;

    @Size(max = 80)
    private String qualification;

    @DecimalMin(value = "0", message = "Income cannot be negative")
    private BigDecimal annualIncome;

    @Pattern(regexp = "^$|\\d{10}", message = "Parent mobile must be 10 digits")
    private String mobile;

    @Convert(converter = EncryptedStringConverter.class)
    @Pattern(regexp = "^$|\\d{12}", message = "Aadhaar must be 12 digits")
    private String aadhaar;

    @Convert(converter = EncryptedStringConverter.class)
    @Pattern(regexp = "^$|[A-Z]{5}[0-9]{4}[A-Z]", message = "PAN format is ABCDE1234F")
    private String pan;
}
