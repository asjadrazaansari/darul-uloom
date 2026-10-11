package com.darululoom.portal.web;

import com.darululoom.portal.domain.ActivityLog;
import com.darululoom.portal.domain.PortalSetting;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.dto.Dtos.Alert;
import com.darululoom.portal.dto.Dtos.LedgerResponse;
import com.darululoom.portal.dto.Dtos.MonthSummary;
import com.darululoom.portal.dto.Dtos.SearchHit;
import com.darululoom.portal.dto.Dtos.SettingsRequest;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.DashboardService;
import com.darululoom.portal.service.FileService;
import com.darululoom.portal.service.LedgerService;
import com.darululoom.portal.service.LogService;
import com.darululoom.portal.service.SearchService;
import com.darululoom.portal.service.SettingsService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.Year;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Admin: dashboard, alerts, collection &amp; expense reports, global search, activity log, settings, file download. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminReportController {

    private final DashboardService dashboard;
    private final LedgerService ledger;
    private final SearchService search;
    private final LogService logs;
    private final SettingsService settings;
    private final FileService files;

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard() {
        return dashboard.stats();
    }

    @GetMapping("/alerts")
    public List<Alert> alerts() {
        return dashboard.alerts();
    }

    /**
     * Combined ledger with totals. kind = in (collection) | out (expenses); source = Donation, Sadqa Box,
     * Teacher Salary, Staff Salary, Bill, Maintenance, Mess / Kitchen, Other Expense.
     */
    @GetMapping("/reports/ledger")
    public LedgerResponse ledger(
        @RequestParam(required = false) LocalDate from,
        @RequestParam(required = false) LocalDate to,
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String kind,
        @RequestParam(required = false) String source) {
        return ledger.query(from, to, q, kind, source);
    }

    /** Month-wise collection and expenses of a year. */
    @GetMapping("/reports/year")
    public List<MonthSummary> year(@RequestParam(required = false) Integer year) {
        return ledger.year(year == null ? Year.now().getValue() : year);
    }

    /** All-time collection, expenses and balance. */
    @GetMapping("/reports/overall")
    public Map<String, BigDecimal> overall() {
        return ledger.overall();
    }

    /** type = STUDENT | APPLICATION | TEACHER | DONATION | BOX_REQUEST | BOX (empty = all) */
    @GetMapping("/search")
    public List<SearchHit> search(
        @RequestParam(required = false) String q,
        @RequestParam(required = false) String type,
        @RequestParam(required = false) LocalDate from,
        @RequestParam(required = false) LocalDate to) {
        return search.search(q, type, from, to);
    }

    @GetMapping("/logs")
    public List<ActivityLog> logs() {
        return logs.recent();
    }

    @GetMapping("/settings")
    public PortalSetting settings() {
        return settings.get();
    }

    @PutMapping("/settings")
    public PortalSetting updateSettings(@Valid @RequestBody SettingsRequest r) {
        return settings.update(r, CurrentUser.actor());
    }

    /** Shows / downloads an uploaded photo or document (application documents, teacher documents, photos). */
    @GetMapping("/files/{id}")
    public ResponseEntity<byte[]> file(@PathVariable Long id, @RequestParam(defaultValue = "false") boolean download) {
        StoredFile f = files.get(id);
        // documents contain Aadhaar / PAN: every opening is written to the AUDIT log
        org.slf4j.LoggerFactory.getLogger("AUDIT").info("file {} ({}) opened by {}", f.getId(), f.getContentType(), CurrentUser.get().username());
        ResponseEntity.BodyBuilder b = ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(f.getContentType()))
            .header(HttpHeaders.CONTENT_DISPOSITION,
                ContentDisposition.builder(download ? "attachment" : "inline").filename(f.getFileName(), StandardCharsets.UTF_8).build().toString())
            .header("X-Content-Type-Options", "nosniff")
            .cacheControl(CacheControl.noStore());
        if (f.getContentType().startsWith("image/")) b = b.header("Content-Security-Policy", "default-src 'none'");
        return b.body(files.bytes(f));
    }
}
