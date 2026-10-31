package com.darululoom.portal.dto;

import com.darululoom.portal.common.Enums.*;
import com.darululoom.portal.domain.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/** Request / response bodies of the REST API. */
public final class Dtos {

    private Dtos() {}

    /* ---------------- auth ---------------- */
    /** 8–72 printable English characters with at least one letter and one number (72 = BCrypt's limit) */
    public static final String PASSWORD_RX = "(?=.*[A-Za-z])(?=.*\\d)[\\x20-\\x7E]{8,72}";
    public static final String PASSWORD_MSG = "Password must be 8–72 characters (English) with at least one letter and one number";

    public record LoginRequest(@NotBlank @Size(max = 60) String username, @NotBlank @Size(max = 72) String password) {}

    /** mustChangePassword = true → only /api/auth/change-credentials works until the password is changed */
    public record LoginResponse(String token, String role, String name, Long teacherId, boolean mustChangePassword) {}

    public record ChangeCredentials(
        @NotBlank @Size(max = 72) String currentPassword,
        @Size(min = 3, max = 60) @Pattern(regexp = "[a-zA-Z0-9._-]+", message = "Username may contain letters, numbers . _ -") String newUsername,
        @Pattern(regexp = "(?:" + PASSWORD_RX + ")?", message = PASSWORD_MSG) String newPassword) {}

    /* ---------------- public website forms ---------------- */
    public record ApplicationForm(
        @NotNull @Valid StudentInfo student,
        @NotNull @Valid AddressInfo address,
        @NotNull @Valid ParentInfo father,
        @NotNull @Valid ParentInfo mother,
        @NotNull @Valid EducationInfo education,
        @NotBlank String program,
        boolean studentAccepted,
        boolean parentAccepted) {}

    public record PublicApplicationStatus(
        String appNo, ApplicationStatus status, String studentName, String program, LocalDateTime submittedAt, String remarks) {}

    public record DonationForm(
        @NotBlank @Size(max = 80) String purpose,
        @Size(max = 80) String purposeUrdu,
        @NotNull @DecimalMin(value = "10", message = "Minimum amount is ₹ 10") @DecimalMax("10000000") BigDecimal amount,
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Pattern(regexp = "\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @Email @Size(max = 150) String email,
        @NotBlank @Size(max = 80) String city,
        @NotBlank @Pattern(regexp = "UPI|Bank Transfer|Cash at Office|Cheque / DD", message = "Unknown payment mode") String mode,
        boolean anonymous,
        @Size(max = 150) String esaal,
        @Size(max = 500) String note) {}

    /** An offline donation entered by the office (cash / cheque / bank / UPI received in person) — recorded as already RECEIVED. */
    public record OfflineDonationForm(
        @NotBlank @Size(max = 80) String purpose,
        @Size(max = 80) String purposeUrdu,
        @NotNull @DecimalMin(value = "1", message = "Minimum amount is ₹ 1") @DecimalMax("10000000") BigDecimal amount,
        @NotNull LocalDate date,
        @NotBlank @Size(max = 30) String mode,
        @NotBlank @Size(max = 120) String name,
        @Pattern(regexp = "|\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @Email @Size(max = 150) String email,
        @Size(max = 80) String city,
        boolean anonymous,
        @Size(max = 150) String esaal,
        @Size(max = 80) String ref,
        @Size(max = 500) String note) {}

    public record SadqaForm(
        @NotBlank @Size(max = 120) String name,
        @NotBlank @Pattern(regexp = "\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @Email @Size(max = 150) String email,
        @NotBlank @Size(max = 30) String locationType,
        @Size(max = 150) String placeName,
        @NotBlank @Size(max = 300) String address,
        @Size(max = 120) String area,
        @NotBlank @Size(max = 80) String city,
        @NotBlank @Pattern(regexp = "\\d{6}", message = "PIN must be 6 digits") String pin,
        @Min(1) @Max(5) int boxes,
        @Size(max = 40) String frequency,
        @Size(max = 30) String contactTime,
        @Size(max = 500) String note,
        @AssertTrue(message = "Please accept the declaration") boolean agreed) {}

    public record PublicRequestStatus(
        String requestNo, RequestStatus status, String name, int boxes, String city, LocalDateTime createdAt, String remarks) {}

    /* ---------------- admin: admissions ---------------- */
    public record AppDecision(@NotNull ApplicationStatus status, @Size(max = 1000) String remarks) {}

    public record ApplicationDetail(AdmissionApplication application, List<AdmissionDocument> documents) {}

    public record RequestDecision(@NotNull RequestStatus status, @Size(max = 1000) String remarks) {}

    /* ---------------- admin: students / rooms / teachers ---------------- */
    public record StudentRequest(
        @NotBlank @Size(max = 120) String name,
        @Size(max = 120) String fatherName,
        @Pattern(regexp = "^$|\\d{10}", message = "Mobile must be 10 digits") String mobile,
        LocalDate dob,
        @Size(max = 500) String address,
        @Size(max = 60) String program,
        Long teacherId,
        boolean hostel,
        Long roomId,
        LocalDate joinedAt,
        LocalDate courseEnd,
        @Size(max = 1000) String notes,
        /** JSON object of extra details; null = leave as it is */
        @Size(max = 6000) String profile) {}

    public record ReleaseRequest(@NotBlank @Size(max = 80) String reason, @NotNull LocalDate date, @Size(max = 500) String remarks) {}

    public record RoomRequest(@NotBlank @Size(max = 60) String name, @Size(max = 60) String block, @Min(1) int capacity, @Size(max = 200) String notes) {}

    /** Plain copy of a room. The JSON shape is the same as the old entity, but no Hibernate proxy can ever leak into it. */
    public record RoomData(Long id, String name, String block, int capacity, String notes) {}

    public record RoomView(RoomData room, long occupied) {
        public static RoomView of(Room r, long occupied) {
            return new RoomView(new RoomData(r.getId(), r.getName(), r.getBlock(), r.getCapacity(), r.getNotes()), occupied);
        }
    }

    public record TeacherRequest(
        @NotBlank @Size(max = 120) String name,
        @Pattern(regexp = "^$|\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @Email @Size(max = 150) String email,
        @Size(max = 150) String qualification,
        @Size(max = 150) String subject,
        LocalDate joinedAt,
        @Size(max = 300) String address,
        @DecimalMin("0") BigDecimal salary,
        LocalDate dob,
        @Size(max = 60) String designation,
        @Pattern(regexp = "^$|\\d{12}", message = "Aadhaar must be 12 digits") String aadhaar,
        @Pattern(regexp = "^$|[A-Z]{5}[0-9]{4}[A-Z]", message = "PAN must look like ABCDE1234F") String pan,
        @Size(max = 100) String bankName,
        @Size(max = 120) String accountHolder,
        @Pattern(regexp = "^$|\\d{9,18}", message = "Account number must be 9 to 18 digits") String accountNumber,
        @Pattern(regexp = "^$|[A-Za-z]{4}0[A-Za-z0-9]{6}", message = "IFSC must look like SBIN0001234") String ifsc,
        @NotBlank @Pattern(regexp = "[a-zA-Z0-9._-]{3,60}", message = "Username: 3+ letters / numbers (a-z 0-9 . _ -)") String username,
        @Pattern(regexp = "(?:" + PASSWORD_RX + ")?", message = PASSWORD_MSG) String password,
        boolean active) {}

    public record TeacherSummary(Teacher teacher, long studentCount, List<String> missingDocuments, boolean onLeaveToday, boolean leavePending) {}

    public record AssignRequest(@NotEmpty List<Long> studentIds, Long teacherId, @Size(max = 300) String reason) {}

    public record TransferRequest(@NotNull Long fromTeacherId, @NotNull Long toTeacherId, @Size(max = 300) String reason) {}

    /* ---------------- attendance & leave ---------------- */
    public record Mark(@NotNull Long studentId, @NotNull AttendanceStatus status) {}

    /**
     * One day of attendance in compact form: {@code ids} are the students, {@code s} holds one status character per student
     * (P / A / L), {@code m} one character per student saying who saved it ('0' + position in {@code people}).
     */
    public record AttendanceDay(LocalDate date, List<Long> ids, String s, String m, List<String> people) {}

    public record AttendanceRequest(@NotNull LocalDate date, @NotEmpty List<@Valid Mark> marks) {}

    /* ---------------- subject-wise teaching & attendance ---------------- */
    /** Which teacher teaches this subject to this student. */
    public record SubjectEnrollment(Long studentId, String subject, Long teacherId) {}

    /** teacherId = null removes the subject from these students. */
    public record SubjectAssignRequest(@NotEmpty List<Long> studentIds, @NotBlank @Size(max = 40) String subject, Long teacherId) {}

    public record SubjectAttendanceRequest(@NotNull LocalDate date, @NotBlank @Size(max = 40) String subject, @NotEmpty List<@Valid Mark> marks) {}

    /** Same compact shape as {@link AttendanceDay}, for one subject. */
    public record SubjectAttendanceDay(String subject, LocalDate date, List<Long> ids, String s, String m, List<String> people) {}

    public record StudentLeaveRequest(@NotNull Long studentId, @NotNull LocalDate from, @NotNull LocalDate to, @NotBlank @Size(max = 300) String reason) {}

    public record TeacherLeaveRequest(Long teacherId, @NotBlank @Size(max = 40) String type, @NotNull LocalDate from, @NotNull LocalDate to, @NotBlank @Size(max = 300) String reason, Boolean paid) {}

    public record LeaveDecision(@NotNull LeaveStatus status, Boolean paid, @Size(max = 500) String remarks) {}

    public record LeaveBalance(Long teacherId, int year, int quota, long paidUsed, long remaining, long unpaidDays, long pending) {}

    /* ---------------- payroll ---------------- */
    public record SalaryRequest(
        @NotNull Long teacherId,
        @NotBlank @Pattern(regexp = "\\d{4}-(0[1-9]|1[0-2])", message = "Month format is yyyy-MM") String month,
        @NotNull @DecimalMin("0") BigDecimal base,
        @DecimalMin("0") BigDecimal leaveDeduction,
        @DecimalMin("0") BigDecimal bonus,
        @DecimalMin("0") BigDecimal otherDeduction,
        @NotNull LocalDate paidOn,
        @NotBlank @Size(max = 30) String mode,
        @Size(max = 80) String ref,
        @Size(max = 300) String notes) {}

    public record SalaryRow(
        Long teacherId, String teacherName, String subject, TeacherStatus teacherStatus,
        BigDecimal base, long unpaidDays, BigDecimal deduction, BigDecimal net, SalaryRecord paid) {}

    /* ---------------- campus & finance ---------------- */
    public record MessRequest(
        @NotNull LocalDate date, @NotNull Meal meal, @NotBlank @Size(max = 200) String dish,
        @Min(0) int persons, @DecimalMin("0") BigDecimal estCost, @DecimalMin("0") BigDecimal actualCost,
        MessStatus status, @Size(max = 300) String notes) {}

    public record MessDay(LocalDate date, List<MessEntry> entries, int hostelStudents, BigDecimal estimated, BigDecimal actual, BigDecimal perStudent, boolean overBudget) {}

    public record BillRequest(
        @NotBlank @Size(max = 60) String kind, @Size(max = 40) String period,
        @NotNull @DecimalMin("0.01") BigDecimal amount, @NotNull LocalDate dueDate, @Size(max = 300) String notes) {}

    public record BillPay(@NotNull LocalDate paidOn, @NotBlank @Size(max = 30) String mode, @Size(max = 80) String ref) {}

    public record MaintRequest(
        @NotBlank @Size(max = 200) String title, @Size(max = 60) String area, Priority priority, MaintStatus status,
        LocalDate reportedOn, LocalDate doneOn, @DecimalMin("0") BigDecimal cost, @Size(max = 120) String vendor, @Size(max = 300) String notes) {}

    public record ExpenseRequest(
        @NotNull LocalDate date, @NotBlank @Size(max = 60) String category,
        @NotNull @DecimalMin("0.01") BigDecimal amount, @Size(max = 300) String description, @Size(max = 120) String paidTo) {}

    /* ---------------- sadqa boxes & donations ---------------- */
    public record BoxRequest(
        @NotBlank @Size(max = 120) String holderName, @Pattern(regexp = "^$|\\d{10}") String mobile,
        @Size(max = 150) String place, @Size(max = 400) String address, LocalDate issuedOn,
        @Size(max = 40) String frequency, BoxStatus status, @Size(max = 300) String notes, @Size(max = 30) String serial,
        @Size(max = 150) String area,
        @Size(max = 120) String inspectedBy, @Size(max = 150) String boxPlace, LocalDate lastInspected,
        @Size(max = 40) String condition) {}

    public record CollectionRequest(
        @NotNull Long boxId, @NotNull LocalDate date, @NotNull @DecimalMin("0.01") BigDecimal amount,
        @Size(max = 120) String collectedBy, @Size(max = 300) String notes) {}

    public record ReceiveRequest(@NotNull LocalDate date, @NotNull @DecimalMin("0.01") BigDecimal amount, @NotBlank @Size(max = 30) String mode, @Size(max = 80) String ref) {}

    /* ---------------- reports ---------------- */
    public record Tx(
        String id, LocalDate date, String kind, String source, String category, String name,
        String ref, String mode, BigDecimal amount, String note) {}

    public record LedgerResponse(List<Tx> entries, BigDecimal totalIn, BigDecimal totalOut) {}

    public record MonthSummary(String month, BigDecimal in, BigDecimal out) {}

    public record Alert(String level, String text, String page) {}

    public record SearchHit(String type, String title, String sub, String ref, LocalDate date, String status, BigDecimal amount) {}

    public record SettingsRequest(@Min(1) int alertDays, @NotNull @DecimalMin("0") BigDecimal messBudget, @Min(0) int leaveQuota) {}
}
