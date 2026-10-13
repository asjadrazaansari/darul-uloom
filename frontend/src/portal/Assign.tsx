import { useState } from "react";
import { Field } from "../forms/ui";
import {
  activeStudents,
  assignStudents,
  fmtDT,
  roomName,
  studentsOf,
  teacherName,
  teacherOnLeave,
  todayStr,
  useDb,
  whoName,
  type PageProps,
} from "./db";
import { buildCsv, downloadText } from "./boxIO";
import SubjectsPanel from "./SubjectsPanel";
import { Avatar, Badge, Btn, Empty, Panel, SearchBox, Seg, TableWrap, td, th, toast } from "./ui";

export default function Assign({ who }: PageProps) {
  const s = useDb();
  const today = todayStr();
  const [tab, setTab] = useState("assign");
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<string[]>([]);
  const [target, setTarget] = useState("");
  const [reason, setReason] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [moveReason, setMoveReason] = useState("");

  const act = activeStudents(s);
  const teachers = s.teachers.filter((t) => t.status === "Active");
  const unassigned = act.filter((x) => !x.teacherId);
  const max = Math.max(1, unassigned.length, ...s.teachers.map((t) => studentsOf(s, t.id).length));

  const list = act.filter(
    (x) =>
      (filter === "all" || (filter === "none" ? !x.teacherId : x.teacherId === filter)) &&
      `${x.id} ${x.name} ${x.program} ${x.fatherName}`.toLowerCase().includes(q.toLowerCase())
  );
  const allSelected = list.length > 0 && list.every((x) => sel.includes(x.id));

  // assigned students (all teachers, or just the one picked in the workload cards), grouped by teacher
  const assignedList = act
    .filter((x) => x.teacherId && (filter === "all" || filter === "none" || x.teacherId === filter))
    .sort((a, b) => teacherName(s, a.teacherId).localeCompare(teacherName(s, b.teacherId)) || a.name.localeCompare(b.name));
  const downloadAssigned = () => {
    if (!assignedList.length) return toast("No assigned students to download", "warn");
    const rows = assignedList.map((x, i) => [
      String(i + 1),
      teacherName(s, x.teacherId),
      x.id,
      x.name,
      x.fatherName,
      x.mobile,
      x.program,
      x.hostel ? roomName(s, x.roomId) : "Day scholar",
    ]);
    const label = filter !== "all" && filter !== "none" ? teacherName(s, filter).replace(/\s+/g, "-") : "all-teachers";
    downloadText(`assigned-students-${label}-${today}.csv`, buildCsv([["#", "Class teacher", "Student ID", "Student name", "Father / guardian", "Mobile", "Programme", "Hostel / residence"], ...rows]));
    toast(`Downloaded ${assignedList.length} assigned student${assignedList.length === 1 ? "" : "s"}`);
  };

  const toggle = (id: string) => setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const bulk = (toId: string) => {
    if (!sel.length) return toast("Select at least one student", "warn");
    const n = assignStudents(sel, toId, reason.trim(), who);
    if (!n) return toast("Those students already have this teacher", "warn");
    toast(toId ? `${n} student${n > 1 ? "s" : ""} assigned to ${teacherName(s, toId)}` : `${n} student${n > 1 ? "s" : ""} unassigned`);
    setSel([]);
    setReason("");
  };

  const transfer = () => {
    if (!from || !to) return toast("Choose both teachers", "warn");
    if (from === to) return toast("Choose two different teachers", "warn");
    const ids = studentsOf(s, from).map((x) => x.id);
    if (!ids.length) return toast(`${teacherName(s, from)} has no students to transfer`, "warn");
    if (!window.confirm(`Move all ${ids.length} students from ${teacherName(s, from)} to ${teacherName(s, to)}?`)) return;
    assignStudents(ids, to, moveReason.trim() || "Bulk transfer", who);
    toast(`${ids.length} students moved to ${teacherName(s, to)}`);
    setFrom("");
    setTo("");
    setMoveReason("");
  };

  const auto = () => {
    if (!unassigned.length) return toast("No unassigned students", "warn");
    if (!teachers.length) return toast("Add an active teacher first", "warn");
    const load = new Map(teachers.map((t) => [t.id, studentsOf(s, t.id).length]));
    const groups: Record<string, string[]> = {};
    unassigned.forEach((st) => {
      let best = teachers[0].id;
      teachers.forEach((t) => {
        if ((load.get(t.id) ?? 0) < (load.get(best) ?? 0)) best = t.id;
      });
      load.set(best, (load.get(best) ?? 0) + 1);
      if (!groups[best]) groups[best] = [];
      groups[best].push(st.id);
    });
    Object.entries(groups).forEach(([tid, ids]) => assignStudents(ids, tid, "Auto-distributed evenly", who));
    toast(`${unassigned.length} students distributed among ${Object.keys(groups).length} teacher(s)`);
  };

  return (
    <div className="space-y-6">
      <Panel title="Teacher workload" sub="Click a teacher to see only their students" flush>
        <div className="grid gap-px bg-line sm:grid-cols-2 xl:grid-cols-4">
          {teachers.map((t) => {
            const n = studentsOf(s, t.id).length;
            const lv = teacherOnLeave(s, t.id, today);
            return (
              <button
                key={t.id}
                onClick={() => {
                  setFilter(filter === t.id ? "all" : t.id);
                  setTab("assign");
                }}
                className={`bg-paper p-4 text-left transition hover:bg-cream/60 ${filter === t.id ? "!bg-sage/10" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-medium text-ink">{t.name}</p>
                  {lv && <Badge tone="gold">On leave</Badge>}
                </div>
                <p className="mt-1 font-display text-3xl text-sage-deep">
                  {n}
                  <span className="ml-1 text-xs text-muted">students</span>
                </p>
                <span className="mt-2 block h-1.5 bg-linen">
                  <span className="block h-full bg-sage transition-all duration-700" style={{ width: `${(n / max) * 100}%` }} />
                </span>
                <p className="mt-2 truncate text-xs text-muted">{t.subject || "—"}</p>
              </button>
            );
          })}
          <button
            onClick={() => {
              setFilter(filter === "none" ? "all" : "none");
              setTab("assign");
            }}
            className={`bg-paper p-4 text-left transition hover:bg-cream/60 ${filter === "none" ? "!bg-[#f8ece3]" : ""}`}
          >
            <p className="font-medium text-ink">Unassigned</p>
            <p className={`mt-1 font-display text-3xl ${unassigned.length ? "text-[#9a5a3a]" : "text-sage-deep"}`}>
              {unassigned.length}
              <span className="ml-1 text-xs text-muted">students</span>
            </p>
            <span className="mt-2 block h-1.5 bg-linen">
              <span className="block h-full bg-[#b9704f]" style={{ width: `${(unassigned.length / max) * 100}%` }} />
            </span>
            <p className="mt-2 text-xs text-muted">Waiting for a class teacher</p>
          </button>
          {teachers.length === 0 && <div className="bg-paper p-6 text-sm text-muted sm:col-span-2 xl:col-span-3">No active teachers yet — add one in the Teachers page first.</div>}
        </div>
        {s.teachers
          .filter((t) => t.status === "Inactive" && studentsOf(s, t.id).length > 0)
          .map((t) => (
            <p key={t.id} className="border-t border-line bg-[#f8ece3] px-5 py-2 text-sm text-[#9a5a3a]">
              {t.name} is inactive but still has {studentsOf(s, t.id).length} student(s) — reassign them below.
            </p>
          ))}
      </Panel>

      <Panel flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Seg value={tab} onChange={setTab} items={[{ id: "assign", label: "Assign & reassign" }, { id: "subjects", label: "Subjects", count: s.enrollments.length || undefined }, { id: "history", label: "History", count: s.assignments.length }]} />
          {tab === "assign" && (
            <div className="flex flex-wrap items-center gap-2">
              <Btn variant="line" onClick={downloadAssigned} disabled={!assignedList.length}>
                Download assigned list ({assignedList.length})
              </Btn>
              <SearchBox value={q} onChange={setQ} placeholder="Search students…" />
            </div>
          )}
        </div>

        {tab === "assign" && (
          <div>
            <div className="grid gap-4 border-b border-line bg-cream/50 p-5 lg:grid-cols-[1.4fr_1fr]">
              <div>
                <p className="eyebrow">Selected students ({sel.length})</p>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <Field label="Assign / reassign to" className="min-w-[200px] flex-1">
                    <select className="field" value={target} onChange={(e) => setTarget(e.target.value)}>
                      <option value="">Choose a teacher…</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({studentsOf(s, t.id).length})
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Reason (optional)" className="min-w-[180px] flex-1">
                    <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Level change" />
                  </Field>
                  <Btn disabled={!sel.length || !target} onClick={() => bulk(target)}>
                    Assign
                  </Btn>
                  <Btn variant="line" disabled={!sel.length} onClick={() => bulk("")}>
                    Unassign
                  </Btn>
                </div>
              </div>
              <div className="border-t border-line pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                <p className="eyebrow">Quick tools</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Btn variant="gold" onClick={auto} disabled={!unassigned.length || !teachers.length}>
                    Auto-distribute {unassigned.length} unassigned
                  </Btn>
                </div>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <select className="field" value={from} onChange={(e) => setFrom(e.target.value)}>
                    <option value="">Move ALL students from…</option>
                    {s.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({studentsOf(s, t.id).length})
                      </option>
                    ))}
                  </select>
                  <select className="field" value={to} onChange={(e) => setTo(e.target.value)}>
                    <option value="">…to this teacher</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id} disabled={t.id === from}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <input className="field sm:col-span-2" value={moveReason} onChange={(e) => setMoveReason(e.target.value)} placeholder="Reason, e.g. Teacher on long leave" />
                  <Btn variant="line" className="sm:col-span-2" onClick={transfer} disabled={!from || !to}>
                    Transfer all students
                  </Btn>
                </div>
              </div>
            </div>

            {list.length === 0 ? (
              <Empty text="No students match this filter." />
            ) : (
              <TableWrap min={820}>
                <thead>
                  <tr>
                    <th className={`${th} w-10`}>
                      <input type="checkbox" className="h-4 w-4 accent-sage" checked={allSelected} onChange={() => setSel(allSelected ? sel.filter((id) => !list.some((x) => x.id === id)) : Array.from(new Set([...sel, ...list.map((x) => x.id)])))} />
                    </th>
                    <th className={th}>Student</th>
                    <th className={th}>Programme</th>
                    <th className={th}>Hostel</th>
                    <th className={th}>Current teacher</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((x) => {
                    const cur = s.teachers.find((t) => t.id === x.teacherId);
                    return (
                      <tr key={x.id} className={`transition hover:bg-cream/50 ${sel.includes(x.id) ? "bg-sage/5" : ""}`}>
                        <td className={td}>
                          <input type="checkbox" className="h-4 w-4 accent-sage" checked={sel.includes(x.id)} onChange={() => toggle(x.id)} />
                        </td>
                        <td className={td}>
                          <div className="flex items-center gap-3">
                            <Avatar name={x.name} photo={x.photo} size={34} />
                            <div>
                              <p className="font-medium">{x.name}</p>
                              <p className="text-xs text-muted">{x.id}</p>
                            </div>
                          </div>
                        </td>
                        <td className={td}>{x.program}</td>
                        <td className={`${td} text-muted`}>{x.hostel ? roomName(s, x.roomId) : "Day scholar"}</td>
                        <td className={td}>
                          <select
                            className="field !w-auto min-w-[200px]"
                            value={x.teacherId}
                            onChange={(e) => {
                              const n = assignStudents([x.id], e.target.value, "", who);
                              if (n) toast(e.target.value ? `${x.name} → ${teacherName(s, e.target.value)}` : `${x.name} unassigned`);
                            }}
                          >
                            <option value="">— Unassigned —</option>
                            {cur && cur.status !== "Active" && (
                              <option value={cur.id} disabled>
                                {cur.name} (inactive)
                              </option>
                            )}
                            {teachers.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}

        {tab === "subjects" && <SubjectsPanel who={who} />}

        {tab === "history" &&
          (s.assignments.length === 0 ? (
            <Empty text="No assignment changes yet. Every assignment and reassignment is recorded here." />
          ) : (
            <TableWrap min={760}>
              <thead>
                <tr>
                  <th className={th}>When</th>
                  <th className={th}>Student</th>
                  <th className={th}>Change</th>
                  <th className={th}>By</th>
                  <th className={th}>Reason</th>
                </tr>
              </thead>
              <tbody>
                {s.assignments.slice(0, 150).map((a) => {
                  const st = s.students.find((x) => x.id === a.studentId);
                  return (
                    <tr key={a.id}>
                      <td className={`${td} whitespace-nowrap text-xs text-muted`}>{fmtDT(a.at)}</td>
                      <td className={td}>
                        <p className="font-medium">{st?.name ?? a.studentId}</p>
                        <p className="text-xs text-muted">{a.studentId}</p>
                      </td>
                      <td className={td}>
                        <span className="text-muted">{a.from ? teacherName(s, a.from) : "Unassigned"}</span>
                        <span className="mx-2 text-gold">→</span>
                        <span className="font-medium">{a.to ? teacherName(s, a.to) : "Unassigned"}</span>
                      </td>
                      <td className={td}>
                        <Badge tone={a.by === "Admin" ? "sage" : "gold"}>{a.by === "admin" ? "Admin" : a.by || whoName(s, a.by)}</Badge>
                      </td>
                      <td className={`${td} text-muted`}>{a.reason || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </TableWrap>
          ))}
      </Panel>
    </div>
  );
}
