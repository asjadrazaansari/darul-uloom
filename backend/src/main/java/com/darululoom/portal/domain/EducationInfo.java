package com.darululoom.portal.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Convert;
import jakarta.persistence.Embeddable;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@Embeddable
public class EducationInfo {

    @Size(max = 150)
    @Column(name = "edu_prev_madrasa", length = 150)
    private String prevMadrasa;

    @Size(max = 4)
    @Column(name = "edu_year_last", length = 4)
    private String yearLast;

    @Size(max = 150)
    @Column(name = "edu_course", length = 150)
    private String course;

    /** e.g. ["Hifz", "Alimiyat"] */
    @Convert(converter = StringListConverter.class)
    @Column(name = "edu_certificates", length = 120)
    private List<String> certificates = new ArrayList<>();

    @Pattern(regexp = "Yes|No", message = "Modern school must be Yes or No")
    @Column(name = "edu_modern", length = 3)
    private String modern;

    @Size(max = 150)
    @Column(name = "edu_school_name", length = 150)
    private String schoolName;

    @Size(max = 40)
    @Column(name = "edu_medium", length = 40)
    private String medium;

    @Size(max = 20)
    @Column(name = "edu_standard", length = 20)
    private String standard;

    /** "Submitted" / "Not Submitted" */
    @Size(max = 20)
    @Column(name = "edu_tc", length = 20)
    private String tc;
}
