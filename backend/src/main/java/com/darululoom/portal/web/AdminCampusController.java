package com.darululoom.portal.web;

import com.darululoom.portal.domain.Bill;
import com.darululoom.portal.domain.Expense;
import com.darululoom.portal.domain.MaintenanceTask;
import com.darululoom.portal.domain.MessEntry;
import com.darululoom.portal.domain.Room;
import com.darululoom.portal.domain.Student;
import com.darululoom.portal.dto.Dtos.BillPay;
import com.darululoom.portal.dto.Dtos.BillRequest;
import com.darululoom.portal.dto.Dtos.ExpenseRequest;
import com.darululoom.portal.dto.Dtos.MaintRequest;
import com.darululoom.portal.dto.Dtos.MessDay;
import com.darululoom.portal.dto.Dtos.MessRequest;
import com.darululoom.portal.dto.Dtos.RoomRequest;
import com.darululoom.portal.dto.Dtos.RoomView;
import com.darululoom.portal.security.CurrentUser;
import com.darululoom.portal.service.CampusService;
import com.darululoom.portal.service.FinanceService;
import jakarta.validation.Valid;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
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

/** Admin: hostel rooms, mess / kitchen, bills, maintenance and other expenses. */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminCampusController {

    private final CampusService campus;
    private final FinanceService finance;

    /* ---------- hostel ---------- */

    @GetMapping("/rooms")
    public List<RoomView> rooms() {
        return campus.rooms();
    }

    @GetMapping("/rooms/{id}/occupants")
    public List<Student> occupants(@PathVariable Long id) {
        return campus.occupants(id);
    }

    @PostMapping("/rooms")
    @ResponseStatus(HttpStatus.CREATED)
    public Room addRoom(@Valid @RequestBody RoomRequest r) {
        return campus.saveRoom(null, r, CurrentUser.actor());
    }

    @PutMapping("/rooms/{id}")
    public Room updateRoom(@PathVariable Long id, @Valid @RequestBody RoomRequest r) {
        return campus.saveRoom(id, r, CurrentUser.actor());
    }

    @DeleteMapping("/rooms/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteRoom(@PathVariable Long id) {
        campus.deleteRoom(id, CurrentUser.actor());
    }

    /* ---------- mess / kitchen ---------- */

    /** Menu of one day with cost, cost per student and budget warning. */
    @GetMapping("/mess/day")
    public MessDay messDay(@RequestParam LocalDate date) {
        return campus.day(date);
    }

    /** Day-wise record of a month (month = 2026-05). */
    @GetMapping("/mess/month")
    public List<MessEntry> messMonth(@RequestParam String month) {
        return campus.month(month);
    }

    @PostMapping("/mess")
    @ResponseStatus(HttpStatus.CREATED)
    public MessEntry addMess(@Valid @RequestBody MessRequest r) {
        return campus.saveMess(null, r, CurrentUser.actor());
    }

    @PutMapping("/mess/{id}")
    public MessEntry updateMess(@PathVariable Long id, @Valid @RequestBody MessRequest r) {
        return campus.saveMess(id, r, CurrentUser.actor());
    }

    @PutMapping("/mess/{id}/cooked")
    public MessEntry cooked(@PathVariable Long id, @RequestParam BigDecimal actualCost) {
        return campus.cook(id, actualCost, CurrentUser.actor());
    }

    @DeleteMapping("/mess/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMess(@PathVariable Long id) {
        campus.deleteMess(id, CurrentUser.actor());
    }

    @PostMapping("/mess/copy-previous")
    public List<MessEntry> copyPrevious(@RequestParam LocalDate date) {
        return campus.copyPrevious(date, CurrentUser.actor());
    }

    /* ---------- bills (light, water…) ---------- */

    @GetMapping("/bills")
    public List<Bill> bills() {
        return finance.bills();
    }

    @PostMapping("/bills")
    @ResponseStatus(HttpStatus.CREATED)
    public Bill addBill(@Valid @RequestBody BillRequest r) {
        return finance.saveBill(null, r, CurrentUser.actor());
    }

    @PutMapping("/bills/{id}")
    public Bill updateBill(@PathVariable Long id, @Valid @RequestBody BillRequest r) {
        return finance.saveBill(id, r, CurrentUser.actor());
    }

    @PutMapping("/bills/{id}/pay")
    public Bill payBill(@PathVariable Long id, @Valid @RequestBody BillPay p) {
        return finance.payBill(id, p, CurrentUser.actor());
    }

    @DeleteMapping("/bills/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteBill(@PathVariable Long id) {
        finance.deleteBill(id, CurrentUser.actor());
    }

    /* ---------- maintenance ---------- */

    @GetMapping("/maintenance")
    public List<MaintenanceTask> maintenance() {
        return finance.maintenance();
    }

    @PostMapping("/maintenance")
    @ResponseStatus(HttpStatus.CREATED)
    public MaintenanceTask addMaint(@Valid @RequestBody MaintRequest r) {
        return finance.saveMaint(null, r, CurrentUser.actor());
    }

    @PutMapping("/maintenance/{id}")
    public MaintenanceTask updateMaint(@PathVariable Long id, @Valid @RequestBody MaintRequest r) {
        return finance.saveMaint(id, r, CurrentUser.actor());
    }

    @DeleteMapping("/maintenance/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMaint(@PathVariable Long id) {
        finance.deleteMaint(id, CurrentUser.actor());
    }

    /* ---------- date-range reads (portal reports) ---------- */

    @GetMapping("/mess/range")
    public List<MessEntry> messRange(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        return campus.range(from, to);
    }

    @GetMapping("/expenses/range")
    public List<Expense> expensesRange(@RequestParam LocalDate from, @RequestParam LocalDate to) {
        return finance.expensesRange(from, to);
    }

    /* ---------- other expenses ---------- */

    @GetMapping("/expenses")
    public List<Expense> expenses(@RequestParam(required = false) String month) {
        return finance.expenses(month);
    }

    @PostMapping("/expenses")
    @ResponseStatus(HttpStatus.CREATED)
    public Expense addExpense(@Valid @RequestBody ExpenseRequest r) {
        return finance.saveExpense(null, r, CurrentUser.actor());
    }

    @PutMapping("/expenses/{id}")
    public Expense updateExpense(@PathVariable Long id, @Valid @RequestBody ExpenseRequest r) {
        return finance.saveExpense(id, r, CurrentUser.actor());
    }

    @DeleteMapping("/expenses/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteExpense(@PathVariable Long id) {
        finance.deleteExpense(id, CurrentUser.actor());
    }
}
