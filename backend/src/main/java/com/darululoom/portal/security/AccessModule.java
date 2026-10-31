package com.darululoom.portal.security;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.web.access.intercept.RequestAuthorizationContext;

/**
 * Every part of the admin portal that the admin can hand to someone else for a while.
 * <p>
 * {@link #key()} is the same id the web portal uses for the page, so the screen and the server always agree.
 * Settings, activity log, access control and anything not listed here stay admin-only — they can never be granted.
 */
public enum AccessModule {
    DASHBOARD("dashboard", "Dashboard", "/api/admin/dashboard", "/api/admin/alerts"),
    SEARCH("search", "Find anything", "/api/admin/search/**"),
    REPORTS("reports", "Collection & Expenses", "/api/admin/reports/**"),
    APPLICATIONS("applications", "Applications", "/api/admin/applications/**"),
    STUDENTS("students", "Students", "/api/admin/students/**"),
    HOSTEL("hostel", "Hostel Rooms", "/api/admin/rooms/**"),
    MESS("mess", "Mess / Kitchen", "/api/admin/mess/**"),
    TEACHERS("teachers", "Staff / Teachers", "/api/admin/teachers/**"),
    ASSIGN("assign", "Student Assignment", "/api/admin/assignments/**"),
    ATTENDANCE("attendance", "Attendance", "/api/admin/attendance/**"),
    LEAVES("leaves", "Teacher Leave", "/api/admin/teacher-leaves/**"),
    STUDENT_LEAVES("studentLeaves", "Student Leave", "/api/admin/student-leaves/**"),
    DONATIONS("donations", "Donations", "/api/admin/donations/**"),
    CONTACTS("contacts", "Contacts", "/api/admin/contacts/**"),
    BOXES("boxes", "Sadqa Boxes", "/api/admin/boxes/**", "/api/admin/box-collections/**", "/api/admin/sadqa-requests/**"),
    PAYROLL("payroll", "Teacher Salary", "/api/admin/payroll/**"),
    FINANCE("finance", "Bills & Maintenance", "/api/admin/bills/**", "/api/admin/maintenance/**", "/api/admin/expenses/**"),
    DAWAT_RECORD("dawatRecord", "Dawat Record", "/api/admin/dawat-record/**", "/api/admin/dawat/**"),
    SUPPORT_STAFF("supportStaff", "Non-teaching Staff", "/api/admin/support-staff/**"),
    DOCUMENTS("docs", "Madarsa Documents", "/api/admin/madarsa-documents/**"),
    GALLERY("gallery", "Gallery Manager", "/api/admin/gallery/**");

    private final String key;
    private final String label;
    private final List<String> patterns;

    AccessModule(String key, String label, String... patterns) {
        this.key = key;
        this.label = label;
        this.patterns = List.of(patterns);
    }

    public String key() {
        return key;
    }

    public String label() {
        return label;
    }

    /** URL patterns (under /api/admin) that belong to this part of the portal. */
    public List<String> patterns() {
        return patterns;
    }

    /** authority that allows reading AND changing this module */
    public String fullAuthority() {
        return "ACCESS_" + name();
    }

    /** authority that allows only reading (GET) this module */
    public String viewAuthority() {
        return "VIEW_" + name();
    }

    public static Optional<AccessModule> ofKey(String key) {
        if (key == null) return Optional.empty();
        String k = key.trim();
        return Arrays.stream(values()).filter(m -> m.key.equalsIgnoreCase(k) || m.name().equalsIgnoreCase(k)).findFirst();
    }

    /** the module that owns a page key stored in the database (e.g. "students"); empty if it no longer exists */
    public static Optional<AccessModule> fromStored(String stored) {
        return ofKey(stored);
    }

    /** true when the signed-in person is the admin or holds at least one access grant */
    public static AuthorizationManager<RequestAuthorizationContext> adminOrAnyGrant() {
        return (auth, ctx) -> new AuthorizationDecision(auth.get().getAuthorities().stream().anyMatch(g -> {
            String a = g.getAuthority();
            return a.equals("ROLE_ADMIN") || a.startsWith("ACCESS_") || a.startsWith("VIEW_");
        }));
    }
}
