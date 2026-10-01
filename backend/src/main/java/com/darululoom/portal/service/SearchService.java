package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.nz;

import com.darululoom.portal.common.Enums.DonationStatus;
import com.darululoom.portal.dto.Dtos.SearchHit;
import com.darululoom.portal.repo.AdmissionApplicationRepository;
import com.darululoom.portal.repo.BoxCollectionRepository;
import com.darululoom.portal.repo.DonationRepository;
import com.darululoom.portal.repo.SadqaBoxRepository;
import com.darululoom.portal.repo.SadqaRequestRepository;
import com.darululoom.portal.repo.StudentRepository;
import com.darululoom.portal.repo.TeacherRepository;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** "Find anything": one search box across students, applications, staff, donations and Sadqa boxes. */
@Service
@RequiredArgsConstructor
public class SearchService {

    private final StudentRepository students;
    private final AdmissionApplicationRepository apps;
    private final TeacherRepository teachers;
    private final DonationRepository donations;
    private final SadqaRequestRepository requests;
    private final SadqaBoxRepository boxes;
    private final BoxCollectionRepository collections;

    /** @param type STUDENT, APPLICATION, TEACHER, DONATION, BOX_REQUEST, BOX — or null for all */
    @Transactional(readOnly = true)
    public List<SearchHit> search(String q, String type, LocalDate from, LocalDate to) {
        String ql = nz(q).trim().toLowerCase();
        if (ql.isEmpty() && from == null && to == null) return List.of();
        List<SearchHit> out = new ArrayList<>();

        if (want(type, "STUDENT")) students.findAll().forEach(s -> {
            if (match(ql, s.getCode(), s.getName(), s.getFatherName(), s.getMobile(), s.getProgram(), s.getApplicationNo()) && inRange(s.getJoinedAt(), from, to))
                out.add(new SearchHit("STUDENT", s.getName(), nz(s.getProgram()) + " · father " + nz(s.getFatherName()) + " · " + nz(s.getMobile()), s.getCode(), s.getJoinedAt(), s.getStatus().name(), null));
        });

        if (want(type, "APPLICATION")) apps.findAll().forEach(a -> {
            LocalDate d = a.getSubmittedAt().toLocalDate();
            if (match(ql, a.getAppNo(), a.getStudent().getFullName(), a.getFather().getFullName(), a.getMother().getFullName(), a.getStudent().getContact(), a.getFather().getMobile(), a.getProgram()) && inRange(d, from, to))
                out.add(new SearchHit("APPLICATION", a.getStudent().getFullName(), a.getProgram() + " · father " + nz(a.getFather().getFullName()), a.getAppNo(), d, a.getStatus().name(), null));
        });

        if (want(type, "TEACHER")) teachers.findAll().forEach(t -> {
            if (match(ql, t.getName(), t.username(), t.getMobile(), t.getSubject(), t.getQualification()) && inRange(t.getJoinedAt(), from, to))
                out.add(new SearchHit("TEACHER", t.getName(), nz(t.getSubject()) + " · " + nz(t.getMobile()), t.username(), t.getJoinedAt(), t.getStatus().name(), null));
        });

        if (want(type, "DONATION")) donations.findAll().forEach(d -> {
            LocalDate day = d.getReceivedAt() != null ? d.getReceivedAt() : d.getCreatedAt().toLocalDate();
            if (match(ql, d.getReferenceNo(), d.getName(), d.getMobile(), d.getCity(), d.getPurpose(), d.getEsaal()) && inRange(day, from, to)) {
                BigDecimal amt = d.getStatus() == DonationStatus.RECEIVED && d.getReceivedAmount() != null ? d.getReceivedAmount() : d.getAmount();
                out.add(new SearchHit("DONATION", d.getName(), d.getPurpose() + " · " + nz(d.getMode()) + " · " + d.getMobile(), d.getReferenceNo(), day, d.getStatus().name(), amt));
            }
        });

        if (want(type, "BOX_REQUEST")) requests.findAll().forEach(r -> {
            LocalDate d = r.getCreatedAt().toLocalDate();
            if (match(ql, r.getRequestNo(), r.getName(), r.getMobile(), r.getCity(), r.getPlaceName(), r.getAddress()) && inRange(d, from, to))
                out.add(new SearchHit("BOX_REQUEST", r.getName(), r.getLocationType() + " · " + nz(r.getCity()) + " · " + r.getBoxes() + " box(es)", r.getRequestNo(), d, r.getStatus().name(), null));
        });

        if (want(type, "BOX")) boxes.findAll().forEach(b -> {
            if (match(ql, b.getSerial(), b.getHolderName(), b.getMobile(), b.getPlace(), b.getAddress(), b.requestNo()) && inRange(b.getIssuedOn(), from, to)) {
                BigDecimal total = collections.findByBox_Id(b.getId()).stream().map(c -> c.getAmount()).reduce(BigDecimal.ZERO, BigDecimal::add);
                out.add(new SearchHit("BOX", b.getHolderName(), nz(b.getPlace()) + " · " + nz(b.getAddress()), b.getSerial(), b.getIssuedOn(), b.getStatus().name(), total));
            }
        });

        out.sort(Comparator.comparing(SearchHit::date, Comparator.nullsLast(Comparator.reverseOrder())));
        return out.size() > 300 ? out.subList(0, 300) : out;
    }

    private static boolean want(String type, String t) {
        return type == null || type.isBlank() || type.equalsIgnoreCase(t);
    }

    private static boolean inRange(LocalDate d, LocalDate from, LocalDate to) {
        if (from == null && to == null) return true;
        if (d == null) return false;
        return (from == null || !d.isBefore(from)) && (to == null || !d.isAfter(to));
    }

    private static boolean match(String ql, String... fields) {
        if (ql.isEmpty()) return true;
        StringBuilder sb = new StringBuilder();
        for (String f : fields) sb.append(nz(f)).append(' ');
        return sb.toString().toLowerCase().contains(ql);
    }
}
