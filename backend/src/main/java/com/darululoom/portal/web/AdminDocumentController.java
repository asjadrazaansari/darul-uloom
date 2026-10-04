package com.darululoom.portal.web;

import com.darululoom.portal.domain.MadarsaDocument;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.MadarsaDocumentService;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Admin only (SecurityConfig: /api/admin/** needs ROLE_ADMIN): institution documents. A file opens through GET /api/admin/files/{fileId}. */
@RestController
@RequestMapping("/api/admin/madarsa-documents")
@RequiredArgsConstructor
public class AdminDocumentController {

    private final MadarsaDocumentService service;

    @GetMapping
    public List<MadarsaDocument> list() {
        return service.list();
    }

    /** multipart/form-data: <b>title</b>, <b>category</b>, optional <b>notes</b> and <b>file</b>. */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public MadarsaDocument add(
        @RequestParam String title,
        @RequestParam(defaultValue = "Other") String category,
        @RequestParam(required = false) String notes,
        @RequestParam("file") MultipartFile file) {
        return service.add(title, category, notes, file, CurrentUser.actor());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        service.delete(id, CurrentUser.actor());
    }
}
