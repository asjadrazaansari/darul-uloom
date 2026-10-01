import { useState } from "react";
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
    saveStudent({ ...f, name: f.name.trim() }, who);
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
      </div>
      {err && <p className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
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

  const list = s.students.filter(
    (x) =>
      (tab === "All" || x.status === tab) &&
      (teacher === "all" || (teacher === "none" ? !x.teacherId : x.teacherId === teacher)) &&
      (stay === "all" || (stay === "hostel" ? x.hostel : !x.hostel)) &&
      (prog === "all" || x.program === prog) &&
      (!jf || x.joinedAt >= jf) &&
      (!jt || x.joinedAt <= jt) &&
      `${x.id} ${x.name} ${x.fatherName} ${x.mobile} ${x.program}`.toLowerCase().includes(q.toLowerCase())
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
                ["Mobile", view.mobile],
                ["Programme", view.program],
                ["Teacher", view.teacherId ? teacherName(s, view.teacherId) : "Unassigned"],
                ["Hostel", view.hostel ? roomName(s, view.roomId) : "Day scholar"],
                ["Joined", fmtD(view.joinedAt)],
                ["Course ends", fmtD(view.courseEnd)],
                ["Status", view.status === "Released" ? `Released ${fmtD(view.releasedAt)} — ${view.releaseReason}` : "Active"],
                ["Address", view.address],
                ["Notes", view.notes || view.releaseRemarks],
              ]}
            />
          </div>
        </Modal>
      )}
    </Panel>
  );
}
