package com.darululoom.portal.dto;

import com.darululoom.portal.common.Enums.ApplicationStatus;
import com.darululoom.portal.common.Enums.DonationStatus;
import com.darululoom.portal.common.Enums.RequestStatus;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Deliberately small response bodies. Entities are never returned to the public website, and the
 * admin application list never carries Aadhaar / PAN — those appear only in the single-application view.
 */
public final class ViewDtos {

    private ViewDtos() {}

    /** what a visitor gets back right after submitting a donation pledge */
    public record PledgeReceipt(
        String referenceNo, DonationStatus status, String purpose, BigDecimal amount, String mode, LocalDateTime createdAt) {}

    /** what a visitor gets back right after requesting a Sadqa Box */
    public record RequestReceipt(String requestNo, RequestStatus status, int boxes, LocalDateTime createdAt) {}

    /** one row of the admin application list */
    public record ApplicationSummary(
        Long id, String appNo, ApplicationStatus status, LocalDateTime submittedAt, String program,
        String studentName, String studentContact, String fatherName, String fatherMobile, Long photoFileId) {}
}
