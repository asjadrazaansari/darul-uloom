package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.blank;
import static com.darululoom.portal.common.Txt.money;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Catalog;
import com.darululoom.portal.common.Enums.LeaveStatus;
import com.darululoom.portal.common.Enums.Role;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.common.Enums.TeacherStatus;
import com.darululoom.portal.domain.AppUser;
import com.darululoom.portal.domain.StoredFile;
import com.darululoom.portal.domain.Teacher;
import com.darululoom.portal.domain.TeacherDocument;
import com.darululoom.portal.dto.Dtos.TeacherRequest;
import com.darululoom.portal.dto.Dtos.TeacherSummary;
import com.darululoom.portal.repo.AppUserRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.TeacherDocumentRepository;
import com.darululoom.portal.repo.TeacherLeaveRepository;
import com.darululoom.portal.repo.TeacherRepository;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
public class TeacherService {

    private final TeacherRepository teachers;
    private final TeacherDocumentRepository docs;
    private final TeacherLeaveRepository leaves;
    private final StudentRepository students;
    private final AppUserRepository users;
    private final PasswordEncoder encoder;
    private final FileService files;
    private final LogService log;

    @Transactional(readOnly = true)
    public List<TeacherSummary> list() {
        LocalDate today = LocalDate.now();
        return teachers.findAll(Sort.by("name")).stream().map(t -> {
            long n = students.findByTeacher_IdAndStatus(t.getId(), StudentStatus.ACTIVE).size();
            List<String> have = docs.findByTeacher_IdOrderByAddedAtDesc(t.getId()).stream().map(TeacherDocument::getLabel).toList();
            List<String> missing = Catalog.TEACHER_REQUIRED_DOCUMENTS.stream().filter(l -> !have.contains(l)).toList();
            var myLeaves = leaves.findByTeacher_IdOrderByFromDateDesc(t.getId());
            boolean away = myLeaves.stream().anyMatch(l -> l.getStatus() == LeaveStatus.APPROVED && !l.getFromDate().isAfter(today) && !l.getToDate().isBefore(today));
            boolean pending = myLeaves.stream().anyMatch(l -> l.getStatus() == LeaveStatus.PENDING);
            return new TeacherSummary(t, n, missing, away, pending);
        }).toList();
    }

    @Transactional(readOnly = true)
    public Teacher get(Long id) {
        return teachers.findById(id).orElseThrow(() -> ApiException.notFound("Teacher not found"));
    }

    @Transactional
    public Teacher create(TeacherRequest r, String actor) {
        if (blank(r.password())) throw ApiException.bad("Set a password of at least 6 characters");
        String username = r.username().trim().toLowerCase();
        if (users.existsByUsernameIgnoreCase(username)) throw ApiException.conflict("This username is already taken");

        AppUser user = new AppUser();
        user.setUsername(username);
        user.setPasswordHash(encoder.encode(r.password()));
        user.setRole(Role.TEACHER);
        user.setActive(r.active());
        user.setMustChangePassword(true); // the admin typed this password, so the teacher must choose their own at first sign-in

        Teacher t = new Teacher();
        apply(t, r);
        t.setUser(user);
        t = teachers.save(t);
        log.log(actor, "Added teacher " + t.getName());
        return t;
    }

    @Transactional
    public Teacher update(Long id, TeacherRequest r, String actor) {
        Teacher t = get(id);
        AppUser u = t.getUser();
        String username = r.username().trim().toLowerCase();
        if (!username.equalsIgnoreCase(u.getUsername())) {
            if (users.existsByUsernameIgnoreCase(username)) throw ApiException.conflict("This username is already taken");
            u.setUsername(username);
        }
        if (!blank(r.password())) {
            u.setPasswordHash(encoder.encode(r.password()));
            u.setMustChangePassword(true); // admin reset → the teacher chooses their own at next sign-in
            u.setPasswordChangedAt(java.time.LocalDateTime.now()); // signs the teacher out everywhere
        }
        u.setActive(r.active());
        apply(t, r);
        log.log(actor, "Updated teacher " + t.getName());
        return teachers.save(t);
    }

    private void apply(Teacher t, TeacherRequest r) {
        t.setName(r.name().trim());
        t.setMobile(r.mobile());
        t.setEmail(r.email());
        t.setQualification(r.qualification());
        t.setSubject(r.subject());
        t.setJoinedAt(r.joinedAt() != null ? r.joinedAt() : LocalDate.now());
        t.setAddress(r.address());
        t.setSalary(money(r.salary()));
        t.setDob(r.dob());
        t.setDesignation(blank(r.designation()) ? null : r.designation().trim());
        t.setAadhaar(blank(r.aadhaar()) ? null : r.aadhaar().trim());
        t.setPan(blank(r.pan()) ? null : r.pan().trim().toUpperCase());
        t.setBankName(blank(r.bankName()) ? null : r.bankName().trim());
        t.setAccountHolder(blank(r.accountHolder()) ? null : r.accountHolder().trim());
        t.setAccountNumber(blank(r.accountNumber()) ? null : r.accountNumber().trim());
        t.setIfsc(blank(r.ifsc()) ? null : r.ifsc().trim().toUpperCase());
        t.setStatus(r.active() ? TeacherStatus.ACTIVE : TeacherStatus.INACTIVE);
    }

    /* ---------------- documents ---------------- */

    @Transactional(readOnly = true)
    public List<TeacherDocument> documents(Long teacherId) {
        get(teacherId);
        return docs.findByTeacher_IdOrderByAddedAtDesc(teacherId);
    }

    /** The file of one of this teacher's OWN documents. Any other file id is "not found" — a teacher never opens another person's file. */
    @Transactional(readOnly = true)
    public StoredFile ownFile(Long teacherId, Long fileId) {
        if (docs.findFirstByTeacher_IdAndFile_Id(teacherId, fileId).isEmpty()) throw ApiException.notFound("File not found");
        return files.get(fileId);
    }

    @Transactional
    public TeacherDocument addDocument(Long teacherId, String label, MultipartFile file, String actor) {
        Teacher t = get(teacherId);
        if (!Catalog.TEACHER_DOCUMENTS.contains(label)) throw ApiException.bad("Unknown document type");
        StoredFile sf = files.store(file);
        TeacherDocument d = new TeacherDocument();
        d.setTeacher(t);
        d.setLabel(label);
        d.setFile(sf);
        d.setFileName(sf.getFileName());
        d.setContentType(sf.getContentType());
        d.setSizeBytes(sf.getSizeBytes());
        log.log(actor, "Uploaded " + label + " for " + t.getName());
        return docs.save(d);
    }

    @Transactional
    public void deleteDocument(Long teacherId, Long docId, String actor) {
        TeacherDocument d = docs.findById(docId).orElseThrow(() -> ApiException.notFound("Document not found"));
        if (d.getTeacher() == null || !d.getTeacher().getId().equals(teacherId)) throw ApiException.notFound("Document not found");
        log.log(actor, "Deleted a document (" + d.getLabel() + ") of " + d.getTeacher().getName());
        docs.delete(d); // the stored file is removed with it (cascade REMOVE)
    }
}
