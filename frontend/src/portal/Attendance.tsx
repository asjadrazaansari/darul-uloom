import { useEffect, useState } from "react";
import { Field } from "../forms/ui";
import {
  activeStudents,
  fmtD,
  fmtDT,
  leaveCovers,
  monthLabel,
  saveAttendance,
  studentsOf,
  teacherName,
  teacherOnLeave,
  todayStr,
  uid,
  update,
  useDb,
  whoName,
  type Att,
  type PageProps,
  type Student,
} from "./db";
import { Avatar, Badge, Btn, Empty, Panel, Seg, TableWrap, td, th, toast } from "./ui";

const OPTS: { v: Att; label: string; on: string }[] = [
  { v: "P", label: "Present", on: "border-sage bg-sage text-paper" },
  { v: "A", label: "Absent", on: "border-[#b9704f] bg-[#b9704f] text-paper" },
  { v: "L", label: "Leave", on: "border-gold bg-gold text-paper" },
];

export function DailyAttendance({ students, byId, byName }: { students: Student[]; byId: string; byName: string }) {
  const s = useDb();
  const [date, setDate] = useState(todayStr());
  const [marks, setMarks] = useState<Record<string, Att | "">>({});
  const key = students.map((x) => x.id).join(",");

  useEffect(() => {
    const m: Record<string, Att | ""> = {};
    students.forEach((st) => {
      const rec = s.attendance.find((a) => a.date === date && a.studentId === st.id);
      m[st.id] = rec ? rec.status : leaveCovers(s.leaves, st.id, date) ? "L" : "";
    });
    setMarks(m);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, key]);

  const vals = Object.values(marks);
  const c = { P: vals.filter((v) => v === "P").length, A: vals.filter((v) => v === "A").length, L: vals.filter((v) => v === "L").length };
  const unmarked = students.length - c.P - c.A - c.L;
  const saved = s.attendance.filter((a) => a.date === date && students.some((x) => x.id === a.studentId));
  const lastBy = saved.length ? whoName(s, saved[saved.length - 1].by) : "";

  const save = () => {
    const list = students.filter((x) => marks[x.id]).map((x) => ({ studentId: x.id, status: marks[x.id] as Att }));
    if (!list.length) return toast("Mark at least one student first", "warn");
    saveAttendance(date, list, byId, byName);
    toast(`Attendance saved for ${fmtD(date)}`);
  };

  if (!students.length) return <Empty text="No students to mark attendance for." />;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line bg-cream/50 px-5 py-4">
        <Field label="Date">
          <input type="date" className="field !w-auto" value={date} max={todayStr()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone="sage">Present {c.P}</Badge>
          <Badge tone="clay">Absent {c.A}</Badge>
          <Badge tone="gold">Leave {c.L}</Badge>
          <Badge>Not marked {unmarked}</Badge>
        </div>
        <div className="flex gap-2">
          <Btn variant="line" onClick={() => setMarks(Object.fromEntries(students.map((x) => [x.id, (marks[x.id] || "P") as Att])))}>Mark rest present</Btn>
          <Btn onClick={save}>Save attendance</Btn>
        </div>
      </div>
      {lastBy && <p className="border-b border-line px-5 py-2 text-xs text-muted">Already recorded for this date — last saved by <span className="text-ink">{lastBy}</span>. Saving again updates it.</p>}
      <ul className="divide-y divide-line">
        {students.map((st) => {
          const lv = leaveCovers(s.leaves, st.id, date);
          return (
            <li key={st.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <Avatar name={st.name} photo={st.photo} size={36} />
              <div className="min-w-0 flex-1 basis-40">
                <p className="truncate text-sm font-medium text-ink">{st.name}</p>
                <p className="truncate text-xs text-muted">{st.id}{lv ? ` · on leave till ${fmtD(lv.to)}` : ""}</p>
              </div>
              <div className="flex gap-1.5">
                {OPTS.map((o) => (
                  <button
                    key={o.v}
                    onClick={() => setMarks((m) => ({ ...m, [st.id]: m[st.id] === o.v ? "" : o.v }))}
                    className={`min-w-[74px] border px-3 py-2 text-[10.5px] uppercase tracking-[0.12em] transition ${marks[st.id] === o.v ? o.on : "border-line bg-paper text-muted hover:border-gold"}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function LeavePanel({ students, byId, byName, isAdmin }: { students: Student[]; byId: string; byName: string; isAdmin: boolean }) {
  const s = useDb();
  const [sid, setSid] = useState("");
  const [from, setFrom] = useState(todayStr());
  const [to, setTo] = useState(todayStr());
  const [reason, setReason] = useState("");
  const ids = new Set(students.map((x) => x.id));
  const list = s.leaves.filter((l) => ids.has(l.studentId)).sort((a, b) => b.from.localeCompare(a.from));
  const today = todayStr();

  const add = () => {
    const st = students.find((x) => x.id === sid);
    if (!st) return toast("Select a student", "warn");
    if (to < from) return toast("'To' date cannot be before 'From' date", "warn");
    if (!reason.trim()) return toast("Please write the reason for leave", "warn");
    update((c) => { c.leaves.push({ id: uid("lv"), studentId: sid, from, to, reason: reason.trim(), by: byId, at: new Date().toISOString() }); }, byName, `Leave recorded for ${st.name} (${fmtD(from)} – ${fmtD(to)})`);
    toast(`Leave recorded for ${st.name}`);
    setReason("");
  };

  return (
    <div>
      <div className="grid gap-4 border-b border-line bg-cream/50 px-5 py-4 md:grid-cols-[1.3fr_1fr_1fr_2fr_auto] md:items-end">
        <Field label="Student">
          <select className="field" value={sid} onChange={(e) => setSid(e.target.value)}>
            <option value="">Select…</option>
            {students.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
        <Field label="From"><input type="date" className="field" value={from} onChange={(e) => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value); }} /></Field>
        <Field label="To"><input type="date" className="field" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field>
        <Field label="Reason"><input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Illness, family function" /></Field>
        <Btn onClick={add}>Record leave</Btn>
      </div>
      {list.length === 0 ? <Empty text="No leave records yet." /> : (
        <TableWrap min={720}>
          <thead><tr><th className={th}>Student</th><th className={th}>Leave</th><th className={th}>Reason</th><th className={th}>Recorded by</th><th className={th}>Status</th><th className={th} /></tr></thead>
          <tbody>
            {list.map((l) => {
              const st = s.students.find((x) => x.id === l.studentId);
              const state = l.to < today ? "Completed" : l.from > today ? "Upcoming" : "Ongoing";
              return (
                <tr key={l.id}>
                  <td className={td}><p className="font-medium">{st?.name ?? "—"}</p><p className="text-xs text-muted">{st ? teacherName(s, st.teacherId) : ""}</p></td>
                  <td className={td}>{fmtD(l.from)}{l.to !== l.from ? ` → ${fmtD(l.to)}` : ""}</td>
                  <td className={td}>{l.reason}</td>
                  <td className={`${td} text-xs text-muted`}>{whoName(s, l.by)}<br />{fmtDT(l.at)}</td>
                  <td className={td}><Badge tone={state === "Ongoing" ? "gold" : state === "Upcoming" ? "sage" : "muted"}>{state}</Badge></td>
                  <td className={`${td} text-right`}>
                    {(isAdmin || l.by === byId) && <Btn size="sm" variant="ghost" onClick={() => update((c) => { c.leaves = c.leaves.filter((x) => x.id !== l.id); }, byName, "Deleted a leave record")}>Delete</Btn>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}

export function MonthlyReport({ students }: { students: Student[] }) {
  const s = useDb();
  const [ym, setYm] = useState(todayStr().slice(0, 7));
  const rows = students.map((st) => {
    const r = s.attendance.filter((a) => a.studentId === st.id && a.date.startsWith(ym));
    const P = r.filter((a) => a.status === "P").length;
    const A = r.filter((a) => a.status === "A").length;
    const L = r.filter((a) => a.status === "L").length;
    const pct = P + A ? Math.round((P / (P + A)) * 100) : null;
    return { st, P, A, L, days: r.length, pct };
  });
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line bg-cream/50 px-5 py-4">
        <Field label="Month"><input type="month" className="field !w-auto" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} /></Field>
        <p className="text-xs text-muted">Attendance % = present ÷ (present + absent). Leave days are not counted as absent. Below 75% is flagged.</p>
      </div>
      {rows.length === 0 ? <Empty text="No students." /> : (
        <TableWrap min={640}>
          <thead><tr><th className={th}>Student</th><th className={th}>Days marked</th><th className={th}>Present</th><th className={th}>Absent</th><th className={th}>Leave</th><th className={th}>{monthLabel(ym)} %</th></tr></thead>
          <tbody>
            {rows.map(({ st, P, A, L, days, pct }) => (
              <tr key={st.id}>
                <td className={td}><p className="font-medium">{st.name}</p><p className="text-xs text-muted">{st.id}</p></td>
                <td className={td}>{days}</td><td className={td}>{P}</td><td className={td}>{A}</td><td className={td}>{L}</td>
                <td className={td}>{pct === null ? <span className="text-muted">—</span> : <Badge tone={pct >= 75 ? "sage" : "clay"}>{pct}%</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}

export default function AdminAttendance({ who }: PageProps) {
  const s = useDb();
  const [tab, setTab] = useState("overview");
  const [teacher, setTeacher] = useState("all");
  const [date, setDate] = useState(todayStr());
  const act = activeStudents(s);
  const scoped = teacher === "all" ? act : teacher === "none" ? act.filter((x) => !x.teacherId) : studentsOf(s, teacher);

  const row = (label: string, list: Student[], id: string) => {
    const recs = s.attendance.filter((a) => a.date === date && list.some((x) => x.id === a.studentId));
    const n = (st: Att) => recs.filter((r) => r.status === st).length;
    const taken = recs.length > 0;
    return (
      <tr key={id}>
        <td className={`${td} font-medium`}>{label}</td><td className={td}>{list.length}</td>
        <td className={td}>{n("P")}</td><td className={td}>{n("A")}</td><td className={td}>{n("L")}</td>
        <td className={td}>{Math.max(0, list.length - recs.length)}</td>
        <td className={td}>{list.length === 0 ? <span className="text-muted">—</span> : <Badge tone={taken ? (recs.length === list.length ? "sage" : "gold") : "clay"}>{taken ? (recs.length === list.length ? "Complete" : "Partial") : "Not taken"}</Badge>}</td>
      </tr>
    );
  };

  return (
    <Panel title="Attendance & leave" sub="Attendance taken by teachers appears here live. Admin can also edit any record." flush>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
        <Seg value={tab} onChange={setTab} items={[{ id: "overview", label: "Teacher overview" }, { id: "daily", label: "Take / edit" }, { id: "monthly", label: "Monthly report" }]} />
        {tab !== "overview" && (
          <select className="ml-auto field !w-auto" value={teacher} onChange={(e) => setTeacher(e.target.value)}>
            <option value="all">All students</option>
            {s.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            <option value="none">Unassigned</option>
          </select>
        )}
      </div>
      {tab === "overview" && (
        <div>
          <div className="border-b border-line bg-cream/50 px-5 py-4"><Field label="Date"><input type="date" className="field !w-auto" value={date} max={todayStr()} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field></div>
          <TableWrap min={720}>
            <thead><tr><th className={th}>Teacher</th><th className={th}>Students</th><th className={th}>Present</th><th className={th}>Absent</th><th className={th}>Leave</th><th className={th}>Not marked</th><th className={th}>Status</th></tr></thead>
            <tbody>
              {s.teachers
                .filter((t) => t.status === "Active")
                .map((t) => row(`${t.name}${teacherOnLeave(s, t.id, date) ? " (on leave)" : ""}`, studentsOf(s, t.id), t.id))}
              {act.some((x) => !x.teacherId) && row("Unassigned students", act.filter((x) => !x.teacherId), "none")}
              {row("Everyone", act, "all")}
            </tbody>
          </TableWrap>
        </div>
      )}
      {tab === "daily" && <DailyAttendance key={teacher} students={scoped} byId="admin" byName={who} />}
      {tab === "monthly" && <MonthlyReport students={scoped} />}
    </Panel>
  );
}
