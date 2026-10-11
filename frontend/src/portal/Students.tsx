import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { fmtSize, readDocument, type DocFile } from "../admission/data";
import { MEDIUMS, PROGRAMMES } from "../content";
import { Field, Toggle } from "../forms/ui";
import {
  RELEASE_REASONS,
  daysBetween,
  fmtD,
  inRoom,
  releaseStudent,
  roomName,
  getSnap,
  saveStudent,
  teacherName,
  whenSynced,
  todayStr,
  useDb,
  type PageProps,
  type Student,
  type StudentInput,
} from "./db";
import { IdCardDialog, studentToId } from "./IdCard";
import StudentDocs from "./StudentDocsPanel";
import { STUDENT_DOC_LABELS, addStudentDoc } from "./studentDocStore";
import { downloadText, parseTable } from "./boxIO";
import { xlsxToTable } from "./xlsxRead";
import { detailsToProfile, profileToDetails, type ParentDetails, type StudentDetails } from "./studentDetails";
import { cleanProfile, loadStudentProfile, profileSections, type Profile } from "./studentProfile";
import { buildNotes, findExisting, importStudents, readExtra, rowsFromTable, fmtAadhaar, sampleCsv, studentsToCsv, type ImportRow } from "./studentIO";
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

const YEARS = Array.from({ length: 15 }, (_, i) => String(new Date().getFullYear() - i));

function Section({ children }: { children: string }) {
  return <p className="eyebrow mt-2 border-t border-line pt-4 sm:col-span-2">{children}</p>;
}

function ParentBox({ title, v, onChange }: { title: string; v: ParentDetails; onChange: (k: keyof ParentDetails, val: string) => void }) {
  const inp = (k: keyof ParentDetails, label: string, extra?: { digits?: number }) => (
    <Field label={label}>
      <input
        className="field"
        value={v[k]}
        inputMode={extra?.digits ? "numeric" : undefined}
        maxLength={extra?.digits}
        onChange={(e) => onChange(k, extra?.digits ? e.target.value.replace(/\D/g, "") : e.target.value)}
      />
    </Field>
  );
  return (
    <>
      <Section>{title}</Section>
      {inp("fullName", `${title} — full name`)}
      {inp("mobile", "Mobile", { digits: 10 })}
      {inp("occupation", "Occupation")}
      {inp("qualification", "Qualification")}
      {inp("income", "Annual income (₹)", { digits: 9 })}
    </>
  );
}

function StudentForm({ init, who, onClose }: { init: Student | null; who: string; onClose: () => void }) {
  const s = useDb();
  const [f, setF] = useState<StudentInput>(init ?? blank());
  const x0 = readExtra(init?.notes ?? "");
  const [gender, setGender] = useState(x0.gender);
  const [aadhaar, setAadhaar] = useState(x0.aadhaar);
  const [note, setNote] = useState(x0.rest);
  const [d, setD] = useState<StudentDetails>(profileToDetails(init?.profile));
  // server mode: the extra details are not part of the student list, so they are fetched when the form opens
  const [baseProfile, setBaseProfile] = useState<Profile | null>(init ? (init.profile ?? null) : {});
  const [loadingProfile, setLoadingProfile] = useState(!!init);
  useEffect(() => {
    if (!init) return undefined;
    let alive = true;
    loadStudentProfile(init)
      .then((p) => {
        if (!alive) return;
        setBaseProfile(p);
        setD(profileToDetails(p));
      })
      .catch(() => undefined) // could not load: details stay untouched on save (profile is simply not sent)
      .finally(() => alive && setLoadingProfile(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [showDocs, setShowDocs] = useState(false);
  // new student: documents are picked now and attached the moment the student is saved
  const [pending, setPending] = useState<{ label: string; doc: DocFile }[]>([]);
  const [pLabel, setPLabel] = useState(STUDENT_DOC_LABELS[0]);
  const [pBusy, setPBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const pickPending = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPBusy(true);
    setErr("");
    try {
      const doc = await readDocument(file);
      setPending((p) => [...p, { label: pLabel, doc }]);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Upload failed");
    }
    setPBusy(false);
  };
  const [err, setErr] = useState("");
  const set = <K extends keyof StudentInput>(k: K, v: StudentInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const setDet = <K extends keyof StudentDetails>(k: K, v: StudentDetails[K]) => setD((p) => ({ ...p, [k]: v }));
  const setParent = (who2: "father" | "mother") => (k: keyof ParentDetails, v: string) =>
    setD((p) => ({ ...p, [who2]: { ...p[who2], [k]: v } }));
  const txt = (k: Exclude<keyof StudentDetails, "father" | "mother">, label: string, cls = "") => (
    <Field label={label} className={cls}>
      <input className="field" value={d[k]} onChange={(e) => setDet(k, e.target.value)} />
    </Field>
  );

  const save = async () => {
    if (saving) return;
    if (!f.name.trim()) return setErr("Student name is required");
    if (aadhaar && aadhaar.length !== 12) return setErr("Aadhaar must be 12 digits");
    if (d.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email.trim())) return setErr("Email address looks wrong");
    if (f.hostel && f.roomId) {
      const room = s.rooms.find((r) => r.id === f.roomId);
      const n = inRoom(s, f.roomId).filter((x) => x.id !== f.id).length;
      if (room && n >= room.capacity) return setErr(`${room.name} is already full (${room.capacity} beds)`);
    }
    const { docs: _docs, profile: _old, ...rest } = f; // documents are saved separately, the moment they are uploaded
    const profile = baseProfile ? cleanProfile(detailsToProfile(d, baseProfile, { gender })) : undefined;
    setSaving(true);
    const savedId = saveStudent({ ...rest, name: f.name.trim(), notes: buildNotes(gender, aadhaar, note.trim()), ...(profile ? { profile } : {}) }, who);
    if (!init && pending.length) {
      try {
        await whenSynced(); // server mode: wait until the student exists on the server
        const me = getSnap().students.find((x) => x.id === savedId) ?? [...getSnap().students].reverse().find((x) => x.name === f.name.trim() && x.mobile === f.mobile);
        if (!me) throw new Error("not found");
        let failed = 0;
        for (const p of pending) if (await addStudentDoc(me, p.label, p.doc, who)) failed += 1;
        if (failed) toast(`Student added, but ${failed} document${failed > 1 ? "s" : ""} could not be uploaded — open Edit → Show documents`, "warn");
        else toast(`Student added with ${pending.length} document${pending.length > 1 ? "s" : ""}`);
      } catch {
        toast("Student added, but the documents could not be attached — open Edit → Show documents to upload them", "warn");
      }
      setSaving(false);
      onClose();
      return;
    }
    setSaving(false);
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
          <Btn onClick={save} disabled={loadingProfile || saving}>{loadingProfile ? "Loading…" : saving ? "Saving…" : "Save student"}</Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Section>Student</Section>
        <Field label="Student name" required className="sm:col-span-2">
          <input className="field" value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Date of birth"><input type="date" className="field" value={f.dob} max={todayStr()} onChange={(e) => set("dob", e.target.value)} /></Field>
        <Field label="Gender" group>
          <Toggle options={["Male", "Female"]} value={gender} onChange={setGender} />
        </Field>
        <Field label="Mobile"><input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} /></Field>
        {txt("email", "Email")}
        <Field label="Aadhaar number (student)"><input className="field" inputMode="numeric" maxLength={12} value={aadhaar} onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, ""))} /></Field>

        <Section>Admission</Section>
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

        <Section>Address</Section>
        <Field label="Address (house / street)" className="sm:col-span-2"><input className="field" value={f.address} onChange={(e) => set("address", e.target.value)} /></Field>
        {txt("mohalla", "Mohalla / area")}
        {txt("corporation", "Ward / corporation")}
        {txt("city", "City / village")}
        {txt("taluqa", "Taluqa")}
        {txt("district", "District")}
        {txt("state", "State")}
        <Field label="PIN code"><input className="field" inputMode="numeric" maxLength={6} value={d.pin} onChange={(e) => setDet("pin", e.target.value.replace(/\D/g, ""))} /></Field>

        <ParentBox title="Father / guardian" v={{ ...d.father, fullName: f.fatherName }} onChange={(k, v) => (k === "fullName" ? set("fatherName", v) : setParent("father")(k, v))} />
        <ParentBox title="Mother" v={d.mother} onChange={setParent("mother")} />

        <Section>Education</Section>
        <Field label="Studied in a madrasa before?" group>
          <Toggle options={["Yes", "No"]} value={d.hasMadrasa} onChange={(v) => setDet("hasMadrasa", v)} />
        </Field>
        <div />
        {d.hasMadrasa === "Yes" && (
          <>
            {txt("prevMadrasa", "Previous madrasa name")}
            <Field label="Year last attended">
              <select className="field" value={d.yearLast} onChange={(e) => setDet("yearLast", e.target.value)}>
                <option value="">Select</option>
                {YEARS.map((y) => <option key={y}>{y}</option>)}
              </select>
            </Field>
            {txt("course", "Course / study details", "sm:col-span-2")}
          </>
        )}
        <Field label="Studies in a school?" group>
          <Toggle options={["Yes", "No"]} value={d.modern} onChange={(v) => setDet("modern", v)} />
        </Field>
        <div />
        {d.modern === "Yes" && (
          <>
            {txt("schoolName", "School name")}
            <Field label="Medium">
              <select className="field" value={d.medium} onChange={(e) => setDet("medium", e.target.value)}>
                <option value="">Select</option>
                {MEDIUMS.map((m) => <option key={m}>{m}</option>)}
              </select>
            </Field>
            {txt("standard", "Standard / class")}
            <Field label="TC / marksheet" group>
              <Toggle options={["Submitted", "Not Submitted"]} value={d.tc} onChange={(v) => setDet("tc", v)} />
            </Field>
          </>
        )}

        <Section>Notes &amp; documents</Section>
        <Field label="Notes" className="sm:col-span-2"><textarea className="field resize-y" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        {init ? (
          <div className="sm:col-span-2">
            <Btn variant="line" onClick={() => setShowDocs((v) => !v)}>{showDocs ? "Hide documents" : "Show documents"}</Btn>
            {showDocs && <div className="mt-4"><StudentDocs student={init} who={who} /></div>}
          </div>
        ) : (
          <div className="border-t border-line pt-5 sm:col-span-2">
            <p className="eyebrow">Upload documents</p>
            <p className="mt-1 text-sm text-muted">Optional. Photo (JPG / PNG) or PDF up to 1.5 MB each — they are saved together with the student.</p>
            <div className="mt-3 flex flex-wrap items-end gap-3 border border-line bg-cream/60 p-4">
              <Field label="Document type" className="min-w-[220px] flex-1">
                <select className="field" value={pLabel} onChange={(e) => setPLabel(e.target.value)}>
                  {STUDENT_DOC_LABELS.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </select>
              </Field>
              <label className={`cursor-pointer px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-paper transition ${pBusy ? "bg-muted" : "bg-sage hover:bg-sage-deep"}`}>
                {pBusy ? "Reading…" : "Choose file"}
                <input type="file" accept="image/*,application/pdf" className="hidden" disabled={pBusy} onChange={pickPending} />
              </label>
            </div>
            {pending.length > 0 && (
              <ul className="mt-3 divide-y divide-line border border-line">
                {pending.map((p, i) => (
                  <li key={i} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink">{p.label}</p>
                      <p className="truncate text-xs text-muted">{p.doc.name} · {fmtSize(p.doc.size)}</p>
                    </div>
                    <Btn size="sm" variant="ghost" onClick={() => setPending((x) => x.filter((_, j) => j !== i))}>Remove</Btn>
                  </li>
                ))}
              </ul>
            )}
          </div>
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

function DetailRows({ student }: { student: Student }) {
  const [p, setP] = useState<Profile | null>(null);
  useEffect(() => {
    let alive = true;
    loadStudentProfile(student)
      .then((x) => alive && setP(x))
      .catch(() => alive && setP({}));
    return () => {
      alive = false;
    };
  }, [student]);
  if (!p) return <p className="mt-4 border-t border-line pt-4 text-xs text-muted">Loading details…</p>;
  const sections = profileSections(p);
  if (!sections.length) return null;
  return (
    <div className="mt-4 space-y-4 border-t border-line pt-4">
      {sections.map((sec) => (
        <div key={sec.title}>
          <p className="eyebrow mb-1">{sec.title}</p>
          <KV rows={sec.rows.filter(([, v]) => v)} />
        </div>
      ))}
    </div>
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
  const [docsOf, setDocsOf] = useState<Student | null>(null);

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
                    <Btn size="sm" variant="line" onClick={() => setDocsOf(x)}>Documents</Btn>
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
      {docsOf && (
        <Modal title={`Documents — ${docsOf.name}`} wide onClose={() => setDocsOf(null)} footer={<Btn onClick={() => setDocsOf(null)}>Close</Btn>}>
          <StudentDocs student={docsOf} who={who} />
        </Modal>
      )}
      {idCards && <IdCardDialog people={idCards.map((x) => studentToId(s, x, who))} onClose={() => setIdCards(null)} />}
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
            <DetailRows student={view} />
          </div>
        </Modal>
      )}
    </Panel>
  );
}
