import { useRef, useState } from "react";
import { PROGRAMMES } from "../content";
import { Field, Toggle } from "../forms/ui";
import {
  RELEASE_REASONS,
  daysBetween,
  fmtD,
  inRoom,
  releaseStudent,
  roomName,
  saveStudent,
  teacherName,
  todayStr,
  useDb,
  type PageProps,
  type Student,
  type StudentInput,
} from "./db";
import { IdCardDialog, studentToId } from "./IdCard";
import StudentDocs from "./StudentDocsPanel";
import { downloadText, parseTable } from "./boxIO";
import { xlsxToTable } from "./xlsxRead";
import { findExisting, importStudents, readExtra, rowsFromTable, fmtAadhaar, sampleCsv, studentsToCsv, type ImportRow } from "./studentIO";
import { Avatar, Badge, Btn, Empty, KV, Modal, Panel, SearchBox, Seg, TableWrap, td, th, toast } from "./ui";

export function CourseChip({ date, days }: { date: string; days: number }) {
  if (!date) return <span className="text-muted">—</span>;
  const d = daysBetween(todayStr(), date);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span>{fmtD(date)}</span>
      {d < 0 ? <Badge tone="clay">Overdue</Badge> : d <= days ? <Badge tone="gold">In {d}d</Badge> : null}
    </span>
  );
}

export function ReleaseDialog({ student, who, onClose }: { student: Student; who: string; onClose: () => void }) {
  const s = useDb();
  const [reason, setReason] = useState(RELEASE_REASONS[0]);
  const [date, setDate] = useState(todayStr());
  const [remarks, setRemarks] = useState("");
  return (
    <Modal
      title={`Release ${student.name}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Cancel</Btn>
          <Btn
            variant="gold"
            onClick={() => {
              releaseStudent(student.id, reason, date, remarks.trim(), who);
              toast(`${student.name} has been released${student.roomId ? " and the room is now vacant" : ""}`);
              onClose();
            }}
          >
            Confirm release
          </Btn>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm leading-7 text-muted">
          The student moves to the <span className="text-ink">Released</span> list.{" "}
          {student.roomId ? <>Their bed in <span className="text-ink">{roomName(s, student.roomId)}</span> becomes vacant. </> : null}
          Attendance history is kept.
        </p>
        <Field label="Reason" group>
          <Toggle options={RELEASE_REASONS} value={reason} onChange={setReason} />
        </Field>
        <Field label="Release date">
          <input type="date" className="field" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Remarks (optional)">
          <textarea className="field resize-y" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Completed Hifz, dastar-bandi done." />
        </Field>
      </div>
    </Modal>
  );
}

const blank = (): StudentInput => ({
  appNo: "",
  name: "",
  fatherName: "",
  mobile: "",
  dob: "",
  photo: "",
  address: "",
  program: PROGRAMMES[0].title,
  teacherId: "",
  hostel: false,
  roomId: "",
  joinedAt: todayStr(),
  courseEnd: "",
  status: "Active",
  releasedAt: "",
  releaseReason: "",
  releaseRemarks: "",
  notes: "",
});

function StudentForm({ init, who, onClose }: { init: Student | null; who: string; onClose: () => void }) {
  const s = useDb();
  const [f, setF] = useState<StudentInput>(init ?? blank());
  const [err, setErr] = useState("");
  const set = <K extends keyof StudentInput>(k: K, v: StudentInput[K]) => setF((p) => ({ ...p, [k]: v }));

  const save = () => {
    if (!f.name.trim()) return setErr("Student name is required");
    if (f.hostel && f.roomId) {
      const room = s.rooms.find((r) => r.id === f.roomId);
      const n = inRoom(s, f.roomId).filter((x) => x.id !== f.id).length;
      if (room && n >= room.capacity) return setErr(`${room.name} is already full (${room.capacity} beds)`);
    }
    const { docs: _docs, ...rest } = f; // documents are saved separately, the moment they are uploaded
    saveStudent({ ...rest, name: f.name.trim() }, who);
    toast(init ? "Student updated" : "Student added");
    onClose();
  };

  return (
    <Modal
      title={init ? `Edit ${init.name}` : "Add student"}
      onClose={onClose}
      wide
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Cancel</Btn>
          <Btn onClick={save}>Save student</Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Student name" required className="sm:col-span-2">
          <input className="field" value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Father / guardian"><input className="field" value={f.fatherName} onChange={(e) => set("fatherName", e.target.value)} /></Field>
        <Field label="Mobile"><input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="Programme">
          <select className="field" value={f.program} onChange={(e) => set("program", e.target.value)}>
            {PROGRAMMES.map((p) => <option key={p.id}>{p.title}</option>)}
          </select>
        </Field>
        <Field label="Class teacher">
          <select className="field" value={f.teacherId} onChange={(e) => set("teacherId", e.target.value)}>
            <option value="">— Unassigned —</option>
            {s.teachers.filter((t) => t.status === "Active").map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Joined on"><input type="date" className="field" value={f.joinedAt} onChange={(e) => set("joinedAt", e.target.value)} /></Field>
        <Field label="Expected course completion"><input type="date" className="field" value={f.courseEnd} onChange={(e) => set("courseEnd", e.target.value)} /></Field>
        <Field label="Stays in hostel?" group>
          <Toggle options={["Yes", "No"]} value={f.hostel ? "Yes" : "No"} onChange={(v) => set("hostel", v === "Yes")} />
        </Field>
        {f.hostel && (
          <Field label="Hostel room">
            <select className="field" value={f.roomId} onChange={(e) => set("roomId", e.target.value)}>
              <option value="">— Not assigned yet —</option>
              {s.rooms.map((r) => {
                const n = inRoom(s, r.id).filter((x) => x.id !== f.id).length;
                return <option key={r.id} value={r.id} disabled={n >= r.capacity}>{r.name} ({n}/{r.capacity}){n >= r.capacity ? " — full" : ""}</option>;
              })}
            </select>
          </Field>
        )}
        <Field label="Address" className="sm:col-span-2"><input className="field" value={f.address} onChange={(e) => set("address", e.target.value)} /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea className="field resize-y" rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        {init ? (
          <StudentDocs student={init} who={who} />
        ) : (
          <p className="sm:col-span-2 text-xs text-muted">To upload this student&apos;s documents, save the student first and then open <b>Edit</b>.</p>
        )}
      </div>
      {err && <p className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
    </Modal>
  );
}

function ImportForm({ who, existing, onClose }: { who: string; existing: Student[]; onClose: () => void }) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState("");
  const [program, setProgram] = useState(PROGRAMMES[0].title);
  const [mode, setMode] = useState("Add new + update existing");
  const [table, setTable] = useState<string[][] | null>(null);
  const pick = useRef<HTMLInputElement>(null);

  const parse = (t: string[][], prog: string) => {
    const r = rowsFromTable(t, prog);
    setError(r.error ?? "");
    setRows(r.rows);
  };
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setFileName(f.name);
    try {
      const t = /\.xlsx$/i.test(f.name) ? await xlsxToTable(await f.arrayBuffer()) : parseTable(await f.text());
      setTable(t);
      parse(t, program);
    } catch (e) {
      setRows([]);
      setError(e instanceof Error ? e.message : "This file could not be read.");
    }
  };

  // the same person twice inside the file is imported once
  const seen = new Set<string>();
  const dupInFile = new Set<number>();
  rows.forEach((r) => {
    const k = r.aadhaar || `${r.student.name.toLowerCase()}|${r.student.dob}`;
    if (seen.has(k)) dupInFile.add(r.line);
    seen.add(k);
  });
  const usable = rows.filter((r) => !dupInFile.has(r.line));
  const matched = new Map(usable.map((r) => [r.line, findExisting(existing, r)] as const));
  const updating = mode.startsWith("Add new + ");
  const nUpdate = usable.filter((r) => matched.get(r.line)).length;
  const nNew = usable.length - nUpdate;
  const withWarn = rows.filter((r) => r.warnings.length);
  const count = updating ? usable.length : nNew;

  const run = () => {
    const res = importStudents(usable, who, updating);
    toast(`Import done — ${res.added} added, ${res.updated} updated${res.skipped ? `, ${res.skipped} skipped` : ""}`);
    onClose();
  };

  return (
    <Modal
      wide
      title="Import students from file"
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Cancel</Btn>
          <Btn disabled={!count} onClick={run}>Import {count} student{count === 1 ? "" : "s"}</Btn>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-sm text-muted">
          Choose your Excel file (<b>.xlsx</b>, first sheet) or a <b>CSV</b> file. The columns of the “Madarsa Student Register” sheet
          (Full Name, Date of Birth, Gender, Aadhar Number, Father&apos;s Name, Contact Number …) and the file downloaded from this page are both understood.
          A student already in the portal is matched by <b>Aadhaar</b> (or name + date of birth) and updated — nothing already saved is blanked out.
          Gender and Aadhaar are kept in the student&apos;s <b>Notes</b>.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input ref={pick} type="file" accept=".xlsx,.csv,.tsv,.txt,text/csv,text/plain" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
          <Btn onClick={() => pick.current?.click()}>{fileName ? "Choose another file" : "Choose Excel / CSV file"}</Btn>
          <Btn variant="line" onClick={() => downloadText("students-sample.csv", sampleCsv())}>Download sample format</Btn>
          {fileName && <span className="text-sm text-muted">{fileName}</span>}
        </div>
        <Field label="Programme for students whose row has none">
          <select className="field" value={program} onChange={(e) => { setProgram(e.target.value); if (table) parse(table, e.target.value); }}>
            {PROGRAMMES.map((p) => <option key={p.id}>{p.title}</option>)}
          </select>
        </Field>
        {error && <p className="border border-[#e6c2b0] bg-[#f1ddd0] px-3 py-2 text-sm text-[#9a5a3a]">{error}</p>}
        {rows.length > 0 && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="border border-line bg-cream/50 px-4 py-3"><p className="text-[11px] uppercase tracking-[0.16em] text-muted">New students</p><p className="font-display text-2xl text-sage-deep">{nNew}</p></div>
              <div className="border border-line bg-cream/50 px-4 py-3"><p className="text-[11px] uppercase tracking-[0.16em] text-muted">Already in portal</p><p className="font-display text-2xl text-ink">{nUpdate}</p></div>
              <div className="border border-line bg-cream/50 px-4 py-3"><p className="text-[11px] uppercase tracking-[0.16em] text-muted">Repeated in file (ignored)</p><p className="font-display text-2xl text-ink">{dupInFile.size}</p></div>
            </div>
            {nUpdate > 0 && <Field label="Students that already exist" group><Toggle options={["Add new + update existing", "Add new only"]} value={mode} onChange={setMode} /></Field>}
            <div className="max-h-64 overflow-auto border border-line">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-cream"><tr><th className={th}>Row</th><th className={th}>Name</th><th className={th}>DOB</th><th className={th}>Aadhaar</th><th className={th}>Mobile</th><th className={th}>What happens</th></tr></thead>
                <tbody>
                  {rows.slice(0, 12).map((r) => (
                    <tr key={r.line}>
                      <td className={`${td} text-muted`}>{r.line}</td>
                      <td className={`${td} font-medium`}>{r.student.name}</td>
                      <td className={td}>{r.student.dob ? fmtD(r.student.dob) : "—"}</td>
                      <td className={td}>{r.aadhaar ? fmtAadhaar(r.aadhaar) : "—"}</td>
                      <td className={td}>{r.student.mobile || "—"}</td>
                      <td className={td}>{dupInFile.has(r.line) ? <Badge tone="clay">Repeated</Badge> : matched.get(r.line) ? <Badge tone="gold">Update</Badge> : <Badge tone="sage">New</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rows.length > 12 && <p className="-mt-3 text-xs text-muted">Showing the first 12 of {rows.length} rows.</p>}
            {(withWarn.length > 0 || dupInFile.size > 0) && (
              <details className="border border-line px-4 py-3 text-sm">
                <summary className="cursor-pointer font-medium text-ink">{withWarn.length + dupInFile.size} note{withWarn.length + dupInFile.size === 1 ? "" : "s"} about your file (import still works)</summary>
                <ul className="mt-3 max-h-40 list-disc space-y-1 overflow-auto pl-5 text-muted">
                  {rows.filter((r) => dupInFile.has(r.line)).map((r) => <li key={`d${r.line}`}>Row {r.line}: {r.student.name} appears more than once — this later row is ignored.</li>)}
                  {withWarn.map((r) => <li key={r.line}>Row {r.line} ({r.student.name}): {r.warnings.join("; ")}</li>)}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

export default function Students({ who, autoAdd }: PageProps) {
  const s = useDb();
  const [tab, setTab] = useState("Active");
  const [q, setQ] = useState("");
  const [teacher, setTeacher] = useState("all");
  const [stay, setStay] = useState("all");
  const [edit, setEdit] = useState<Student | null | "new">(autoAdd ? "new" : null);
  const [prog, setProg] = useState("all");
  const [jf, setJf] = useState("");
  const [jt, setJt] = useState("");
  const [rel, setRel] = useState<Student | null>(null);
  const [view, setView] = useState<Student | null>(null);
  const [idCards, setIdCards] = useState<Student[] | null>(null);
  const [importing, setImporting] = useState(false);

  const list = s.students.filter(
    (x) =>
      (tab === "All" || x.status === tab) &&
      (teacher === "all" || (teacher === "none" ? !x.teacherId : x.teacherId === teacher)) &&
      (stay === "all" || (stay === "hostel" ? x.hostel : !x.hostel)) &&
      (prog === "all" || x.program === prog) &&
      (!jf || x.joinedAt >= jf) &&
      (!jt || x.joinedAt <= jt) &&
      `${x.id} ${x.name} ${x.fatherName} ${x.mobile} ${x.program} ${x.notes.replace(/\s/g, "")} ${x.notes}`.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <Panel
      title="Students"
      sub="Enrolled students — approved applications appear here automatically."
      action={
        <div className="flex flex-wrap gap-2">
          <Btn variant="line" onClick={() => setIdCards(list)} disabled={list.length === 0}>
            Print ID cards ({list.length})
          </Btn>
          <Btn variant="line" onClick={() => setImporting(true)}>Import file</Btn>
          <Btn variant="line" onClick={() => downloadText(`students-${todayStr()}.csv`, studentsToCsv(list))} disabled={list.length === 0}>
            Download ({list.length})
          </Btn>
          <Btn onClick={() => setEdit("new")}>+ Add student</Btn>
        </div>
      }
      flush
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
        <Seg
          value={tab}
          onChange={setTab}
          items={[
            { id: "Active", label: "Active", count: s.students.filter((x) => x.status === "Active").length },
            { id: "Released", label: "Released", count: s.students.filter((x) => x.status === "Released").length },
            { id: "All", label: "All", count: s.students.length },
          ]}
        />
        <div className="ml-auto flex flex-wrap gap-2">
          <select className="field !w-auto" value={teacher} onChange={(e) => setTeacher(e.target.value)}>
            <option value="all">All teachers</option>
            <option value="none">Unassigned</option>
            {s.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select className="field !w-auto" value={stay} onChange={(e) => setStay(e.target.value)}>
            <option value="all">Hostel &amp; day</option>
            <option value="hostel">Hostel only</option>
            <option value="day">Day scholars</option>
          </select>
          <SearchBox value={q} onChange={setQ} placeholder="Name, number, mobile…" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-cream/50 px-5 py-3 text-sm text-muted">
        <span className="text-[11px] uppercase tracking-[0.16em]">Programme</span>
        <select className="field !w-auto" value={prog} onChange={(e) => setProg(e.target.value)}>
          <option value="all">All programmes</option>
          {PROGRAMMES.map((p) => (
            <option key={p.id}>{p.title}</option>
          ))}
        </select>
        <span className="ml-2 text-[11px] uppercase tracking-[0.16em]">Joined</span>
        <input type="date" className="field !w-auto" value={jf} onChange={(e) => setJf(e.target.value)} />
        <span>to</span>
        <input type="date" className="field !w-auto" value={jt} min={jf} onChange={(e) => setJt(e.target.value)} />
        {(prog !== "all" || jf || jt || q || teacher !== "all" || stay !== "all") && (
          <Btn
            size="sm"
            variant="line"
            onClick={() => {
              setProg("all");
              setJf("");
              setJt("");
              setQ("");
              setTeacher("all");
              setStay("all");
            }}
          >
            Clear filters
          </Btn>
        )}
        <span className="ml-auto text-xs">
          Showing {list.length} of {s.students.length}
        </span>
      </div>

      {list.length === 0 ? (
        <Empty text="No students to show. Approve an application or add a student manually." action={<Btn onClick={() => setEdit("new")}>+ Add student</Btn>} />
      ) : (
        <TableWrap min={860}>
          <thead>
            <tr>
              <th className={th}>Student</th>
              <th className={th}>Programme</th>
              <th className={th}>Teacher</th>
              <th className={th}>Hostel</th>
              <th className={th}>Course ends</th>
              <th className={th}>Status</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id} className="transition hover:bg-cream/50">
                <td className={td}>
                  <button onClick={() => setView(x)} className="flex items-center gap-3 text-left">
                    <Avatar name={x.name} photo={x.photo} size={38} />
                    <span>
                      <span className="block font-medium hover:text-sage-deep">{x.name}</span>
                      <span className="block text-xs text-muted">{x.id} · {x.mobile || "no mobile"}</span>
                    </span>
                  </button>
                </td>
                <td className={td}>{x.program}</td>
                <td className={td}>{x.teacherId ? teacherName(s, x.teacherId) : <Badge tone="gold">Unassigned</Badge>}</td>
                <td className={td}>{x.hostel ? (x.roomId ? roomName(s, x.roomId) : <Badge tone="gold">No room</Badge>) : <span className="text-muted">Day scholar</span>}</td>
                <td className={td}>{x.status === "Active" ? <CourseChip date={x.courseEnd} days={s.settings.alertDays} /> : <span className="text-muted">Released {fmtD(x.releasedAt)}</span>}</td>
                <td className={td}><Badge tone={x.status === "Active" ? "sage" : "muted"}>{x.status}</Badge></td>
                <td className={`${td} text-right`}>
                  <div className="flex justify-end gap-2">
                    <Btn size="sm" variant="line" onClick={() => setIdCards([x])}>ID card</Btn>
                    <Btn size="sm" variant="line" onClick={() => setEdit(x)}>Edit</Btn>
                    {x.status === "Active" ? (
                      <Btn size="sm" variant="gold" onClick={() => setRel(x)}>Release</Btn>
                    ) : (
                      <Btn
                        size="sm"
                        variant="line"
                        onClick={() => {
                          saveStudent({ ...x, status: "Active", releasedAt: "", releaseReason: "", releaseRemarks: "" }, who);
                          toast(`${x.name} re-admitted`);
                        }}
                      >
                        Re-admit
                      </Btn>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      {importing && <ImportForm who={who} existing={s.students} onClose={() => setImporting(false)} />}
      {edit && <StudentForm init={edit === "new" ? null : edit} who={who} onClose={() => setEdit(null)} />}
      {rel && <ReleaseDialog student={rel} who={who} onClose={() => setRel(null)} />}
      {idCards && <IdCardDialog people={idCards.map((x) => studentToId(s, x))} onClose={() => setIdCards(null)} />}
      {view && (
        <Modal
          title={view.name}
          onClose={() => setView(null)}
          footer={
            <>
              <Btn variant="line" onClick={() => { setIdCards([view]); setView(null); }}>ID card</Btn>
              <Btn onClick={() => setView(null)}>Close</Btn>
            </>
          }
        >
          <div className="flex items-center gap-4">
            <Avatar name={view.name} photo={view.photo} size={76} />
            <div>
              <p className="font-display text-2xl text-ink">{view.name}</p>
              <p className="text-sm text-muted">{view.id}{view.appNo ? ` · from ${view.appNo}` : ""}</p>
            </div>
          </div>
          <div className="mt-5">
            <KV
              rows={[
                ["Student ID", view.id],
                ["Father / guardian", view.fatherName],
                ["Date of birth", view.dob ? fmtD(view.dob) : ""],
                ["Gender", readExtra(view.notes || "").gender],
                ["Aadhaar", readExtra(view.notes || "").aadhaar ? fmtAadhaar(readExtra(view.notes || "").aadhaar) : ""],
                ["Mobile", view.mobile],
                ["Programme", view.program],
                ["Teacher", view.teacherId ? teacherName(s, view.teacherId) : "Unassigned"],
                ["Hostel", view.hostel ? roomName(s, view.roomId) : "Day scholar"],
                ["Joined", fmtD(view.joinedAt)],
                ["Course ends", fmtD(view.courseEnd)],
                ["Status", view.status === "Released" ? `Released ${fmtD(view.releasedAt)} — ${view.releaseReason}` : "Active"],
                ["Address", view.address],
                ["Notes", readExtra(view.notes || "").rest || view.releaseRemarks],
              ]}
            />
          </div>
        </Modal>
      )}
    </Panel>
  );
}
