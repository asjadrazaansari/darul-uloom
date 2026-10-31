import { useState, type ChangeEvent } from "react";
import { fmtSize, readDocument, type DocFile } from "../admission/data";
import { Field, Toggle } from "../forms/ui";
import {
  TEACHER_DOCS,
  TEACHER_REQUIRED,
  activeStudents,
  fmtD,
  money,
  roomName,
  saveStudent,
  saveTeacher,
  studentsOf,
  teacherOnLeave,
  todayStr,
  uid,
  update,
  useDb,
  type DocMeta,
  type PageProps,
  type Teacher,
  type TeacherInput,
} from "./db";
import { delFile, putFile } from "./files";
import { buildCsv, downloadText } from "./boxIO";
import { IdCardDialog, teacherToId } from "./IdCard";
import { Avatar, Badge, Btn, Empty, Modal, Panel, Stat, TableWrap, td, th, toast } from "./ui";
import { FileViewer } from "./viewer";
import { DateInput } from "../DateInput";

type Form = {
  name: string;
  mobile: string;
  email: string;
  qualification: string;
  subject: string;
  joinedAt: string;
  address: string;
  username: string;
  password: string;
  status: string;
  salary: string;
  dob: string;
  designation: string;
  aadhaar: string;
  pan: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifsc: string;
};

const DESIGNATIONS = ["Principal", "Vice Principal", "Sadar Mudarris", "Naib Sadar", "Mudarris (Teacher)", "Hafiz / Qari", "Mufti", "Nazim", "Clerk / Office", "Other staff"];

function TeacherForm({ init, who, onClose }: { init: Teacher | null; who: string; onClose: () => void }) {
  const s = useDb();
  const [f, setF] = useState<Form>({
    name: init?.name ?? "",
    mobile: init?.mobile ?? "",
    email: init?.email ?? "",
    qualification: init?.qualification ?? "",
    subject: init?.subject ?? "",
    joinedAt: init?.joinedAt ?? todayStr(),
    address: init?.address ?? "",
    username: init?.username ?? "",
    password: "",
    status: init?.status ?? "Active",
    salary: init?.salary ? String(init.salary) : "",
    dob: init?.dob ?? "",
    designation: init?.designation ?? "",
    aadhaar: init?.aadhaar ?? "",
    pan: init?.pan ?? "",
    bankName: init?.bankName ?? "",
    accountHolder: init?.accountHolder ?? "",
    accountNumber: init?.accountNumber ?? "",
    ifsc: init?.ifsc ?? "",
  });
  const [files, setFiles] = useState<Record<string, DocFile>>({});
  const [skipDocs, setSkipDocs] = useState(false);
  const [busyDoc, setBusyDoc] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof Form, v: string) => setF((p) => ({ ...p, [k]: v }));

  const pick = async (label: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusyDoc(label);
    setErr("");
    try {
      const d = await readDocument(file);
      setFiles((p) => ({ ...p, [label]: d }));
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Upload failed");
    }
    setBusyDoc("");
  };

  const save = async () => {
    const u = f.username.trim().toLowerCase();
    if (!f.name.trim()) return setErr("Teacher name is required");
    if (!/^[a-z0-9._-]{3,}$/.test(u)) return setErr("Username: at least 3 letters / numbers (a-z, 0-9, . _ -)");
    if (u === s.settings.adminUser.toLowerCase() || s.teachers.some((t) => t.id !== init?.id && t.username.toLowerCase() === u))
      return setErr("This username is already taken");
    if (f.aadhaar && f.aadhaar.length !== 12) return setErr("Aadhaar number must be 12 digits");
    if (f.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(f.pan)) return setErr("PAN number looks wrong (format: ABCDE1234F)");
    if (f.accountNumber && !/^\d{9,18}$/.test(f.accountNumber)) return setErr("Account number must be 9 to 18 digits");
    if (f.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.ifsc)) return setErr("IFSC code looks wrong (format: SBIN0001234)");
    if (f.dob && f.dob > todayStr()) return setErr("Date of birth cannot be in the future");
    if (!init && f.password.length < 6) return setErr("Set a password of at least 6 characters");
    if (init && f.password && f.password.length < 6) return setErr("New password must be at least 6 characters");
    const missing = TEACHER_REQUIRED.filter((l) => !files[l]);
    if (!init && missing.length && !skipDocs) {
      return setErr(`Please upload: ${missing.join(", ")} — or tick “I will upload the documents later”.`);
    }

    setSaving(true);
    const input: TeacherInput = {
      id: init?.id,
      name: f.name.trim(),
      mobile: f.mobile,
      email: f.email.trim(),
      qualification: f.qualification.trim(),
      subject: f.subject.trim(),
      joinedAt: f.joinedAt,
      address: f.address.trim(),
      username: u,
      status: f.status as "Active" | "Inactive",
      salary: Number(f.salary.replace(/\D/g, "")) || 0,
      dob: f.dob,
      designation: f.designation.trim(),
      aadhaar: f.aadhaar,
      pan: f.pan,
      bankName: f.bankName.trim(),
      accountHolder: f.accountHolder.trim(),
      accountNumber: f.accountNumber,
      ifsc: f.ifsc,
    };
    let ok = true;
    if (init) {
      ok = await saveTeacher(input, f.password, who);
      if (ok) toast("Teacher updated");
    } else {
      const id = uid("tch");
      const docs: DocMeta[] = [];
      for (const [label, d] of Object.entries(files)) {
        const did = uid("doc");
        await putFile(`teacher:${id}:${did}`, d.data);
        docs.push({ id: did, label, name: d.name, type: d.type, size: d.size, addedAt: new Date().toISOString() });
      }
      ok = await saveTeacher(input, f.password, who, { id, docs });
      if (ok) toast(`Teacher added with ${docs.length} document${docs.length === 1 ? "" : "s"} — login: ${u}`);
    }
    setSaving(false);
    if (ok) onClose(); // when the server refused, the form stays open and the reason is shown in a message
  };

  return (
    <Modal
      title={init ? `Edit ${init.name}` : "Add teacher (Ustaz)"}
      wide
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save teacher"}
          </Btn>
        </>
      }
    >
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name" required>
            <input className="field" value={f.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Designation (post)">
            <input className="field" list="teacher-designations" value={f.designation} onChange={(e) => set("designation", e.target.value)} placeholder="e.g. Principal, Sadar Mudarris" />
            <datalist id="teacher-designations">
              {DESIGNATIONS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>
          <Field label="Date of birth">
            <DateInput className="field" max={todayStr()} value={f.dob} onChange={(e) => set("dob", e.target.value)} />
          </Field>
          <Field label="Aadhaar number">
            <input className="field" inputMode="numeric" maxLength={12} value={f.aadhaar} onChange={(e) => set("aadhaar", e.target.value.replace(/\D/g, ""))} placeholder="12 digits" />
          </Field>
          <Field label="PAN number">
            <input className="field" maxLength={10} value={f.pan} onChange={(e) => set("pan", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="ABCDE1234F" />
          </Field>
          <Field label="Bank name">
            <input className="field" maxLength={100} value={f.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder="e.g. State Bank of India" />
          </Field>
          <Field label="Account holder name">
            <input className="field" maxLength={120} value={f.accountHolder} onChange={(e) => set("accountHolder", e.target.value)} placeholder="Name as on the bank account" />
          </Field>
          <Field label="Account number">
            <input className="field" inputMode="numeric" maxLength={18} value={f.accountNumber} onChange={(e) => set("accountNumber", e.target.value.replace(/\D/g, ""))} placeholder="9 to 18 digits" />
          </Field>
          <Field label="IFSC code">
            <input className="field" maxLength={11} value={f.ifsc} onChange={(e) => set("ifsc", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="SBIN0001234" />
          </Field>
          <Field label="Subject / responsibility">
            <input className="field" value={f.subject} onChange={(e) => set("subject", e.target.value)} placeholder="e.g. Hifz & Tajweed" />
          </Field>
          <Field label="Mobile">
            <input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label="Email">
            <input className="field" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label="Qualification">
            <input className="field" value={f.qualification} onChange={(e) => set("qualification", e.target.value)} />
          </Field>
          <Field label="Joined on">
            <DateInput className="field" value={f.joinedAt} onChange={(e) => set("joinedAt", e.target.value)} />
          </Field>
          <Field label="Monthly salary (₹)">
            <input className="field" inputMode="numeric" value={f.salary} onChange={(e) => set("salary", e.target.value.replace(/\D/g, ""))} placeholder="e.g. 18000" />
          </Field>
          <Field label="Address">
            <input className="field" value={f.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
        </div>

        <div className="border border-line bg-cream/60 p-4">
          <p className="eyebrow">Teacher portal login</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Username" required>
              <input className="field" value={f.username} onChange={(e) => set("username", e.target.value)} autoComplete="off" />
            </Field>
            <Field label={init ? "New password (leave empty to keep)" : "Password"} required={!init}>
              <input className="field" type="text" value={f.password} onChange={(e) => set("password", e.target.value)} autoComplete="new-password" placeholder="min 6 characters" />
            </Field>
          </div>
          <Field label="Account status" group className="mt-4">
            <Toggle options={["Active", "Inactive"]} value={f.status} onChange={(v) => set("status", v)} />
          </Field>
        </div>

        {!init ? (
          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="eyebrow">Documents</p>
                <p className="mt-1 text-sm text-muted">Upload a photo (JPG / PNG) or PDF up to 1.5 MB for each document.</p>
              </div>
              <Badge tone={TEACHER_REQUIRED.every((l) => files[l]) ? "sage" : "gold"}>
                {TEACHER_REQUIRED.filter((l) => files[l]).length} / {TEACHER_REQUIRED.length} required uploaded
              </Badge>
            </div>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {TEACHER_DOCS.map((label) => {
                const d = files[label];
                const req = TEACHER_REQUIRED.includes(label);
                return (
                  <li key={label} className={`flex items-center gap-3 border p-3 ${d ? "border-sage bg-sage/5" : "border-line bg-paper"}`}>
                    <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden border border-line bg-cream">
                      {d ? (
                        d.type === "application/pdf" ? (
                          <span className="text-xs font-bold text-[#8a6a3b]">PDF</span>
                        ) : (
                          <img src={d.data} alt="" className="h-full w-full object-cover" />
                        )
                      ) : (
                        <span className="text-xl text-gold">+</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-2 text-sm font-medium text-ink">
                        {label}
                        {req && <span className="text-[9px] uppercase tracking-[0.14em] text-gold">Required</span>}
                      </p>
                      <p className="truncate text-xs text-muted">{d ? `${d.name} · ${fmtSize(d.size)}` : "Not uploaded"}</p>
                      <div className="mt-1.5 flex items-center gap-3">
                        <label className={`cursor-pointer px-3 py-1 text-[10px] uppercase tracking-[0.16em] text-paper transition ${busyDoc === label ? "bg-muted" : "bg-sage hover:bg-sage-deep"}`}>
                          {busyDoc === label ? "Uploading…" : d ? "Replace" : "Upload"}
                          <input type="file" accept="image/*,application/pdf" className="hidden" disabled={busyDoc === label} onChange={(e) => pick(label, e)} />
                        </label>
                        {d && (
                          <button
                            type="button"
                            className="text-[10px] uppercase tracking-[0.16em] text-[#9a5a3a]"
                            onClick={() =>
                              setFiles((p) => {
                                const n = { ...p };
                                delete n[label];
                                return n;
                              })
                            }
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            <label className="mt-4 flex cursor-pointer items-start gap-3 border border-line bg-paper px-4 py-3 text-sm text-muted">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-sage" checked={skipDocs} onChange={(e) => setSkipDocs(e.target.checked)} />
              <span>I do not have all the required documents right now — I will upload them later (the dashboard will keep reminding me).</span>
            </label>
          </div>
        ) : (
          <p className="border-l-2 border-gold bg-cream px-4 py-3 text-sm text-muted">
            To add, replace or view this teacher's documents, use the <span className="font-semibold text-ink">Documents</span> button in the Teachers list.
          </p>
        )}
      </div>
      {err && <p className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
    </Modal>
  );
}

function DocsModal({ teacherId, who, onClose }: { teacherId: string; who: string; onClose: () => void }) {
  const s = useDb();
  const t = s.teachers.find((x) => x.id === teacherId);
  const [label, setLabel] = useState(TEACHER_DOCS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [view, setView] = useState<{ key: string; name: string; type: string } | null>(null);
  if (!t) return null;

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const doc = await readDocument(file);
      const id = uid("doc");
      await putFile(`teacher:${t.id}:${id}`, doc.data);
      update(
        (c) => {
          c.teachers.find((x) => x.id === t.id)?.docs.push({ id, label, name: doc.name, type: doc.type, size: doc.size, addedAt: new Date().toISOString() });
        },
        who,
        `Uploaded ${label} for ${t.name}`
      );
      toast(`${label} uploaded`);
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Upload failed");
    }
    setBusy(false);
  };

  const remove = async (id: string, name: string) => {
    if (!window.confirm(`Delete ${name}?`)) return;
    await delFile(`teacher:${t.id}:${id}`);
    update(
      (c) => {
        const x = c.teachers.find((y) => y.id === t.id);
        if (x) x.docs = x.docs.filter((d) => d.id !== id);
      },
      who,
      `Deleted a document of ${t.name}`
    );
  };

  return (
    <Modal title={`Documents — ${t.name}`} wide onClose={onClose} footer={<Btn onClick={onClose}>Done</Btn>}>
      <div className="grid gap-2 sm:grid-cols-4">
        {TEACHER_REQUIRED.map((l) => {
          const ok = t.docs.some((d) => d.label === l);
          return (
            <div key={l} className={`border px-3 py-2 text-xs ${ok ? "border-sage bg-sage/10 text-sage-deep" : "border-[#e3c3ad] bg-[#f8ece3] text-[#9a5a3a]"}`}>
              {ok ? "✓" : "○"} {l}
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-end gap-3 border border-line bg-cream/60 p-4">
        <Field label="Document type" className="min-w-[220px] flex-1">
          <select className="field" value={label} onChange={(e) => setLabel(e.target.value)}>
            {TEACHER_DOCS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </Field>
        <label className={`cursor-pointer px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-paper transition ${busy ? "bg-muted" : "bg-sage hover:bg-sage-deep"}`}>
          {busy ? "Uploading…" : "Upload file"}
          <input type="file" accept="image/*,application/pdf" className="hidden" disabled={busy} onChange={upload} />
        </label>
      </div>
      <p className="mt-2 text-xs text-muted">Photo (JPG / PNG) or PDF up to 1.5 MB.</p>
      {err && <p className="mt-3 text-sm text-[#9a5a3a]">{err}</p>}
      {t.docs.length === 0 ? (
        <Empty text="No documents uploaded yet." />
      ) : (
        <ul className="mt-5 divide-y divide-line border border-line">
          {t.docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{d.label}</p>
                <p className="truncate text-xs text-muted">
                  {d.name} · {fmtSize(d.size)} · {fmtD(d.addedAt)}
                </p>
              </div>
              <Btn size="sm" variant="line" onClick={() => setView({ key: `teacher:${t.id}:${d.id}`, name: d.name, type: d.type })}>
                View
              </Btn>
              <Btn size="sm" variant="ghost" onClick={() => remove(d.id, d.label)}>
                Delete
              </Btn>
            </li>
          ))}
        </ul>
      )}
      {view && <FileViewer fileKey={view.key} name={view.name} type={view.type} onClose={() => setView(null)} />}
    </Modal>
  );
}

function StudentsModal({ teacherId, who, onClose, go }: { teacherId: string; who: string; onClose: () => void; go: PageProps["go"] }) {
  const s = useDb();
  const t = s.teachers.find((x) => x.id === teacherId);
  const [pick, setPick] = useState("");
  if (!t) return null;
  const mine = studentsOf(s, t.id);
  const others = activeStudents(s).filter((x) => x.teacherId !== t.id);
  const setT = (id: string, to: string, text: string) => {
    const st = s.students.find((x) => x.id === id);
    if (st) saveStudent({ ...st, teacherId: to }, who);
    toast(text);
  };
  return (
    <Modal
      title={`${t.name} — students (${mine.length})`}
      wide
      onClose={onClose}
      footer={
        <>
          <Btn
            variant="line"
            onClick={() => {
              onClose();
              go("assign");
            }}
          >
            Open Student Assignment
          </Btn>
          <Btn
            variant="line"
            disabled={mine.length === 0}
            onClick={() => {
              const dmy = (d: string) => (d ? fmtD(d) : "");
              downloadText(
                `students-of-${t.name.trim().replace(/\s+/g, "-").toLowerCase()}-${todayStr()}.csv`,
                buildCsv([
                  ["Sr", "Student ID", "Name", "Father / Guardian", "Mobile", "Programme", "Hostel / Day", "Joined On", "Course Ends"],
                  ...mine.map((x, i) => [
                    i + 1,
                    x.id,
                    x.name,
                    x.fatherName,
                    x.mobile,
                    x.program,
                    x.hostel ? (x.roomId ? `Hostel · ${roomName(s, x.roomId)}` : "Hostel") : "Day scholar",
                    dmy(x.joinedAt),
                    dmy(x.courseEnd),
                  ]),
                ])
              );
            }}
          >
            Download list ({mine.length})
          </Btn>
          <Btn onClick={onClose}>Done</Btn>
        </>
      }
    >
      <div className="flex flex-wrap items-end gap-3 border border-line bg-cream/60 p-4">
        <Field label="Assign a student to this teacher" className="min-w-[240px] flex-1">
          <select className="field" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Select a student…</option>
            {others.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({x.id}) — {x.teacherId ? `now with ${s.teachers.find((y) => y.id === x.teacherId)?.name}` : "unassigned"}
              </option>
            ))}
          </select>
        </Field>
        <Btn
          disabled={!pick}
          onClick={() => {
            setT(pick, t.id, "Student assigned");
            setPick("");
          }}
        >
          Assign
        </Btn>
      </div>
      {mine.length === 0 ? (
        <Empty text="No students assigned to this teacher yet." />
      ) : (
        <ul className="mt-5 divide-y divide-line border border-line">
          {mine.map((x) => (
            <li key={x.id} className="flex items-center gap-3 px-4 py-2.5">
              <Avatar name={x.name} photo={x.photo} size={34} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{x.name}</p>
                <p className="text-xs text-muted">
                  {x.id} · {x.program}
                </p>
              </div>
              <Btn size="sm" variant="ghost" onClick={() => setT(x.id, "", "Student unassigned")}>
                Unassign
              </Btn>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

export default function Teachers({ who, go, autoAdd }: PageProps) {
  const s = useDb();
  const [form, setForm] = useState<Teacher | null | "new">(autoAdd ? "new" : null);
  const [docs, setDocs] = useState<string | null>(null);
  const [studs, setStuds] = useState<string | null>(null);
  const [idCard, setIdCard] = useState<Teacher | null>(null);
  const [idCards, setIdCards] = useState<Teacher[] | null>(null);
  const [tq, setTq] = useState("");
  const [tstat, setTstat] = useState("all");
  const [tdocs, setTdocs] = useState("all");
  const act = activeStudents(s);
  const unassigned = act.filter((x) => !x.teacherId).length;
  const max = Math.max(1, ...s.teachers.map((t) => studentsOf(s, t.id).length));
  const today = todayStr();
  const bill = s.teachers.filter((t) => t.status === "Active").reduce((a, t) => a + (t.salary || 0), 0);
  const tql = tq.trim().toLowerCase();
  const shown = s.teachers.filter(
    (t) =>
      (tstat === "all" || t.status === tstat) &&
      (tdocs === "all" ||
        (tdocs === "missing"
          ? TEACHER_REQUIRED.some((l) => !t.docs.some((d) => d.label === l))
          : TEACHER_REQUIRED.every((l) => t.docs.some((d) => d.label === l)))) &&
      (!tql || `${t.name} ${t.username} ${t.mobile} ${t.subject} ${t.designation ?? ""} ${t.qualification} ${t.email}`.toLowerCase().includes(tql))
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Teachers" value={s.teachers.length} sub={`${s.teachers.filter((t) => t.status === "Active").length} active`} />
        <Stat label="Students with teachers" value={act.length - unassigned} sub={`of ${act.length} active students`} />
        <Stat label="Unassigned students" value={unassigned} tone={unassigned ? "clay" : "sage"} sub="need a class teacher" onClick={() => go("assign")} />
        <Stat label="Monthly salary bill" value={money(bill)} sub="active teachers" tone="gold" onClick={() => go("payroll")} />
      </div>

      <Panel
        title="Teachers"
        sub="Add teachers with their documents, manage salary, and assign students."
        action={
          <div className="flex flex-wrap gap-2">
            <Btn variant="line" onClick={() => setIdCards(shown)} disabled={shown.length === 0}>
              Print all ID cards ({shown.length})
            </Btn>
            <Btn onClick={() => setForm("new")}>+ Add teacher</Btn>
          </div>
        }
        flush
      >
        {s.teachers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-cream/50 px-5 py-3">
            <input className="field !w-full sm:!w-64" value={tq} onChange={(e) => setTq(e.target.value)} placeholder="Name, mobile, subject, username…" />
            <select className="field !w-auto" value={tstat} onChange={(e) => setTstat(e.target.value)}>
              <option value="all">All staff</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
            <select className="field !w-auto" value={tdocs} onChange={(e) => setTdocs(e.target.value)}>
              <option value="all">Any documents</option>
              <option value="missing">Documents missing</option>
              <option value="complete">Documents complete</option>
            </select>
            {(tq || tstat !== "all" || tdocs !== "all") && (
              <Btn
                size="sm"
                variant="line"
                onClick={() => {
                  setTq("");
                  setTstat("all");
                  setTdocs("all");
                }}
              >
                Clear
              </Btn>
            )}
            <span className="ml-auto text-xs text-muted">
              Showing {shown.length} of {s.teachers.length}
            </span>
          </div>
        )}
        {s.teachers.length === 0 ? (
          <Empty text="No teachers yet. Add a teacher with their documents to give them a login for attendance and leave." action={<Btn onClick={() => setForm("new")}>+ Add teacher</Btn>} />
        ) : shown.length === 0 ? (
          <Empty text="No staff match these filters." />
        ) : (
          <TableWrap min={980}>
            <thead>
              <tr>
                <th className={th}>Teacher</th>
                <th className={th}>Designation / Subject</th>
                <th className={th}>Students</th>
                <th className={th}>Documents</th>
                <th className={th}>Salary / month</th>
                <th className={th}>Login</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => {
                const n = studentsOf(s, t.id).length;
                const have = TEACHER_REQUIRED.filter((l) => t.docs.some((d) => d.label === l)).length;
                const onLeave = teacherOnLeave(s, t.id, today);
                const pending = s.teacherLeaves.some((l) => l.teacherId === t.id && l.status === "Pending");
                return (
                  <tr key={t.id} className="transition hover:bg-cream/50">
                    <td className={td}>
                      <div className="flex items-center gap-3">
                        <Avatar name={t.name} size={38} />
                        <div>
                          <p className="font-medium">{t.name}</p>
                          <p className="text-xs text-muted">
                            {t.mobile || "no mobile"}
                            {t.qualification ? ` · ${t.qualification}` : ""}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {onLeave && <Badge tone="gold">On leave till {fmtD(onLeave.to)}</Badge>}
                            {pending && <Badge tone="muted">Leave requested</Badge>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className={td}>
                      {t.designation && <p className="font-medium">{t.designation}</p>}
                      <p className={t.designation ? "text-xs text-muted" : ""}>{t.subject || (t.designation ? "" : "—")}</p>
                    </td>
                    <td className={td}>
                      <button onClick={() => setStuds(t.id)} className="block w-32 text-left">
                        <span className="font-display text-2xl text-sage-deep">{n}</span>
                        <span className="ml-1 text-xs text-muted">students</span>
                        <span className="mt-1 block h-1 bg-linen">
                          <span className="block h-full bg-sage" style={{ width: `${(n / max) * 100}%` }} />
                        </span>
                      </button>
                    </td>
                    <td className={td}>
                      <Badge tone={have === TEACHER_REQUIRED.length ? "sage" : "gold"}>
                        {have} / {TEACHER_REQUIRED.length} required
                      </Badge>
                      <span className="ml-2 text-xs text-muted">{t.docs.length} files</span>
                    </td>
                    <td className={td}>{t.salary ? <span className="font-medium">{money(t.salary)}</span> : <Badge tone="clay">Not set</Badge>}</td>
                    <td className={td}>
                      <p className="text-sm">{t.username}</p>
                      <Badge tone={t.status === "Active" ? "sage" : "muted"}>{t.status}</Badge>
                    </td>
                    <td className={`${td} text-right`}>
                      <div className="flex flex-wrap justify-end gap-2">
                        <Btn size="sm" variant="line" onClick={() => setDocs(t.id)}>
                          Documents
                        </Btn>
                        <Btn size="sm" variant="line" onClick={() => setStuds(t.id)}>
                          Students
                        </Btn>
                        <Btn size="sm" variant="line" onClick={() => setIdCard(t)}>
                          ID card
                        </Btn>
                        <Btn size="sm" variant="line" onClick={() => setForm(t)}>
                          Edit
                        </Btn>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      {form && <TeacherForm key={form === "new" ? "n" : form.id} init={form === "new" ? null : form} who={who} onClose={() => setForm(null)} />}
      {idCard && <IdCardDialog people={[teacherToId(idCard, who)]} onClose={() => setIdCard(null)} />}
      {idCards && <IdCardDialog people={idCards.map((t) => teacherToId(t, who))} onClose={() => setIdCards(null)} />}
      {docs && <DocsModal teacherId={docs} who={who} onClose={() => setDocs(null)} />}
      {studs && <StudentsModal teacherId={studs} who={who} go={go} onClose={() => setStuds(null)} />}
    </div>
  );
}
