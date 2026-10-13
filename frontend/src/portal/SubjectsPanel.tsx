import { useState } from "react";
import { Field } from "../forms/ui";
import { activeStudents, assignSubject, subjectsOfStudent, SUBJECTS, teacherName, useDb } from "./db";
import { Avatar, Badge, Btn, Empty, SearchBox, TableWrap, td, th, toast } from "./ui";

/**
 * "Subjects" tab of Student Assignment: the class teacher stays as it is; here the admin says which students study
 * Hindi / English / Math / Marathi / Science / Computer and with which teacher. A student can have many subjects (each with its own teacher).
 */
export default function SubjectsPanel({ who }: { who: string }) {
  const s = useDb();
  const [subject, setSubject] = useState(SUBJECTS[0]);
  const [teacher, setTeacher] = useState("");
  const [q, setQ] = useState("");
  const [classFilter, setClassFilter] = useState("all"); // class teacher filter
  const [sel, setSel] = useState<string[]>([]);

  const teachers = s.teachers.filter((t) => t.status === "Active");
  const act = activeStudents(s);
  const list = act.filter(
    (x) =>
      (classFilter === "all" || (classFilter === "none" ? !x.teacherId : x.teacherId === classFilter)) &&
      `${x.id} ${x.name} ${x.program} ${x.fatherName}`.toLowerCase().includes(q.toLowerCase())
  );
  const allSelected = list.length > 0 && list.every((x) => sel.includes(x.id));
  const toggle = (id: string) => setSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const teacherOf = (studentId: string, sub: string) => s.enrollments.find((e) => e.studentId === studentId && e.subject === sub)?.teacherId ?? "";

  const apply = (remove: boolean) => {
    if (!sel.length) return toast("Select at least one student", "warn");
    if (!remove && !teacher) return toast("Choose the teacher of " + subject, "warn");
    const n = assignSubject(sel, subject, remove ? "" : teacher, who);
    if (!n) return toast(remove ? `None of them study ${subject}` : `They already study ${subject} with this teacher`, "warn");
    toast(remove ? `${subject} removed from ${n} student${n > 1 ? "s" : ""}` : `${subject} set for ${n} student${n > 1 ? "s" : ""}`);
    setSel([]);
  };

  return (
    <div>
      <div className="border-b border-line bg-cream/50 p-5">
        <p className="eyebrow">Subject for the selected students ({sel.length})</p>
        <p className="mt-1 text-xs text-muted">A student can study more than one subject. Each subject has its own teacher and its own attendance.</p>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <Field label="Subject" className="min-w-[160px]">
            <select className="field" value={subject} onChange={(e) => setSubject(e.target.value)}>
              {SUBJECTS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </Field>
          <Field label="Teacher of this subject" className="min-w-[200px] flex-1">
            <select className="field" value={teacher} onChange={(e) => setTeacher(e.target.value)}>
              <option value="">Choose a teacher…</option>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Btn disabled={!sel.length || !teacher} onClick={() => apply(false)}>Set {subject}</Btn>
          <Btn variant="line" disabled={!sel.length} onClick={() => apply(true)}>Remove {subject}</Btn>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {SUBJECTS.map((x) => {
            const n = s.enrollments.filter((e) => e.subject === x && act.some((st) => st.id === e.studentId)).length;
            return <Badge key={x} tone={n ? "sage" : "muted"}>{x}: {n} student{n === 1 ? "" : "s"}</Badge>;
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
        <select className="field !w-auto" value={classFilter} onChange={(e) => setClassFilter(e.target.value)}>
          <option value="all">All students</option>
          {s.teachers.map((t) => <option key={t.id} value={t.id}>Class of {t.name}</option>)}
          <option value="none">No class teacher</option>
        </select>
        <SearchBox value={q} onChange={setQ} placeholder="Search students…" />
      </div>

      {list.length === 0 ? (
        <Empty text="No students match." />
      ) : (
        <TableWrap min={1020}>
          <thead>
            <tr>
              <th className={th}>
                <input type="checkbox" checked={allSelected} onChange={() => setSel(allSelected ? sel.filter((id) => !list.some((x) => x.id === id)) : [...new Set([...sel, ...list.map((x) => x.id)])])} aria-label="Select all" />
              </th>
              <th className={th}>Student</th>
              <th className={th}>Class teacher</th>
              {SUBJECTS.map((x) => <th key={x} className={th}>{x}</th>)}
            </tr>
          </thead>
          <tbody>
            {list.map((st) => (
              <tr key={st.id}>
                <td className={td}><input type="checkbox" checked={sel.includes(st.id)} onChange={() => toggle(st.id)} aria-label={`Select ${st.name}`} /></td>
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <Avatar name={st.name} photo={st.photo} size={32} />
                    <div>
                      <p className="font-medium">{st.name}</p>
                      <p className="text-xs text-muted">{st.id}{subjectsOfStudent(s, st.id).length ? ` · ${subjectsOfStudent(s, st.id).length} subject(s)` : ""}</p>
                    </div>
                  </div>
                </td>
                <td className={`${td} text-sm text-muted`}>{st.teacherId ? teacherName(s, st.teacherId) : "—"}</td>
                {SUBJECTS.map((x) => {
                  const t = teacherOf(st.id, x);
                  return <td key={x} className={`${td} text-xs`}>{t ? <Badge tone="sage">{teacherName(s, t)}</Badge> : <span className="text-muted">—</span>}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </div>
  );
}
