import { useEffect, useState } from "react";
import { SERVER, api } from "../api/client";
import { Logo } from "../logos";
import NotificationBell from "./NotificationBell";
import { fmtSize } from "../admission/data";
import { FileViewer } from "./viewer";
import { ORG } from "../content";
import { Avatar, Badge, Btn, Empty, Panel, Seg, Stat, TableWrap, td, th, toast, type Tone } from "./ui";
import { DailyAttendance, LeavePanel, SubjectAttendance } from "./Attendance";
import { dayCounts, emptyAttendance, monthCounts } from "./attendanceStore";
import { TeacherLeaveForm } from "./Leaves";
import { ActionSheet, BottomNav, type NavItem, type SheetItem } from "./MobileNav";
import { buildCsv, downloadText } from "./boxIO";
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
  TEACHER_REQUIRED,
  studentsOf,
  subjectsOfTeacher,
  subjectTeaching,
  teacherOnLeave,
  todayStr,
  useDb,
  type AccessInfo,
  type SalaryRec,
  type Session,
} from "./db";

const tone = (s: string): Tone => (s === "Approved" ? "sage" : s === "Declined" ? "clay" : "gold");

export default function TeacherApp({ session, onLogout, onOpenAdmin }: { session: Session; onLogout: () => void; onOpenAdmin?: (g: AccessInfo[], page?: string) => void }) {
  const s = useDb();
  // sections of the admin portal the admin has given this person (usually none)
  const [extra, setExtra] = useState<AccessInfo[]>([]);
  useEffect(() => {
    if (!SERVER) return undefined;
    let alive = true;
    const load = () =>
      api<AccessInfo[]>("GET", "/api/auth/my-access")
        .then((g) => {
          if (alive) setExtra(g);
        })
        .catch(() => undefined);
    load();
    // every minute: picks up access the admin gives (or takes back) while this page stays open
    const timer = window.setInterval(load, 60_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [session.id]);
  const [tab, setTab] = useState("attendance");
  const [sheet, setSheet] = useState<null | "actions" | "more">(null);
  const [slip, setSlip] = useState<SalaryRec | null>(null);
  const [view, setView] = useState<{ key: string; name: string; type: string } | null>(null);
  const me = s.teachers.find((t) => t.id === session.id);
  const mine = studentsOf(s, session.id);
  const mySubjects = subjectsOfTeacher(s, session.id);
  const t = todayStr();
  // subject groups (one subject + its students) whose attendance is not finished today
  const subjectsPending = subjectTeaching(s, session.id).filter((r) => dayCounts(s.subjectAtt[r.subject] ?? emptyAttendance(), t, r.students.map((x) => x.id)).days < r.students.length).length;
  const ym = t.slice(0, 7);
  const taken = dayCounts(s.attendance, t, mine.map((m) => m.id)).days;
  const onLeave = mine.filter((m) => leaveCovers(s.leaves, m.id, t)).length;
  const myLeaves = s.teacherLeaves.filter((l) => l.teacherId === session.id).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const pending = myLeaves.filter((l) => l.status === "Pending").length;
  const used = paidLeaveUsed(s, session.id, t.slice(0, 4));
  const left = s.settings.leaveQuota - used;
  const myPay = s.salaries.filter((r) => r.teacherId === session.id).sort((a, b) => b.month.localeCompare(a.month));
  const away = teacherOnLeave(s, session.id, t);
  const myDocs = [...(me?.docs ?? [])].sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  /** CSV of this teacher's students (no Aadhaar / private notes) with this month's attendance. */
  const downloadStudents = () => {
    const rows = mine.map((st, i) => {
      const { P, A } = monthCounts(s.attendance, st.id, ym);
      return [i + 1, st.id, st.name, st.fatherName || "", st.mobile || "", st.program, st.hostel ? `Hostel: ${roomName(s, st.roomId)}` : "Day scholar", st.address || "", P, A, P + A ? `${Math.round((P / (P + A)) * 100)}%` : ""];
    });
    downloadText(
      `my-students-${t}.csv`,
      buildCsv([["#", "Student ID", "Name", "Father's Name", "Mobile", "Programme", "Hostel / Day scholar", "Address", `Present (${monthLabel(ym)})`, `Absent (${monthLabel(ym)})`, "Attendance %"], ...rows])
    );
    toast("Student list downloaded");
  };
  const missingDocs = TEACHER_REQUIRED.filter((l) => !myDocs.some((d) => d.label === l));
  const openTab = (id: string) => {
    setTab(id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const navItem = (id: string, label: string, icon: string, badge?: number): NavItem => ({ id, label, icon, badge, active: tab === id, onClick: () => openTab(id) });
  const actionItems: SheetItem[] = [
    { id: "a-leave", label: "Request leave", sub: "Goes to the admin", icon: "leaves", onClick: () => openTab("myleave") },
    { id: "a-sleave", label: "Student leave", sub: "Give a student leave", icon: "studentLeaves", onClick: () => openTab("leave") },
    ...(mySubjects.length ? [{ id: "a-subj", label: "Subject attendance", icon: "attendance", badge: subjectsPending || undefined, onClick: () => openTab("subjects") }] : []),
    ...(mine.length ? [{ id: "a-dl", label: "Download list", sub: "My students (CSV)", icon: "docs", onClick: downloadStudents }] : []),
  ];
  const moreItems: SheetItem[] = [
    { id: "m-att", label: "Attendance", icon: "attendance", onClick: () => openTab("attendance") },
    ...(mySubjects.length ? [{ id: "m-subj", label: "Subject attendance", icon: "attendance", badge: subjectsPending || undefined, onClick: () => openTab("subjects") }] : []),
    { id: "m-leave", label: "Student leave", icon: "studentLeaves", onClick: () => openTab("leave") },
    { id: "m-my", label: "My leave", icon: "leaves", badge: pending || undefined, onClick: () => openTab("myleave") },
    { id: "m-pay", label: "My pay", icon: "payroll", onClick: () => openTab("pay") },
    { id: "m-docs", label: "My documents", icon: "docs", badge: missingDocs.length || undefined, onClick: () => openTab("docs") },
    { id: "m-st", label: "My students", icon: "students", onClick: () => openTab("students") },
    ...(extra.length > 0 && onOpenAdmin ? [{ id: "m-admin", label: "Admin screens", sub: "Extra access", icon: "dashboard", onClick: () => onOpenAdmin(extra) }] : []),
  ];

  return (
    <div className="min-h-screen bg-cream">
      <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2.5 px-3 py-2.5 sm:gap-4 sm:px-4 sm:py-3">
          <Logo kind="darul" className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate font-display text-base text-ink sm:text-xl">{session.name}</p>
            <p className="truncate text-[9px] uppercase tracking-[0.16em] text-sage sm:text-[10px] sm:tracking-[0.2em]">Teacher portal<span className="max-sm:hidden"> · {ORG.name}</span></p>
          </div>
          {/* bell: only for staff who were given a section (new application / Dawat / Sadqa Box requests of that section) */}
          {extra.length > 0 && onOpenAdmin && <NotificationBell userKey={session.id} onOpen={(pg) => onOpenAdmin(extra, pg)} />}
          <button onClick={onLogout} className="shrink-0 border border-line px-2.5 py-1.5 text-[10px] uppercase tracking-[0.12em] text-muted transition hover:border-gold sm:px-4 sm:py-2 sm:text-[11px] sm:tracking-[0.18em]">
            Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-4 px-3.5 py-4 pb-28 sm:space-y-6 sm:px-4 sm:py-6 sm:pb-28 lg:pb-6">
        {extra.length > 0 && onOpenAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-gold/60 bg-paper px-4 py-3 sm:gap-4 sm:px-5 sm:py-4">
            <div className="min-w-0">
              <p className="eyebrow">Extra access from the admin</p>
              <p className="mt-1 text-sm text-ink">
                {extra.map((g) => g.moduleLabel + (g.readOnly ? " (view only)" : "")).join(" · ")}
              </p>
              <p className="mt-1 text-xs text-muted">
                {extra.every((g) => g.expiresAt)
                  ? `Until ${new Date(extra.map((g) => g.expiresAt as string).sort().slice(-1)[0]).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
                  : "Until the admin removes it"}
              </p>
            </div>
            <Btn onClick={() => onOpenAdmin(extra)}>Open admin screens</Btn>
          </div>
        )}
        {away && (
          <p className="border-l-2 border-gold bg-paper px-4 py-3 text-sm text-muted">
            You are on approved <span className="font-semibold text-ink">{away.type}</span> until {fmtD(away.to)}.
          </p>
        )}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-4">
          <Stat label="My students" value={mine.length} sub={me?.subject || "Assigned by admin"} />
          <Stat label="Today's attendance" value={`${taken}/${mine.length}`} sub={taken >= mine.length && mine.length ? "Completed" : "Not completed"} tone={taken >= mine.length && mine.length ? "sage" : "gold"} />
          <Stat label="Students on leave" value={onLeave} sub={fmtD(t)} tone="gold" />
          <Stat label="My paid leave left" value={left} sub={`of ${s.settings.leaveQuota} days this year`} tone={left <= 2 ? "clay" : "sage"} />
        </div>

        <Panel flush>
          <div className="border-b border-line px-4 sm:px-5 py-3">
            <Seg
              value={tab}
              onChange={setTab}
              items={[
                { id: "attendance", label: "Attendance" },
                ...(mySubjects.length ? [{ id: "subjects", label: "Subject attendance", count: subjectsPending || undefined }] : []),
                { id: "leave", label: "Student leave" },
                { id: "myleave", label: "My leave", count: pending || undefined },
                { id: "pay", label: "My pay" },
                { id: "docs", label: "My documents", count: missingDocs.length || undefined },
                { id: "students", label: "My students" },
              ]}
            />
          </div>

          {tab === "attendance" && <DailyAttendance students={mine} byId={session.id} byName={session.name} />}
          {tab === "subjects" && <SubjectAttendance teacherId={session.id} byId={session.id} byName={session.name} />}
          {tab === "leave" && <LeavePanel students={mine} byId={session.id} byName={session.name} isAdmin={false} />}

          {tab === "myleave" && (
            <div className="grid gap-0 lg:grid-cols-[1fr_1.2fr]">
              <div className="border-b border-line p-4 sm:p-5 lg:border-b-0 lg:border-r">
                <p className="eyebrow">Request leave</p>
                <p className="mb-4 mt-1 text-sm text-muted">Your request goes to the admin for approval.</p>
                <TeacherLeaveForm teacherId={session.id} byAdmin={false} who={session.name} onDone={() => undefined} />
              </div>
              <div>
                <p className="border-b border-line bg-cream/60 px-4 sm:px-5 py-3 font-display text-xl text-ink">My leave requests</p>
                {myLeaves.length === 0 ? (
                  <Empty text="You have not requested any leave yet." />
                ) : (
                  <ul className="divide-y divide-line">
                    {myLeaves.map((l) => (
                      <li key={l.id} className="px-4 sm:px-5 py-3">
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
                <p className="border-b border-line bg-cream/50 px-4 sm:px-5 py-3 text-sm text-muted">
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

          {tab === "docs" && (
            <div>
              <div className="grid gap-2 border-b border-line p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-4">
                {TEACHER_REQUIRED.map((l) => {
                  const ok = myDocs.some((d) => d.label === l);
                  return (
                    <div key={l} className={`border px-3 py-2 text-xs ${ok ? "border-sage bg-sage/10 text-sage-deep" : "border-[#e3c3ad] bg-[#f8ece3] text-[#9a5a3a]"}`}>
                      {ok ? "✓" : "○"} {l}
                    </div>
                  );
                })}
              </div>
              {missingDocs.length > 0 && (
                <p className="border-b border-line bg-cream/50 px-4 sm:px-5 py-3 text-sm text-muted">
                  Please give the admin the missing document{missingDocs.length > 1 ? "s" : ""}: {missingDocs.join(", ")}.
                </p>
              )}
              {myDocs.length === 0 ? (
                <Empty text="No documents have been uploaded for you yet. Please contact the admin." />
              ) : (
                <ul className="divide-y divide-line">
                  {myDocs.map((d) => (
                    <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3">
                      <div className="min-w-0 flex-1 basis-48">
                        <p className="text-sm font-medium text-ink">{d.label}</p>
                        <p className="truncate text-xs text-muted">
                          {d.name} · {fmtSize(d.size)} · {fmtD(d.addedAt)}
                        </p>
                      </div>
                      <Btn size="sm" variant="line" onClick={() => setView({ key: `teacher:${session.id}:${d.id}`, name: d.name, type: d.type })}>
                        View
                      </Btn>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === "students" &&
            (mine.length === 0 ? (
              <Empty text="No students have been assigned to you yet. Please contact the admin." />
            ) : (
              <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-cream/50 px-4 sm:px-5 py-3">
                <p className="text-sm text-muted">{mine.length} student{mine.length > 1 ? "s" : ""} assigned to you</p>
                <Btn size="sm" variant="line" onClick={downloadStudents}>Download student list</Btn>
              </div>
              <ul className="divide-y divide-line">
                {mine.map((st) => {
                  const { P, A } = monthCounts(s.attendance, st.id, ym);
                  const pct = P + A ? Math.round((P / (P + A)) * 100) : null;
                  return (
                    <li key={st.id} className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3">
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
              </>
            ))}
        </Panel>
      </main>

      <BottomNav
        left={[navItem("attendance", "Attendance", "attendance"), navItem("students", "Students", "students")]}
        right={[navItem("pay", "My pay", "payroll"), { id: "more", label: "More", icon: "more", badge: (pending || 0) + (missingDocs.length || 0) || undefined, active: sheet === "more", onClick: () => setSheet("more") }]}
        onCenter={() => setSheet("actions")}
      />
      {sheet === "actions" && <ActionSheet title="Quick actions" items={actionItems} onClose={() => setSheet(null)} />}
      {sheet === "more" && <ActionSheet title="All sections" items={moreItems} onClose={() => setSheet(null)} />}

      {view && <FileViewer fileKey={view.key} name={view.name} type={view.type} onClose={() => setView(null)} />}
      {slip && me && <PayslipModal t={me} r={slip} onClose={() => setSlip(null)} />}
    </div>
  );
}
