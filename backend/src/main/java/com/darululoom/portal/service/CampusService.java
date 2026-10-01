package com.darululoom.portal.service;

import static com.darululoom.portal.common.Txt.money;

import com.darululoom.portal.common.ApiException;
import com.darululoom.portal.common.Enums.MessStatus;
import com.darululoom.portal.common.Enums.StudentStatus;
import com.darululoom.portal.domain.MessEntry;
import com.darululoom.portal.domain.Room;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.dto.Dtos.MessDay;
import com.darululoom.portal.dto.Dtos.MessRequest;
import com.darululoom.portal.dto.Dtos.RoomRequest;
import com.darululoom.portal.dto.Dtos.RoomView;
import com.darululoom.portal.repo.MessRepository;
import com.darululoom.portal.repo.RoomRepository;
import com.darululoom.portal.repo.StudentRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Hostel rooms and the mess / kitchen. */
@Service
@RequiredArgsConstructor
public class CampusService {

    private final RoomRepository rooms;
    private final StudentRepository students;
    private final MessRepository mess;
    private final SettingsService settings;
    private final LogService log;

    /* ================= hostel rooms ================= */

    private long occupied(Long roomId) {
        return students.findByRoom_IdAndStatus(roomId, StudentStatus.ACTIVE).size();
    }

    @Transactional(readOnly = true)
    public List<RoomView> rooms() {
        Map<Long, Long> occ = students.findByStatus(StudentStatus.ACTIVE).stream()
            .filter(s -> s.getRoom() != null)
            .collect(Collectors.groupingBy(s -> s.getRoom().getId(), Collectors.counting()));
        return rooms.findAll(Sort.by("name")).stream().map(r -> new RoomView(r, occ.getOrDefault(r.getId(), 0L))).toList();
    }

    /** Students of one room (for the "who stays where" view). */
    @Transactional(readOnly = true)
    public List<Student> occupants(Long roomId) {
        return students.findByRoom_IdAndStatus(roomId, StudentStatus.ACTIVE);
    }

    @Transactional
    public Room saveRoom(Long id, RoomRequest r, String actor) {
        Room room = id == null ? new Room() : rooms.findById(id).orElseThrow(() -> ApiException.notFound("Room not found"));
        if (id != null && r.capacity() < occupied(id)) {
            throw ApiException.conflict("This room already has " + occupied(id) + " students — capacity cannot be lower");
        }
        room.setName(r.name().trim());
        room.setBlock(r.block());
        room.setCapacity(r.capacity());
        room.setNotes(r.notes());
        log.log(actor, (id == null ? "Added" : "Updated") + " hostel room " + room.getName());
        return rooms.save(room);
    }

    @Transactional
    public void deleteRoom(Long id, String actor) {
        Room room = rooms.findById(id).orElseThrow(() -> ApiException.notFound("Room not found"));
        if (occupied(id) > 0) throw ApiException.conflict("Move the students out of this room first");
        log.log(actor, "Deleted hostel room " + room.getName());
        rooms.delete(room);
    }

    /* ================= mess / kitchen ================= */

    private int hostelCount() {
        return (int) students.findByStatus(StudentStatus.ACTIVE).stream().filter(Student::isHostel).count();
    }

    /** One day's menu with cost, cost per student and whether it is above the daily budget. */
    @Transactional(readOnly = true)
    public MessDay day(LocalDate date) {
        List<MessEntry> entries = mess.findByDate(date);
        int heads = hostelCount();
        BigDecimal est = entries.stream().map(MessEntry::getEstCost).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal act = entries.stream().map(MessEntry::getActualCost).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal shown = act.signum() > 0 ? act : est;
        BigDecimal per = heads == 0 ? BigDecimal.ZERO : shown.divide(BigDecimal.valueOf(heads), 2, RoundingMode.HALF_UP);
        BigDecimal budget = settings.get().getMessBudget();
        return new MessDay(date, entries, heads, est, act, per, budget.signum() > 0 && per.compareTo(budget) > 0);
    }

    @Transactional(readOnly = true)
    public List<MessEntry> month(String month) {
        YearMonth ym = YearMonth.parse(month);
        return mess.findByDateBetweenOrderByDateDesc(ym.atDay(1), ym.atEndOfMonth());
    }

    @Transactional
    public MessEntry saveMess(Long id, MessRequest r, String actor) {
        MessEntry m = id == null ? new MessEntry() : mess.findById(id).orElseThrow(() -> ApiException.notFound("Menu entry not found"));
        m.setDate(r.date());
        m.setMeal(r.meal());
        m.setDish(r.dish().trim());
        m.setPersons(r.persons());
        m.setEstCost(money(r.estCost()));
        m.setActualCost(money(r.actualCost()));
        m.setStatus(r.status() == MessStatus.COOKED || m.getActualCost().signum() > 0 ? MessStatus.COOKED : MessStatus.PLANNED);
        m.setNotes(r.notes());
        log.log(actor, (id == null ? "Planned " : "Updated ") + r.meal() + " menu for " + r.date() + ": " + m.getDish());
        return mess.save(m);
    }

    @Transactional
    public MessEntry cook(Long id, BigDecimal actualCost, String actor) {
        MessEntry m = mess.findById(id).orElseThrow(() -> ApiException.notFound("Menu entry not found"));
        m.setActualCost(money(actualCost));
        m.setStatus(MessStatus.COOKED);
        log.log(actor, m.getMeal() + " cooked on " + m.getDate() + " — ₹ " + m.getActualCost().toPlainString());
        return mess.save(m);
    }

    @Transactional
    public void deleteMess(Long id, String actor) {
        MessEntry m = mess.findById(id).orElseThrow(() -> ApiException.notFound("Menu entry not found"));
        log.log(actor, "Removed " + m.getMeal() + " menu entry of " + m.getDate());
        mess.delete(m);
    }

    /** Menu entries between two dates (kitchen records and reports). */
    @Transactional(readOnly = true)
    public List<MessEntry> range(LocalDate from, LocalDate to) {
        return mess.findByDateBetweenOrderByDateDesc(from, to);
    }

    /** Copies the most recent earlier menu to the given date (as PLANNED, without actual cost). */
    @Transactional
    public List<MessEntry> copyPrevious(LocalDate date, String actor) {
        MessEntry prev = mess.findFirstByDateLessThanOrderByDateDesc(date).orElseThrow(() -> ApiException.notFound("No earlier menu found to copy"));
        int heads = hostelCount();
        List<MessEntry> out = new ArrayList<>();
        for (MessEntry src : mess.findByDate(prev.getDate())) {
            MessEntry c = new MessEntry();
            c.setDate(date);
            c.setMeal(src.getMeal());
            c.setDish(src.getDish());
            c.setPersons(heads > 0 ? heads : src.getPersons());
            c.setEstCost(src.getEstCost());
            c.setNotes(src.getNotes());
            out.add(mess.save(c));
        }
        log.log(actor, "Copied the menu of " + prev.getDate() + " to " + date);
        return out;
    }
}
