package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;
import static com.darululoom.portal.common.Txt.nz;
import static com.darululoom.portal.common.Txt.pad;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Catalog;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.AdmissionApplication;
import com.darululoom.portal.domain.AssignmentHistory;
import com.darululoom.portal.domain.Room;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.domain.StudentDocument;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.dto.Dtos.ReleaseRequest;
import com.darululoom.portal.dto.Dtos.StudentRequest;
import com.darululoom.portal.repo.AssignmentHistoryRepository;
import com.darululoom.portal.repo.RoomRepository;
import com.darululoom.portal.repo.StudentDocumentRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.TeacherRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.time.Year;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class StudentService {

    private final StudentRepository students;
    private final TeacherRepository teachers;
    private final RoomRepository rooms;
    private final AssignmentHistoryRepository history;
    private final SequenceService seq;
    private final LogService log;
    private final StudentDocumentRepository docs;
    private final FileService files;

    private static final ObjectMapper JSON = new ObjectMapper();

    @Transactional(readOnly = true)
    public List<Student> list(String q, StudentStatus status, Long teacherId, boolean unassigned, Boolean hostel,
                              String program, LocalDate joinedFrom, LocalDate joinedTo) {
        String ql = nz(q).trim().toLowerCase();
        return students.findAll(Sort.by("name")).stream()
            .filter(s -> status == null || s.getStatus() == status)
            .filter(s -> !unassigned || s.getTeacher() == null)
            .filter(s -> teacherId == null || (s.getTeacher() != null && teacherId.equals(s.getTeacher().getId())))
            .filter(s -> hostel == null || s.isHostel() == hostel)
            .filter(s -> blank(program) || program.equals(s.getProgram()))
            .filter(s -> joinedFrom == null || (s.getJoinedAt() != null && !s.getJoinedAt().isBefore(joinedFrom)))
            .filter(s -> joinedTo == null || (s.getJoinedAt() != null && !s.getJoinedAt().isAfter(joinedTo)))
            .filter(s -> ql.isEmpty() || (s.getCode() + " " + s.getName() + " " + nz(s.getFatherName()) + " " + nz(s.getMobile())
                + " " + nz(s.getProgram()) + " " + nz(s.getApplicationNo())).toLowerCase().contains(ql))
            .toList();
    }

    @Transactional(readOnly = true)
    public Student get(Long id) {
        return students.findById(id).orElseThrow(() -> ApiException.notFound("Student not found"));
    }

    @Transactional
    public Student save(Long id, StudentRequest r, String actor) {
        Student s;
        if (id == null) {
            s = new Student();
            s.setCode(nextCode());
            s.setStatus(StudentStatus.ACTIVE);
        } else {
            s = get(id);
        }
        if (r.courseEnd() != null && r.joinedAt() != null && r.courseEnd().isBefore(r.joinedAt())) {
            throw ApiException.bad("Course end date cannot be before the joining date");
        }

        Long before = s.getTeacher() == null ? null : s.getTeacher().getId();
        Teacher teacher = r.teacherId() == null ? null
            : teachers.findById(r.teacherId()).orElseThrow(() -> ApiException.bad("Selected teacher does not exist"));

        Room room = null;
        if (r.hostel() && r.roomId() != null) {
            room = rooms.findById(r.roomId()).orElseThrow(() -> ApiException.bad("Selected room does not exist"));
            final Long selfId = s.getId(); // "s" is reassigned below, so the lambda must not capture it
            long occupied = students.findByRoom_IdAndStatus(room.getId(), StudentStatus.ACTIVE).stream()
                .filter(x -> !Objects.equals(x.getId(), selfId)).count();
            if (occupied >= room.getCapacity()) throw ApiException.conflict(room.getName() + " is already full (" + room.getCapacity() + " beds)");
        }

        s.setName(r.name().trim());
        s.setFatherName(r.fatherName());
        s.setMobile(r.mobile());
        s.setDob(r.dob());
        s.setAddress(r.address());
        s.setProgram(r.program());
        s.setTeacher(teacher);
        s.setHostel(r.hostel());
        s.setRoom(room);
        s.setJoinedAt(r.joinedAt() != null ? r.joinedAt() : (s.getJoinedAt() != null ? s.getJoinedAt() : LocalDate.now()));
        s.setCourseEnd(r.courseEnd());
        s.setNotes(r.notes());
        if (r.profile() != null) s.setProfile(cleanProfile(r.profile()));
        s = students.save(s);

        if (!Objects.equals(before, r.teacherId())) {
            AssignmentHistory h = new AssignmentHistory();
            h.setStudent(s);
            h.setFromTeacher(before == null ? null : teachers.getReferenceById(before));
            h.setToTeacher(teacher);
            h.setChangedBy(actor);
            history.save(h);
        }
        log.log(actor, (id == null ? "Added" : "Updated") + " student " + s.getName() + " (" + s.getCode() + ")");
        return s;
    }

    /** Release a student (course completed, left…). The room becomes free, history is kept. */
    @Transactional
    public Student release(Long id, ReleaseRequest r, String actor) {
        Student s = get(id);
        if (s.getStatus() == StudentStatus.RELEASED) throw ApiException.conflict("Student is already released");
        s.setStatus(StudentStatus.RELEASED);
        s.setReleasedAt(r.date());
        s.setReleaseReason(r.reason());
        s.setReleaseRemarks(r.remarks());
        s.setRoom(null);
        log.log(actor, "Released student " + s.getName() + " — " + r.reason());
        return students.save(s);
    }

    @Transactional
    public Student readmit(Long id, String actor) {
        Student s = get(id);
        s.setStatus(StudentStatus.ACTIVE);
        s.setReleasedAt(null);
        s.setReleaseReason(null);
        s.setReleaseRemarks(null);
        log.log(actor, "Re-admitted student " + s.getName());
        return students.save(s);
    }

    /** Called when an application is approved. */
    @Transactional
    public Student createFromApplication(AdmissionApplication a) {
        Student s = new Student();
        s.setCode(nextCode());
        s.setApplicationNo(a.getAppNo());
        s.setName(a.getStudent().getFullName());
        s.setFatherName(a.getFather() == null ? null : a.getFather().getFullName());
        s.setMobile(a.getFather() != null && !blank(a.getFather().getMobile()) ? a.getFather().getMobile() : a.getStudent().getContact());
        s.setDob(a.getStudent().getDob());
        AddressInfoText.apply(s, a);
        s.setProgram(a.getProgram());
        s.setJoinedAt(LocalDate.now());
        s.setPhoto(a.getPhoto());
        s.setProfile(profileFromApplication(a));
        return students.save(s);
    }

    /* ---------------- extra details (profile) ---------------- */

    /** Admin only: the extra admission details of one student (empty object when none were saved). */
    @Transactional(readOnly = true)
    public Map<String, String> profile(Long id) {
        String raw = get(id).getProfile();
        if (blank(raw)) return new LinkedHashMap<>();
        try {
            return JSON.readValue(raw, new TypeReference<LinkedHashMap<String, String>>() {});
        } catch (Exception e) {
            return new LinkedHashMap<>();
        }
    }

    /** Only a flat JSON object of short texts is accepted; an empty object clears the details. */
    private static String cleanProfile(String raw) {
        if (blank(raw)) return null;
        try {
            Map<String, String> m = JSON.readValue(raw, new TypeReference<LinkedHashMap<String, String>>() {});
            m.entrySet().removeIf(e -> e.getKey() == null || e.getKey().length() > 40 || blank(e.getValue()));
            m.replaceAll((k, v) -> v.trim().length() > 300 ? v.trim().substring(0, 300) : v.trim());
            return m.isEmpty() ? null : JSON.writeValueAsString(m);
        } catch (Exception e) {
            throw ApiException.bad("The extra student details are not valid");
        }
    }

    private static void put(Map<String, String> m, String k, Object v) {
        if (v != null && !blank(String.valueOf(v))) m.put(k, String.valueOf(v).trim());
    }

    /** Copies everything the family filled in on the admission form, so it is not lost on approval. */
    private static String profileFromApplication(AdmissionApplication a) {
        Map<String, String> m = new LinkedHashMap<>();
        var st = a.getStudent();
        if (st != null) {
            put(m, "gender", st.getGender());
            put(m, "email", st.getEmail());
        }
        var ad = a.getAddress();
        if (ad != null) {
            put(m, "mohalla", ad.getMohalla());
            put(m, "corporation", ad.getCorporation());
            put(m, "city", ad.getCity());
            put(m, "taluqa", ad.getTaluqa());
            put(m, "district", ad.getDistrict());
            put(m, "state", ad.getState());
            put(m, "pin", ad.getPin());
        }
        var f = a.getFather();
        if (f != null) {
            put(m, "fOccupation", f.getOccupation());
            put(m, "fQualification", f.getQualification());
            put(m, "fIncome", f.getAnnualIncome() == null ? null : f.getAnnualIncome().stripTrailingZeros().toPlainString());
            put(m, "fMobile", f.getMobile());
            put(m, "fAadhaar", f.getAadhaar());
            put(m, "fPan", f.getPan());
        }
        var mo = a.getMother();
        if (mo != null) {
            put(m, "mName", mo.getFullName());
            put(m, "mOccupation", mo.getOccupation());
            put(m, "mQualification", mo.getQualification());
            put(m, "mIncome", mo.getAnnualIncome() == null ? null : mo.getAnnualIncome().stripTrailingZeros().toPlainString());
            put(m, "mMobile", mo.getMobile());
            put(m, "mAadhaar", mo.getAadhaar());
            put(m, "mPan", mo.getPan());
        }
        var e = a.getEducation();
        if (e != null) {
            boolean madrasa = !blank(e.getPrevMadrasa()) || (e.getCertificates() != null && !e.getCertificates().isEmpty());
            m.put("hasMadrasa", madrasa ? "Yes" : "No");
            put(m, "prevMadrasa", e.getPrevMadrasa());
            put(m, "yearLast", e.getYearLast());
            put(m, "course", e.getCourse());
            if (e.getCertificates() != null && !e.getCertificates().isEmpty()) m.put("certificates", String.join(",", e.getCertificates()));
            put(m, "modern", e.getModern());
            put(m, "schoolName", e.getSchoolName());
            put(m, "medium", e.getMedium());
            put(m, "standard", e.getStandard());
            put(m, "tc", e.getTc());
        }
        try {
            return m.isEmpty() ? null : JSON.writeValueAsString(m);
        } catch (Exception ex) {
            return null;
        }
    }

    private String nextCode() {
        return "STU-" + Year.now().getValue() + "-" + pad(seq.next("STU"), 3);
    }

    /** one-line address from the application */
    private static final class AddressInfoText {
        static void apply(Student s, AdmissionApplication a) {
            var ad = a.getAddress();
            if (ad == null) return;
            s.setAddress(String.join(", ", java.util.stream.Stream.of(ad.getAddress(), ad.getMohalla(), ad.getCity(), ad.getPin())
                .filter(x -> !blank(x)).toList()));
        }
    }

    /* ---------------- documents ---------------- */

    @Transactional(readOnly = true)
    public List<StudentDocument> documents(Long studentId) {
        get(studentId);
        return docs.findByStudent_IdOrderByAddedAtDesc(studentId);
    }

    @Transactional
    public StudentDocument addDocument(Long studentId, String label, MultipartFile file, String actor) {
        Student s = get(studentId);
        if (!Catalog.STUDENT_DOCUMENTS.contains(label)) throw ApiException.bad("Unknown document type");
        StoredFile sf = files.store(file);
        StudentDocument d = new StudentDocument();
        d.setStudent(s);
        d.setLabel(label);
        d.setFile(sf);
        d.setFileName(sf.getFileName());
        d.setContentType(sf.getContentType());
        d.setSizeBytes(sf.getSizeBytes());
        log.log(actor, "Uploaded " + label + " for student " + s.getName() + " (" + s.getCode() + ")");
        return docs.save(d);
    }

    @Transactional
    public void deleteDocument(Long studentId, Long docId, String actor) {
        StudentDocument d = docs.findById(docId).orElseThrow(() -> ApiException.notFound("Document not found"));
        if (d.getStudent() == null || !d.getStudent().getId().equals(studentId)) throw ApiException.notFound("Document not found");
        log.log(actor, "Deleted a document (" + d.getLabel() + ") of student " + d.getStudent().getName());
        docs.delete(d); // the stored file is removed with it (cascade REMOVE)
    }
}
