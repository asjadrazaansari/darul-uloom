package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;
import static com.darululoom.portal.common.Txt.maskName;
import static com.darululoom.portal.common.Txt.nz;
import static com.darululoom.portal.common.Txt.pad;
import static com.darululoom.portal.common.Txt.sameMobile;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Catalog;
import com.darululoom.portal.common.Enums.ApplicationStatus;
import com.darululoom.portal.domain.AdmissionApplication;
import com.darululoom.portal.domain.AdmissionDocument;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.dto.Dtos.ApplicationDetail;
import com.darululoom.portal.dto.Dtos.ApplicationForm;
import com.darululoom.portal.dto.Dtos.PublicApplicationStatus;
import com.darululoom.portal.dto.ViewDtos.ApplicationSummary;
import com.darululoom.portal.repo.AdmissionApplicationRepository;
import com.darululoom.portal.repo.AdmissionDocumentRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.security.AccessModule;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class ApplicationService {

    /** access to personal data is written to a separate AUDIT log line */
    private static final Logger AUDIT = LoggerFactory.getLogger("AUDIT");
    private static final Set<String> CERTIFICATES = Set.of("Hifz", "Alimiyat", "Nazra", "Qira'at", "Fazilat", "Iftaa");

    private final AdmissionApplicationRepository apps;
    private final AdmissionDocumentRepository docs;
    private final StudentRepository students;
    private final StudentService studentService;
    private final SequenceService seq;
    private final FileService files;
    private final LogService log;
    private final WhatsAppService whatsapp;
    private final NotificationService notifications;

    /* ------------------------------------------------------------------ */
    /*  public website                                                     */
    /* ------------------------------------------------------------------ */

    /**
     * @param photo    the student photograph (required)
     * @param uploaded documents keyed by label (see {@link Catalog#APPLICATION_DOCUMENTS})
     */
    @Transactional
    public AdmissionApplication submit(ApplicationForm f, MultipartFile photo, Map<String, MultipartFile> uploaded) {
        if (f.education().getCertificates() == null) f.education().setCertificates(new ArrayList<>());
        List<String> problems = validate(f, photo, uploaded);
        if (!problems.isEmpty()) throw ApiException.bad(String.join("; ", problems));

        AdmissionApplication a = new AdmissionApplication();
        a.setAppNo("DRLM-" + Year.now().getValue() + "-" + pad(seq.next("APP"), 6));
        a.setProgram(f.program().trim());
        a.setStudent(f.student());
        a.setAddress(f.address());
        a.setFather(f.father());
        a.setMother(f.mother());
        a.setEducation(f.education());
        LocalDateTime now = LocalDateTime.now();
        a.setStudentAccepted(true);
        a.setParentAccepted(true);
        a.setStudentAcceptedAt(now);
        a.setParentAcceptedAt(now);
        a.setPhoto(files.store(photo));
        a = apps.save(a);

        for (Map.Entry<String, MultipartFile> e : uploaded.entrySet()) {
            StoredFile sf = files.store(e.getValue());
            AdmissionDocument d = new AdmissionDocument();
            d.setApplication(a);
            d.setLabel(e.getKey());
            d.setFile(sf);
            d.setFileName(sf.getFileName());
            d.setContentType(sf.getContentType());
            d.setSizeBytes(sf.getSizeBytes());
            docs.save(d);
        }
        log.log("Website", "New admission application " + a.getAppNo() + " — " + a.getStudent().getFullName());
        whatsapp.notify(WhatsAppService.Event.APPLICATION_RECEIVED, applicantMobile(a), a.getStudent().getFullName(), a.getProgram(), a.getAppNo());
        // bell + pop-up for the admin and for the staff who were given the Applications section
        notifications.publish(AccessModule.APPLICATIONS, NotificationService.Kind.APPLICATION, "New admission application",
            a.getStudent().getFullName() + " · " + a.getProgram() + " · " + a.getAppNo(), a.getAppNo());
        return a;
    }

    /**
     * Status page for the applicant. The number alone is NOT enough — the registered mobile number must match too,
     * otherwise anyone could walk through DRLM-2026-000001, -000002 … and read other people's data.
     * Wrong number and wrong mobile give the same answer, and the student name is masked.
     */
    @Transactional(readOnly = true)
    public PublicApplicationStatus publicStatus(String appNo, String mobile) {
        AdmissionApplication a = apps.findByAppNo(nz(appNo).trim().toUpperCase()).orElse(null);
        boolean ok = a != null
            && (sameMobile(mobile, a.getStudent().getContact())
                || sameMobile(mobile, a.getFather().getMobile())
                || sameMobile(mobile, a.getMother().getMobile()));
        if (!ok) throw ApiException.notFound("No application found for this number and mobile");
        return new PublicApplicationStatus(a.getAppNo(), a.getStatus(), maskName(a.getStudent().getFullName()), a.getProgram(), a.getSubmittedAt(), a.getRemarks());
    }

    /** Same rules the website form shows: which documents are compulsory, which are "any one". */
    private List<String> validate(ApplicationForm f, MultipartFile photo, Map<String, MultipartFile> up) {
        List<String> p = new ArrayList<>();
        if (!Catalog.PROGRAMMES.contains(f.program())) p.add("Unknown programme");
        if (!f.studentAccepted()) p.add("The student declaration must be accepted");
        if (!f.parentAccepted()) p.add("The parent / guardian declaration must be accepted");
        if (blank(f.father().getFullName())) p.add("Father's / guardian's name is required");
        if (blank(f.father().getMobile())) p.add("Father's mobile number is required");
        if (blank(f.mother().getFullName())) p.add("Mother's name is required");
        if (blank(f.father().getPan()) && blank(f.mother().getPan())) p.add("At least one PAN card of Father or Mother is required");
        if ("Yes".equals(f.education().getModern()) && blank(f.education().getSchoolName())) p.add("School name is required");
        for (String c : f.education().getCertificates()) {
            if (!CERTIFICATES.contains(c)) p.add("Unknown certificate in the education details");
        }

        if (photo == null || photo.isEmpty()) p.add("Student photograph is required");
        for (String need : List.of(Catalog.STUDENT_AADHAAR, Catalog.FATHER_AADHAAR, Catalog.MOTHER_AADHAAR, Catalog.PARENT_PAN)) {
            if (!up.containsKey(need)) p.add(need + " is required");
        }
        if (!up.containsKey(Catalog.PARENT_PHOTO)) p.add("Photograph of the father or mother / guardian is required");
        if (!up.containsKey(Catalog.RATION_CARD) && !up.containsKey(Catalog.ELECTRICITY_BILL)) {
            p.add("Upload either the Ration Card or the Electricity Bill (any one)");
        }
        if ("Yes".equals(f.education().getModern()) && !up.containsKey(Catalog.SCHOOL_TC)) {
            p.add("TC / Marksheet is required for a student who studied in a modern school");
        }
        boolean madrasa = !blank(f.education().getPrevMadrasa()) || !f.education().getCertificates().isEmpty();
        if (madrasa && !up.containsKey(Catalog.MADRASA_CERTS)) p.add("Madrasa certificates are required");
        for (String k : up.keySet()) {
            if (!Catalog.APPLICATION_DOCUMENTS.contains(k)) p.add("Unknown document type");
        }
        return p;
    }

    /* ------------------------------------------------------------------ */
    /*  admin                                                              */
    /* ------------------------------------------------------------------ */

    @Transactional(readOnly = true)
    public List<AdmissionApplication> list(ApplicationStatus status, String q) {
        String ql = nz(q).trim().toLowerCase();
        return apps.findAllByOrderBySubmittedAtDesc().stream()
            .filter(a -> status == null || a.getStatus() == status)
            .filter(a -> ql.isEmpty() || (a.getAppNo() + " " + a.getStudent().getFullName() + " " + nz(a.getFather().getFullName()) + " "
                + nz(a.getMother().getFullName()) + " " + a.getStudent().getContact() + " " + nz(a.getFather().getMobile()) + " " + a.getProgram())
                .toLowerCase().contains(ql))
            .toList();
    }

    /** The list view: no Aadhaar, no PAN, no address — just enough to pick the right application. */
    @Transactional(readOnly = true)
    public List<ApplicationSummary> summaries(ApplicationStatus status, String q) {
        return list(status, q).stream().map(a -> new ApplicationSummary(
            a.getId(), a.getAppNo(), a.getStatus(), a.getSubmittedAt(), a.getProgram(),
            a.getStudent().getFullName(), a.getStudent().getContact(),
            a.getFather().getFullName(), a.getFather().getMobile(), a.photoFileId())).toList();
    }

    /** Full application (with Aadhaar / PAN). Every opening is written to the AUDIT log. */
    @Transactional(readOnly = true)
    public ApplicationDetail detail(Long id, String actor) {
        AdmissionApplication a = get(id);
        AUDIT.info("{} opened the full application {} (personal data)", actor, a.getAppNo());
        return new ApplicationDetail(a, docs.findByApplication_Id(id));
    }

    @Transactional(readOnly = true)
    public AdmissionApplication get(Long id) {
        return apps.findById(id).orElseThrow(() -> ApiException.notFound("Application not found"));
    }

    /** Approve → a student record is created automatically. Decline needs a written reason. */
    @Transactional
    public AdmissionApplication decide(Long id, ApplicationStatus status, String remarks, String actor) {
        AdmissionApplication a = get(id);
        if (status == ApplicationStatus.DECLINED && blank(remarks)) throw ApiException.bad("Please write a reason before declining");
        ApplicationStatus before = a.getStatus();
        a.setStatus(status);
        a.setRemarks(blank(remarks) ? null : remarks.trim());
        a.setDecidedAt(status == ApplicationStatus.UNDER_REVIEW ? null : LocalDateTime.now());
        if (status == ApplicationStatus.APPROVED && !students.existsByApplicationNo(a.getAppNo())) {
            studentService.createFromApplication(a);
        }
        log.log(actor, status + " application " + a.getAppNo() + " (" + a.getStudent().getFullName() + ")");
        if (before != status) { // saving the same decision twice must not message the family twice
            if (status == ApplicationStatus.APPROVED) {
                String studentCode = students.findFirstByApplicationNo(a.getAppNo()).map(s -> s.getCode()).orElse("-");
                whatsapp.notify(WhatsAppService.Event.APPLICATION_APPROVED, applicantMobile(a), a.getStudent().getFullName(), a.getProgram(), studentCode);
            } else if (status == ApplicationStatus.DECLINED) {
                whatsapp.notify(WhatsAppService.Event.APPLICATION_DECLINED, applicantMobile(a), a.getStudent().getFullName(), a.getAppNo(), a.getRemarks());
            }
        }
        return apps.save(a);
    }

    /** who gets the WhatsApp message: the student's own number; if that is missing / not a valid mobile, the father's, then the mother's */
    private static String applicantMobile(AdmissionApplication a) {
        return WhatsAppService.pickMobile(
            a.getStudent() == null ? null : a.getStudent().getContact(),
            a.getFather() == null ? null : a.getFather().getMobile(),
            a.getMother() == null ? null : a.getMother().getMobile());
    }
}
