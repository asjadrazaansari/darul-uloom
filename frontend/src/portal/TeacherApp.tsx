import { useState } from "react";
import { Logo } from "../logos";
import { ORG } from "../content";
import { Avatar, Badge, Btn, Empty, Panel, Seg, Stat, TableWrap, td, th, toast, type Tone } from "./ui";
import { DailyAttendance, LeavePanel } from "./Attendance";
import { TeacherLeaveForm } from "./Leaves";
import { PayslipModal } from "./Payroll";
import {
  deleteTeacherLeave,
  fmtD,
  fmtDT,
  leaveCovers,
  leaveDays,
  money,
  monthLabel,
  paidLeaveUsed,
  roomName,
  studentsOf,
  teacherOnLeave,
  todayStr,
  useDb,
  type SalaryRec,
  type Session,
} from "./db";

const tone = (s: string): Tone => (s === "Approved" ? "sage" : s === "Declined" ? "clay" : "gold");

export default function TeacherApp({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const s = useDb();
  const [tab, setTab] = useState("attendance");
  const [slip, setSlip] = useState<SalaryRec | null>(null);
  const me = s.teachers.find((t) => t.id === session.id);
  const mine = studentsOf(s, session.id);
  const t = todayStr();
  const ym = t.slice(0, 7);
  const taken = s.attendance.filter((a) => a.date === t && mine.some((m) => m.id === a.studentId)).length;
  const onLeave = mine.filter((m) => leaveCovers(s.leaves, m.id, t)).length;
  const myLeaves = s.teacherLeaves.filter((l) => l.teacherId === session.id).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const pending = myLeaves.filter((l) => l.status === "Pending").length;
  const used = paidLeaveUsed(s, session.id, t.slice(0, 4));
  const left = s.settings.leaveQuota - used;
  const myPay = s.salaries.filter((r) => r.teacherId === session.id).sort((a, b) => b.month.localeCompare(a.month));
  const away = teacherOnLeave(s, session.id, t);

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <Logo kind="darul" className="h-11 w-11 shrink-0" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-display text-xl text-ink">{session.name}</p>
            <p className="truncate text-[10px] uppercase tracking-[0.2em] text-sage">Teacher portal · {ORG.name}</p>
          </div>
          <button onClick={onLogout} className="border border-line px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-muted transition hover:border-gold">
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        {away && (
          <p className="border-l-2 border-gold bg-paper px-4 py-3 text-sm text-muted">
            You are on approved <span className="font-semibold text-ink">{away.type}</span> until {fmtD(away.to)}.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="My students" value={mine.length} sub={me?.subject || "Assigned by admin"} />
          <Stat label="Today's attendance" value={`${taken}/${mine.length}`} sub={taken >= mine.length && mine.length ? "Completed" : "Not completed"} tone={taken >= mine.length && mine.length ? "sage" : "gold"} />
          <Stat label="Students on leave" value={onLeave} sub={fmtD(t)} tone="gold" />
          <Stat label="My paid leave left" value={left} sub={`of ${s.settings.leaveQuota} days this year`} tone={left <= 2 ? "clay" : "sage"} />
        </div>

        <Panel flush>
          <div className="border-b border-line px-5 py-3">
            <Seg
              value={tab}
              onChange={setTab}
              items={[
                { id: "attendance", label: "Attendance" },
                { id: "leave", label: "Student leave" },
                { id: "myleave", label: "My leave", count: pending || undefined },
                { id: "pay", label: "My pay" },
                { id: "students", label: "My students" },
              ]}
            />
          </div>

          {tab === "attendance" && <DailyAttendance students={mine} byId={session.id} byName={session.name} />}
          {tab === "leave" && <LeavePanel students={mine} byId={session.id} byName={session.name} isAdmin={false} />}

          {tab === "myleave" && (
            <div className="grid gap-0 lg:grid-cols-[1fr_1.2fr]">
              <div className="border-b border-line p-5 lg:border-b-0 lg:border-r">
                <p className="eyebrow">Request leave</p>
                <p className="mb-4 mt-1 text-sm text-muted">Your request goes to the admin for approval.</p>
                <TeacherLeaveForm teacherId={session.id} byAdmin={false} who={session.name} onDone={() => undefined} />
              </div>
              <div>
                <p className="border-b border-line bg-cream/60 px-5 py-3 font-display text-xl text-ink">My leave requests</p>
                {myLeaves.length === 0 ? (
                  <Empty text="You have not requested any leave yet." />
                ) : (
                  <ul className="divide-y divide-line">
                    {myLeaves.map((l) => (
                      <li key={l.id} className="px-5 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-medium text-ink">
                            {l.type} · {leaveDays(l)} day{leaveDays(l) > 1 ? "s" : ""}
                          </p>
                          <div className="flex items-center gap-2">
                            {l.status === "Approved" && <Badge tone={l.paid ? "sage" : "clay"}>{l.paid ? "Paid" : "Unpaid"}</Badge>}
                            <Badge tone={tone(l.status)}>{l.status}</Badge>
                          </div>
                        </div>
                        <p className="text-xs text-muted">
                          {fmtD(l.from)}
                          {l.to !== l.from ? ` → ${fmtD(l.to)}` : ""} · requested {fmtDT(l.requestedAt)}
                        </p>
                        <p className="mt-1 text-sm text-muted">“{l.reason}”</p>
                        {l.remarks && l.by === "teacher" && (
                          <p className="mt-1 border-l-2 border-gold bg-cream px-3 py-1.5 text-xs text-muted">
                            <span className="font-semibold text-ink">Admin:</span> {l.remarks}
                          </p>
                        )}
                        {l.status === "Pending" && (
                          <div className="mt-2">
                            <Btn
                              size="sm"
                              variant="line"
                              onClick={() => {
                                deleteTeacherLeave(l.id, session.name);
                                toast("Request cancelled");
                              }}
                            >
                              Cancel request
                            </Btn>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          {tab === "pay" &&
            (myPay.length === 0 ? (
              <Empty text={`No salary has been recorded yet. Your monthly salary is ${me?.salary ? money(me.salary) : "not set"}.`} />
            ) : (
              <div>
                <p className="border-b border-line bg-cream/50 px-5 py-3 text-sm text-muted">
                  Monthly salary: <span className="font-semibold text-ink">{money(me?.salary || 0)}</span> · {monthLabel(ym)}:{" "}
                  {myPay.some((r) => r.month === ym) ? <Badge tone="sage">Paid</Badge> : <Badge tone="gold">Not paid yet</Badge>}
                </p>
                <TableWrap min={640}>
                  <thead>
                    <tr>
                      <th className={th}>Month</th>
                      <th className={th}>Basic</th>
                      <th className={th}>Deductions</th>
                      <th className={th}>Bonus</th>
                      <th className={th}>Net paid</th>
                      <th className={th}>Paid on</th>
                      <th className={th} />
                    </tr>
                  </thead>
                  <tbody>
                    {myPay.map((r) => (
                      <tr key={r.id}>
                        <td className={`${td} font-medium`}>{monthLabel(r.month)}</td>
                        <td className={td}>{money(r.base)}</td>
                        <td className={td}>{r.leaveDeduction + r.otherDeduction ? money(r.leaveDeduction + r.otherDeduction) : "—"}</td>
                        <td className={td}>{r.bonus ? money(r.bonus) : "—"}</td>
                        <td className={`${td} font-display text-xl text-sage-deep`}>{money(r.net)}</td>
                        <td className={`${td} text-xs text-muted`}>
                          {fmtD(r.paidOn)}
                          <br />
                          {r.mode}
                        </td>
                        <td className={`${td} text-right`}>
                          <Btn size="sm" variant="line" onClick={() => setSlip(r)}>
                            Slip
                          </Btn>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
              </div>
            ))}

          {tab === "students" &&
            (mine.length === 0 ? (
              <Empty text="No students have been assigned to you yet. Please contact the admin." />
            ) : (
              <ul className="divide-y divide-line">
                {mine.map((st) => {
                  const r = s.attendance.filter((a) => a.studentId === st.id && a.date.startsWith(ym));
                  const P = r.filter((a) => a.status === "P").length;
                  const A = r.filter((a) => a.status === "A").length;
                  const pct = P + A ? Math.round((P / (P + A)) * 100) : null;
                  return (
                    <li key={st.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                      <Avatar name={st.name} photo={st.photo} size={42} />
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="font-medium text-ink">{st.name}</p>
                        <p className="text-xs text-muted">
                          {st.id} · {st.program}
                        </p>
                        <p className="text-xs text-muted">
                          Father: {st.fatherName || "—"} · {st.mobile || "no mobile"}
                        </p>
                      </div>
                      <div className="text-right text-xs text-muted">
                        <p>{st.hostel ? `Hostel: ${roomName(s, st.roomId)}` : "Day scholar"}</p>
                        <p className="mt-1">
                          This month: {pct === null ? "—" : <Badge tone={pct >= 75 ? "sage" : "clay"}>{pct}%</Badge>}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ))}
        </Panel>
      </main>

      {slip && me && <PayslipModal t={me} r={slip} onClose={() => setSlip(null)} />}
    </div>
  );
}
