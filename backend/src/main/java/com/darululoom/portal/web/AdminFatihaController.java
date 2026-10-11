package com.darululoom.portal.web;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.domain.FatihaVisit;
import com.darululoom.portal.repo.FatihaVisitRepository;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.LogService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Admin: the Fatiha / Dawat visit register (who took the students, when, for what, how many). */
@RestController
@RequestMapping("/api/admin/fatiha")
@RequiredArgsConstructor
public class AdminFatihaController {

    private final FatihaVisitRepository repo;
    private final LogService log;

    public record FatihaRequest(
        @NotNull LocalDate visitDate,
        @Size(max = 20) String visitTime,
        @NotBlank @Size(max = 40) String purpose,
        @Size(max = 300) String details,
        @NotBlank @Size(max = 120) String onBehalfOf,
        @NotBlank @Size(max = 120) String visitorName,
        @Pattern(regexp = "^$|\\d{10}", message = "Mobile must be 10 digits") String mobile,
        @Size(max = 300) String address,
        @Min(1) @Max(10000) int studentsCount,
        @Size(max = 1000) String studentNames,
        @Size(max = 120) String accompaniedBy,
        @DecimalMin(value = "0", message = "Hadiya cannot be negative") BigDecimal hadiya,
        @Size(max = 500) String notes) {}

    @GetMapping
    @Transactional(readOnly = true)
    public List<FatihaVisit> list() {
        return repo.findAllByOrderByVisitDateDescIdDesc();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public FatihaVisit add(@Valid @RequestBody FatihaRequest r) {
        FatihaVisit e = new FatihaVisit();
        apply(e, r);
        e.setCreatedBy(CurrentUser.actor());
        e = repo.save(e);
        log.log(CurrentUser.actor(), "Added a Fatiha visit (" + e.getPurpose() + ") of " + e.getStudentsCount() + " students for " + e.getOnBehalfOf());
        return e;
    }

    @PutMapping("/{id}")
    @Transactional
    public FatihaVisit update(@PathVariable Long id, @Valid @RequestBody FatihaRequest r) {
        FatihaVisit e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Fatiha entry not found"));
        apply(e, r);
        e = repo.save(e);
        log.log(CurrentUser.actor(), "Edited a Fatiha visit for " + e.getOnBehalfOf() + " (" + e.getVisitDate() + ")");
        return e;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        FatihaVisit e = repo.findById(id).orElseThrow(() -> ApiException.notFound("Fatiha entry not found"));
        repo.delete(e);
        log.log(CurrentUser.actor(), "Deleted a Fatiha visit for " + e.getOnBehalfOf() + " (" + e.getVisitDate() + ")");
    }

    private static String clean(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static void apply(FatihaVisit e, FatihaRequest r) {
        e.setVisitDate(r.visitDate());
        e.setVisitTime(clean(r.visitTime()));
        e.setPurpose(r.purpose().trim());
        e.setDetails(clean(r.details()));
        e.setOnBehalfOf(r.onBehalfOf().trim());
        e.setVisitorName(r.visitorName().trim());
        e.setMobile(clean(r.mobile()));
        e.setAddress(clean(r.address()));
        e.setStudentsCount(r.studentsCount());
        e.setStudentNames(clean(r.studentNames()));
        e.setAccompaniedBy(clean(r.accompaniedBy()));
        e.setHadiya(r.hadiya());
        e.setNotes(clean(r.notes()));
    }
}
