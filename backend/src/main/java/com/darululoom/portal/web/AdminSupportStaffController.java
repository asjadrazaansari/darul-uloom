package com.darululoom.portal.web;

import com.darululoom.portal.domain.SupportStaff;
import com.darululoom.portal.domain.SupportStaffDocument;
import com.darululoom.portal.domain.SupportStaffPayment;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.SupportStaffService;
import com.darululoom.portal.service.SupportStaffService.PaymentRequest;
import com.darululoom.portal.service.SupportStaffService.StaffRequest;
import com.darululoom.portal.service.SupportStaffService.StaffView;
import jakarta.validation.Valid;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Admin only (SecurityConfig: /api/admin/** needs ROLE_ADMIN): non-teaching staff records. A file opens through GET /api/admin/files/{fileId}. */
@RestController
@RequestMapping("/api/admin/support-staff")
@RequiredArgsConstructor
public class AdminSupportStaffController {

    private final SupportStaffService service;

    @GetMapping
    public List<StaffView> list() {
        return service.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupportStaff add(@Valid @RequestBody StaffRequest r) {
        return service.create(r, CurrentUser.actor());
    }

    @PutMapping("/{id}")
    public SupportStaff update(@PathVariable Long id, @Valid @RequestBody StaffRequest r) {
        return service.update(id, r, CurrentUser.actor());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id, CurrentUser.actor());
    }

    /** multipart/form-data: <b>label</b> and <b>file</b>. */
    @PostMapping(value = "/{id}/documents", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public SupportStaffDocument addDocument(@PathVariable Long id, @RequestParam String label, @RequestParam("file") MultipartFile file) {
        return service.addDocument(id, label, file, CurrentUser.actor());
    }

    @DeleteMapping("/{id}/documents/{docId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDocument(@PathVariable Long id, @PathVariable Long docId) {
        service.deleteDocument(id, docId, CurrentUser.actor());
    }

    @PostMapping("/{id}/payments")
    @ResponseStatus(HttpStatus.CREATED)
    public SupportStaffPayment addPayment(@PathVariable Long id, @Valid @RequestBody PaymentRequest r) {
        return service.addPayment(id, r, CurrentUser.actor());
    }

    @DeleteMapping("/{id}/payments/{paymentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deletePayment(@PathVariable Long id, @PathVariable Long paymentId) {
        service.deletePayment(id, paymentId, CurrentUser.actor());
    }
}
