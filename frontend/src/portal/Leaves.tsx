import { useState } from "react";
import { Field, Toggle } from "../forms/ui";
import { LeavePanel } from "./Attendance";
import {
  TEACHER_LEAVE_TYPES,
  activeStudents,
  addTeacherLeave,
  daysBetween,
  decideTeacherLeave,
  deleteTeacherLeave,
  fmtD,
  fmtDT,
  leaveCovers,
  leaveDays,
  paidLeaveUsed,
  studentsOf,
  teacherLeaveOverlap,
  teacherName,
  teacherOnLeave,
  todayStr,
  update,
  useDb,
  whoName,
  type PageProps,
  type TeacherLeave,
} from "./db";
import { Badge, Btn, Empty, Modal, Panel, SearchBox, Seg, Stat, TableWrap, td, th, toast, type Tone } from "./ui";
import { DateInput } from "../DateInput";

const statusTone = (s: string): Tone => (s === "Approved" ? "sage" : s === "Declined" ? "clay" : "gold");

/* ------------------------------------------------------------------ */
/*  Leave form — used by the teacher (request) and by admin (record)   */
/* ------------------------------------------------------------------ */
export function TeacherLeaveForm({
  teacherId,
  byAdmin,
  who,
  onDone,
}: {
  teacherId?: string;
  byAdmin: boolean;
  who: string;
  onDone: () => void;
}) {
  const s = useDb();
  const [tid, setTid] = useState(teacherId ?? "");
  const [type, setType] = useState(TEACHER_LEAVE_TYPES[0]);
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());
  const [reason, setReason] = useState("");
  const [paid, setPaid] = useState("Paid");
  const days = to >= from ? daysBetween(from, to) + 1 : 0;

  const submit = () => {
    if (!tid) return toast("Select a teacher", "warn");
    if (to < from) return toast("'To' date cannot be before 'From' date", "warn");
    if (!reason.trim()) return toast("Please write the reason for leave", "warn");
    const clash = teacherLeaveOverlap(s, tid, from, to);
    if (clash) return toast(`Overlaps with a ${clash.status.toLowerCase()} leave (${fmtD(clash.from)} – ${fmtD(clash.to)})`, "warn");
    addTeacherLeave(
      {
        teacherId: tid,
        type,
        from,
        to,
        reason: reason.trim(),
        status: byAdmin ? "Approved" : "Pending",
        paid: byAdmin ? paid === "Paid" : true,
        remarks: byAdmin ? "Recorded by admin" : "",
        by: byAdmin ? "admin" : "teacher",
      },
      who
    );
    toast(byAdmin ? "Leave recorded" : "Leave request sent to the admin");
    setReason("");
    onDone();
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {byAdmin && (
          <Field label="Teacher" required className="sm:col-span-2">
            <select className="field" value={tid} onChange={(e) => setTid(e.target.value)}>
              <option value="">Select a teacher…</option>
              {s.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Leave type" className="sm:col-span-2" group>
          <Toggle options={TEACHER_LEAVE_TYPES} value={type} onChange={setType} />
        </Field>
        <Field label="From">
          <DateInput className="field"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (to < e.target.value) setTo(e.target.value);
            }}
          />
        </Field>
        <Field label="To">
          <DateInput className="field" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field label="Reason" required className="sm:col-span-2">
          <textarea className="field resize-y" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Fever, family function, travel…" />
        </Field>
        {byAdmin && (
          <Field label="Salary treatment" group className="sm:col-span-2">
            <Toggle options={["Paid", "Unpaid"]} value={paid} onChange={setPaid} />
          </Field>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Btn onClick={submit}>{byAdmin ? "Record leave" : "Send request"}</Btn>
        {days > 0 && (
          <span className="text-sm text-muted">
            {days} day{days > 1 ? "s" : ""} · {fmtD(from)}
            {days > 1 ? ` → ${fmtD(to)}` : ""}
          </span>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Approve / decline dialog                                           */
/* ------------------------------------------------------------------ */
function DecideDialog({ l, mode, who, onClose }: { l: TeacherLeave; mode: "approve" | "decline"; who: string; onClose: () => void }) {
  const s = useDb();
  const days = leaveDays(l);
  const used = paidLeaveUsed(s, l.teacherId, l.from.slice(0, 4));
  const quota = s.settings.leaveQuota;
  const over = used + days > quota;
  const [paid, setPaid] = useState(over ? "Unpaid" : "Paid");
  const [remarks, setRemarks] = useState("");

  const confirm = () => {
    if (mode === "decline" && !remarks.trim()) return toast("Please write a reason for declining", "warn");
    decideTeacherLeave(l.id, mode === "approve" ? "Approved" : "Declined", paid === "Paid", remarks.trim(), who);
    toast(mode === "approve" ? "Leave approved" : "Leave declined");
    onClose();
  };

  return (
    <Modal
      title={`${mode === "approve" ? "Approve" : "Decline"} leave — ${teacherName(s, l.teacherId)}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn variant={mode === "approve" ? "solid" : "danger"} onClick={confirm}>
            {mode === "approve" ? "Approve leave" : "Decline leave"}
          </Btn>
        </>
      }
    >
      <p className="text-sm leading-7 text-muted">
        <span className="font-medium text-ink">{l.type}</span> · {fmtD(l.from)}
        {l.to !== l.from ? ` → ${fmtD(l.to)}` : ""} · <span className="font-medium text-ink">{days} day{days > 1 ? "s" : ""}</span>
        <br />
        Reason: {l.reason}
      </p>
      {mode === "approve" && (
        <div className="mt-4 space-y-3">
          <Field label="Salary treatment" group>
            <Toggle options={["Paid", "Unpaid"]} value={paid} onChange={setPaid} />
          </Field>
          <p className={`border-l-2 px-3 py-2 text-xs leading-6 ${over ? "border-[#b9704f] bg-[#f8ece3] text-[#9a5a3a]" : "border-gold bg-cream text-muted"}`}>
            Paid leave used this year: {used} of {quota} days.{" "}
            {over ? `This leave would exceed the quota, so “Unpaid” is suggested (salary is deducted for unpaid days).` : `${quota - used} paid day(s) remain.`}
          </p>
        </div>
      )}
      <Field label={mode === "decline" ? "Reason for declining (required)" : "Remarks (optional)"} className="mt-4">
        <textarea className="field resize-y" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
      </Field>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */
function LeavesPage({ who, mode }: PageProps & { mode: "teacher" | "student" }) {
  const s = useDb();
  const today = todayStr();
  const ym = today.slice(0, 7);
  const year = today.slice(0, 4);
  const [tab, setTab] = useState(() => (mode === "student" ? "student" : "requests"));
  const [decide, setDecide] = useState<{ l: TeacherLeave; mode: "approve" | "decline" } | null>(null);
  const [record, setRecord] = useState(false);
  const [tFilter, setTFilter] = useState("all");
  const [stFilter, setStFilter] = useState("all");
  const [by, setBy] = useState("all");
  const [state, setState] = useState("all");
  const [q, setQ] = useState("");

  const pending = s.teacherLeaves.filter((l) => l.status === "Pending");
  const records = s.teacherLeaves
    .filter((l) => (tFilter === "all" || l.teacherId === tFilter) && (stFilter === "all" || l.status === stFilter))
    .sort((a, b) => b.from.localeCompare(a.from));
  const teachersOnLeave = s.teachers.filter((t) => t.status === "Active" && teacherOnLeave(s, t.id, today));

  const sState = (l: { from: string; to: string }) => (l.to < today ? "Completed" : l.from > today ? "Upcoming" : "Ongoing");
  const studentLeaves = s.leaves
    .filter((l) => {
      const st = s.students.find((x) => x.id === l.studentId);
      return (
        (by === "all" || l.by === by) &&
        (state === "all" || sState(l) === state) &&
        `${st?.name ?? ""} ${l.reason}`.toLowerCase().includes(q.toLowerCase())
      );
    })
    .sort((a, b) => b.from.localeCompare(a.from));
  const studentsOnLeave = s.students.filter((st) => st.status === "Active" && leaveCovers(s.leaves, st.id, today)).length;
  const givenThisMonth = s.leaves.filter((l) => l.from.startsWith(ym)).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {mode === "teacher" && <Stat label="Teacher requests" value={pending.length} sub="waiting for your decision" tone={pending.length ? "gold" : "sage"} onClick={() => setTab("requests")} />}
        {mode === "teacher" && <Stat label="Teachers on leave today" value={teachersOnLeave.length} sub={teachersOnLeave.map((t) => t.name).join(", ") || "everyone is present"} tone="gold" />}
        {mode === "teacher" && <Stat label="Approved this month" value={s.teacherLeaves.filter((l) => l.status === "Approved" && l.from.startsWith(ym)).length} sub={`${s.teacherLeaves.length} records in total`} />}
        {mode === "teacher" && <Stat label="Unpaid leave days this year" value={s.teacherLeaves.filter((l) => l.status === "Approved" && !l.paid && l.from.startsWith(year)).reduce((a, l) => a + leaveDays(l), 0)} sub="deducted from salary" tone="clay" />}
        {mode === "student" && <Stat label="Students on leave today" value={studentsOnLeave} sub="given by teachers / admin" onClick={() => setTab("student")} />}
        {mode === "student" && <Stat label="Student leaves this month" value={givenThisMonth} sub={`${s.leaves.length} in total`} />}
        {mode === "student" && <Stat label="Ongoing right now" value={s.leaves.filter((l) => sState(l) === "Ongoing").length} sub="leave periods running today" tone="gold" />}
        {mode === "student" && <Stat label="Upcoming leaves" value={s.leaves.filter((l) => sState(l) === "Upcoming").length} sub="planned for later" />}
      </div>

      <Panel flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Seg
            value={tab}
            onChange={setTab}
            items={
              mode === "teacher"
                ? [
                    { id: "requests", label: "Leave requests", count: pending.length },
                    { id: "records", label: "Leave records & balance", count: s.teacherLeaves.length },
                  ]
                : [
                    { id: "student", label: "Leaves given", count: s.leaves.length },
                    { id: "give", label: "Give / record a leave" },
                  ]
            }
          />
          {mode === "teacher" && <Btn onClick={() => setRecord(true)}>+ Record leave for a teacher</Btn>}
        </div>

        {/* ---------------- requests ---------------- */}
        {tab === "requests" &&
          (pending.length === 0 ? (
            <Empty text="No leave requests waiting. When a teacher sends a request from their login, it appears here for approval." />
          ) : (
            <ul className="divide-y divide-line">
              {pending.map((l) => {
                const t = s.teachers.find((x) => x.id === l.teacherId);
                const n = studentsOf(s, l.teacherId).length;
                const used = paidLeaveUsed(s, l.teacherId, l.from.slice(0, 4));
                return (
                  <li key={l.id} className="flex flex-wrap items-start gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1 basis-72">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-display text-2xl text-ink">{t?.name ?? "Teacher"}</p>
                        <Badge tone="gold">{l.type}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-ink">
                        {fmtD(l.from)}
                        {l.to !== l.from ? ` → ${fmtD(l.to)}` : ""} · <span className="font-semibold">{leaveDays(l)} day{leaveDays(l) > 1 ? "s" : ""}</span>
                      </p>
                      <p className="mt-1 text-sm leading-6 text-muted">“{l.reason}”</p>
                      <p className="mt-2 text-xs text-muted">
                        Requested {fmtDT(l.requestedAt)} · {n} student{n === 1 ? "" : "s"} in class · paid leave used {used} / {s.settings.leaveQuota} days
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Btn onClick={() => setDecide({ l, mode: "approve" })}>Approve</Btn>
                      <Btn variant="danger" onClick={() => setDecide({ l, mode: "decline" })}>
                        Decline
                      </Btn>
                    </div>
                  </li>
                );
              })}
            </ul>
          ))}

        {/* ---------------- records ---------------- */}
        {tab === "records" && (
          <div>
            <div className="border-b border-line bg-cream/40">
              <p className="px-5 pt-4 eyebrow">Leave balance · {year}</p>
              <TableWrap min={640}>
                <thead>
                  <tr>
                    <th className={th}>Teacher</th>
                    <th className={th}>Paid leave used</th>
                    <th className={th}>Remaining</th>
                    <th className={th}>Unpaid days</th>
                    <th className={th}>Pending</th>
                  </tr>
                </thead>
                <tbody>
                  {s.teachers.map((t) => {
                    const used = paidLeaveUsed(s, t.id, year);
                    const unpaid = s.teacherLeaves.filter((l) => l.teacherId === t.id && l.status === "Approved" && !l.paid && l.from.startsWith(year)).reduce((a, l) => a + leaveDays(l), 0);
                    const pend = s.teacherLeaves.filter((l) => l.teacherId === t.id && l.status === "Pending").length;
                    const left = s.settings.leaveQuota - used;
                    return (
                      <tr key={t.id}>
                        <td className={`${td} font-medium`}>{t.name}</td>
                        <td className={td}>
                          {used} / {s.settings.leaveQuota}
                        </td>
                        <td className={td}>
                          <Badge tone={left < 0 ? "clay" : left <= 2 ? "gold" : "sage"}>{left} day{Math.abs(left) === 1 ? "" : "s"}</Badge>
                        </td>
                        <td className={td}>{unpaid}</td>
                        <td className={td}>{pend || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            </div>
            <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
              <select className="field !w-auto" value={tFilter} onChange={(e) => setTFilter(e.target.value)}>
                <option value="all">All teachers</option>
                {s.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select className="field !w-auto" value={stFilter} onChange={(e) => setStFilter(e.target.value)}>
                <option value="all">All statuses</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Declined</option>
              </select>
            </div>
            {records.length === 0 ? (
              <Empty text="No leave records for this filter." />
            ) : (
              <TableWrap min={900}>
                <thead>
                  <tr>
                    <th className={th}>Teacher</th>
                    <th className={th}>Leave</th>
                    <th className={th}>Days</th>
                    <th className={th}>Pay</th>
                    <th className={th}>Status</th>
                    <th className={th}>Remarks</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {records.map((l) => (
                    <tr key={l.id} className="transition hover:bg-cream/50">
                      <td className={td}>
                        <p className="font-medium">{teacherName(s, l.teacherId)}</p>
                        <p className="text-xs text-muted">{l.by === "admin" ? "Recorded by admin" : `Requested ${fmtD(l.requestedAt)}`}</p>
                      </td>
                      <td className={td}>
                        <p>{l.type}</p>
                        <p className="text-xs text-muted">
                          {fmtD(l.from)}
                          {l.to !== l.from ? ` → ${fmtD(l.to)}` : ""}
                        </p>
                        <p className="max-w-[240px] truncate text-xs text-muted">{l.reason}</p>
                      </td>
                      <td className={td}>{leaveDays(l)}</td>
                      <td className={td}>{l.status === "Approved" ? <Badge tone={l.paid ? "sage" : "clay"}>{l.paid ? "Paid" : "Unpaid"}</Badge> : <span className="text-muted">—</span>}</td>
                      <td className={td}>
                        <Badge tone={statusTone(l.status)}>{l.status}</Badge>
                        {l.decidedAt && <p className="mt-1 text-xs text-muted">{fmtD(l.decidedAt)}</p>}
                      </td>
                      <td className={`${td} max-w-[200px] text-xs text-muted`}>{l.remarks || "—"}</td>
                      <td className={`${td} text-right`}>
                        <div className="flex flex-wrap justify-end gap-2">
                          {l.status === "Pending" ? (
                            <>
                              <Btn size="sm" onClick={() => setDecide({ l, mode: "approve" })}>
                                Approve
                              </Btn>
                              <Btn size="sm" variant="danger" onClick={() => setDecide({ l, mode: "decline" })}>
                                Decline
                              </Btn>
                            </>
                          ) : (
                            <Btn size="sm" variant="line" onClick={() => decideTeacherLeave(l.id, "Pending", l.paid, "", who)}>
                              Re-open
                            </Btn>
                          )}
                          <Btn
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (window.confirm("Delete this leave record?")) deleteTeacherLeave(l.id, who);
                            }}
                          >
                            Delete
                          </Btn>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}

        {tab === "give" && <LeavePanel students={activeStudents(s)} byId="admin" byName={who} isAdmin />}

        {/* ---------------- student leaves ---------------- */}
        {tab === "student" && (
          <div>
            <div className="border-b border-line bg-cream/40">
              <p className="px-5 pt-4 eyebrow">Leaves given — teacher-wise</p>
              <TableWrap min={640}>
                <thead>
                  <tr>
                    <th className={th}>Given by</th>
                    <th className={th}>Total leaves</th>
                    <th className={th}>This month</th>
                    <th className={th}>Students on leave now</th>
                  </tr>
                </thead>
                <tbody>
                  {[{ id: "admin", name: "Admin" }, ...s.teachers.map((t) => ({ id: t.id, name: t.name }))].map((g) => {
                    const mine = s.leaves.filter((l) => l.by === g.id);
                    return (
                      <tr key={g.id}>
                        <td className={`${td} font-medium`}>{g.name}</td>
                        <td className={td}>{mine.length}</td>
                        <td className={td}>{mine.filter((l) => l.from.startsWith(ym)).length}</td>
                        <td className={td}>{mine.filter((l) => sState(l) === "Ongoing").length}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
              <select className="field !w-auto" value={by} onChange={(e) => setBy(e.target.value)}>
                <option value="all">Given by — everyone</option>
                <option value="admin">Admin</option>
                {s.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select className="field !w-auto" value={state} onChange={(e) => setState(e.target.value)}>
                <option value="all">All</option>
                <option>Ongoing</option>
                <option>Upcoming</option>
                <option>Completed</option>
              </select>
              <div className="ml-auto">
                <SearchBox value={q} onChange={setQ} placeholder="Search student or reason…" />
              </div>
            </div>
            {studentLeaves.length === 0 ? (
              <Empty text="No student leave records for this filter. Leaves recorded by teachers appear here automatically." />
            ) : (
              <TableWrap min={900}>
                <thead>
                  <tr>
                    <th className={th}>Student</th>
                    <th className={th}>Leave</th>
                    <th className={th}>Reason</th>
                    <th className={th}>Given by</th>
                    <th className={th}>Status</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {studentLeaves.map((l) => {
                    const st = s.students.find((x) => x.id === l.studentId);
                    const stt = sState(l);
                    return (
                      <tr key={l.id} className="transition hover:bg-cream/50">
                        <td className={td}>
                          <p className="font-medium">{st?.name ?? "—"}</p>
                          <p className="text-xs text-muted">Class teacher: {st ? teacherName(s, st.teacherId) : "—"}</p>
                        </td>
                        <td className={td}>
                          {fmtD(l.from)}
                          {l.to !== l.from ? ` → ${fmtD(l.to)}` : ""}
                          <p className="text-xs text-muted">{daysBetween(l.from, l.to) + 1} day(s)</p>
                        </td>
                        <td className={td}>{l.reason}</td>
                        <td className={td}>
                          <Badge tone={l.by === "admin" ? "sage" : "gold"}>{whoName(s, l.by)}</Badge>
                          <p className="mt-1 text-xs text-muted">{fmtDT(l.at)}</p>
                        </td>
                        <td className={td}>
                          <Badge tone={stt === "Ongoing" ? "gold" : stt === "Upcoming" ? "sage" : "muted"}>{stt}</Badge>
                        </td>
                        <td className={`${td} text-right`}>
                          <Btn
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (window.confirm("Delete this leave record?"))
                                update(
                                  (c) => {
                                    c.leaves = c.leaves.filter((x) => x.id !== l.id);
                                  },
                                  who,
                                  `Deleted student leave of ${st?.name ?? "a student"}`
                                );
                            }}
                          >
                            Delete
                          </Btn>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}
      </Panel>

      {decide && <DecideDialog key={decide.l.id + decide.mode} l={decide.l} mode={decide.mode} who={who} onClose={() => setDecide(null)} />}
      {record && (
        <Modal title="Record leave for a teacher" onClose={() => setRecord(false)}>
          <TeacherLeaveForm byAdmin who={who} onDone={() => setRecord(false)} />
        </Modal>
      )}
    </div>
  );
}

/** Admin page: teachers' own leave — requests, approval, balance, salary effect. */
export function TeacherLeavePage(props: PageProps) {
  return <LeavesPage {...props} mode="teacher" />;
}

/** Admin page: leaves that teachers / admin gave to students. */
export function StudentLeavePage(props: PageProps) {
  return <LeavesPage {...props} mode="student" />;
}
