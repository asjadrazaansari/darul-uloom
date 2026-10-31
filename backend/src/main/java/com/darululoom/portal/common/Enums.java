package com.darululoom.portal.common;

/** All status / type enums in one place. Stored in MySQL as their names (EnumType.STRING). */
public final class Enums {

    private Enums() {}

    public enum Role { ADMIN, TEACHER }

    public enum ApplicationStatus { UNDER_REVIEW, APPROVED, DECLINED }

    public enum StudentStatus { ACTIVE, RELEASED }

    public enum TeacherStatus { ACTIVE, INACTIVE }

    /** P = present, A = absent, L = on leave */
    public enum AttendanceStatus { P, A, L }

    public enum LeaveStatus { PENDING, APPROVED, DECLINED }

    public enum Meal { BREAKFAST, LUNCH, DINNER }

    public enum MessStatus { PLANNED, COOKED }

    public enum BillStatus { PENDING, PAID }

    public enum Priority { LOW, MEDIUM, HIGH }

    public enum MaintStatus { OPEN, IN_PROGRESS, DONE }

    /** REQUEST_RECEIVED -> APPROVED -> DELIVERED (the boxes join the register only when DELIVERED), or DECLINED */
    public enum RequestStatus { REQUEST_RECEIVED, APPROVED, DELIVERED, DECLINED }

    public enum BoxStatus { ACTIVE, RETURNED, LOST }

    public enum DonationStatus { AWAITING_PAYMENT, RECEIVED, CANCELLED }

    /**
     * What an activity-log line is about. LOGIN / LOGOUT / LOGIN_FAILED = sign-in tracking, CHANGE = somebody added,
     * edited or deleted something, ACCESS = the admin gave, changed or took back someone's access, SYSTEM = sent
     * automatically (website forms, WhatsApp).
     */
    public enum LogKind { LOGIN, LOGIN_FAILED, LOGOUT, CHANGE, ACCESS, SYSTEM }
}
