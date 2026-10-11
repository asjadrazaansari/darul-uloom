package com.darululoom.portal.web;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.DawatEntry;
import com.darululoom.portal.repo.DawatRepository;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.LogService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Admin: the Dawat register (from when, how many students, why). */
@RestController
@RequestMapping("/api/admin/dawat")
@RequiredArgsConstructor
public class AdminDawatController {

    private final DawatRepository repo;
    private final LogService log;

    public record DawatRequest(
        @NotNull LocalDate fromDate,
        @Min(1) @Max(100000) int students,
        @NotBlank @Size(max = 300) String reason,
        @Size(max = 300) String notes) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<DawatEntry> list() {
        return repo.findAllByOrderByFromDateDescIdDesc();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public DawatEntry add(@Valid @RequestBody DawatRequest r) {
        DawatEntry e = new DawatEntry();
        e.setFromDate(r.fromDate());
        e.setStudents(r.students());
        e.setReason(r.reason().trim());
        e.setNotes(r.notes() == null || r.notes().isBlank() ? null : r.notes().trim());
        e.setCreatedBy(CurrentUser.actor());
        e = repo.save(e);
        log.log(CurrentUser.actor(), "Added a Dawat entry for " + e.getStudents() + " students from " + e.getFromDate());
        return e;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        DawatEntry e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Dawat entry not found"));
        repo.delete(e);
        log.log(CurrentUser.actor(), "Deleted a Dawat entry (" + e.getReason() + ")");
    }
}
