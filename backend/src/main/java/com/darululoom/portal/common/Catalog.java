package com.darululoom.portal.common;

import java.util.List;

/** Fixed lists that the website and the portal agree on. */
public final class Catalog {

    private Catalog() {}

    public static final List<String> PROGRAMMES = List.of(
        "Nazra Quran", "Hifz e Quran", "Qirat e Quran", "Alimiyat");

    /** Labels of the admission documents (the student photograph is uploaded separately as "photo"). */
    public static final String STUDENT_AADHAAR = "Student Aadhaar";
    public static final String FATHER_AADHAAR = "Father Aadhaar";
    public static final String MOTHER_AADHAAR = "Mother Aadhaar";
    public static final String PARENT_PAN = "Parent PAN (Father/Mother)";
    public static final String RATION_CARD = "Ration Card";
    public static final String ELECTRICITY_BILL = "Electricity Bill";
    public static final String PARENT_PHOTO = "Parent / Guardian Photograph";
    public static final String SCHOOL_TC = "Previous School TC / Marksheet";
    public static final String MADRASA_CERTS = "Madrasa Certificates";

    public static final List<String> APPLICATION_DOCUMENTS = List.of(
        STUDENT_AADHAAR, FATHER_AADHAAR, MOTHER_AADHAAR, PARENT_PAN,
        PARENT_PHOTO, RATION_CARD, ELECTRICITY_BILL, SCHOOL_TC, MADRASA_CERTS);

    /** Documents that can be uploaded for an enrolled student (the admission documents + the student photograph + Other). */
    public static final List<String> STUDENT_DOCUMENTS = List.of(
        STUDENT_AADHAAR, FATHER_AADHAAR, MOTHER_AADHAAR, PARENT_PAN, "Student Photograph",
        PARENT_PHOTO, RATION_CARD, ELECTRICITY_BILL, SCHOOL_TC, MADRASA_CERTS, "Other");

    public static final List<String> TEACHER_DOCUMENTS = List.of(
        "Aadhaar Card", "PAN Card", "Educational Certificates", "Photograph",
        "Appointment Letter", "Police Verification", "Other");

    public static final List<String> TEACHER_REQUIRED_DOCUMENTS = List.of(
        "Aadhaar Card", "PAN Card", "Educational Certificates", "Photograph");

    /** Subjects taught in the madarsa. A student can study several of them (each with its own teacher) and has attendance for each. */
    public static final List<String> SUBJECTS = List.of("Hindi", "English", "Math", "Marathi", "Science", "Computer",
        "Aalimiyat", "Hifz", "Qira'at", "Nazra");
}
