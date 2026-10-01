import { useState } from "react";
import { Field } from "../forms/ui";
import {
  activeStudents,
  daysBetween,
  hostelStudents,
  inRoom,
  roomName,
  teacherName,
  todayStr,
  uid,
  update,
  useDb,
  type PageProps,
  type Room,
  type Student,
} from "./db";
import { Avatar, Badge, Btn, Empty, Modal, Panel, Stat, toast } from "./ui";
import { CourseChip, ReleaseDialog } from "./Students";

function RoomForm({ init, who, onClose }: { init: Room | null; who: string; onClose: () => void }) {
  const [f, setF] = useState({ name: init?.name ?? "", block: init?.block ?? "", capacity: String(init?.capacity ?? 4), notes: init?.notes ?? "" });
  const save = () => {
    const cap = Number(f.capacity);
    if (!f.name.trim() || !cap || cap < 1) return toast("Enter a room name and a capacity of at least 1", "warn");
    update(
      (c) => {
        if (init) {
          const r = c.rooms.find((x) => x.id === init.id);
          if (r) Object.assign(r, { name: f.name.trim(), block: f.block.trim(), capacity: cap, notes: f.notes.trim() });
        } else c.rooms.push({ id: uid("rm"), name: f.name.trim(), block: f.block.trim(), capacity: cap, notes: f.notes.trim() });
      },
      who,
      `${init ? "Updated" : "Added"} hostel room ${f.name.trim()}`
    );
    toast(init ? "Room updated" : "Room added");
    onClose();
  };
  return (
    <Modal title={init ? `Edit ${init.name}` : "Add hostel room"} onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save room</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Room name / number" required><input className="field" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Room 5" /></Field>
        <Field label="Floor / block"><input className="field" value={f.block} onChange={(e) => setF({ ...f, block: e.target.value })} placeholder="e.g. First Floor" /></Field>
        <Field label="Capacity (beds)" required><input className="field" inputMode="numeric" value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Notes" className="sm:col-span-2"><input className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="e.g. Near the wudu area" /></Field>
      </div>
    </Modal>
  );
}

function AddOccupant({ room, who, onClose }: { room: Room; who: string; onClose: () => void }) {
  const s = useDb();
  const [sid, setSid] = useState("");
  const cands = activeStudents(s)
    .filter((x) => x.roomId !== room.id)
    .sort((a, b) => Number(b.hostel && !b.roomId) - Number(a.hostel && !a.roomId));
  const add = () => {
    const st = s.students.find((x) => x.id === sid);
    if (!st) return toast("Select a student", "warn");
    if (inRoom(s, room.id).length >= room.capacity) return toast(`${room.name} is full`, "warn");
    update(
      (c) => {
        const x = c.students.find((y) => y.id === sid);
        if (x) {
          x.hostel = true;
          x.roomId = room.id;
        }
      },
      who,
      `Placed ${st.name} in ${room.name}`
    );
    toast(`${st.name} added to ${room.name}`);
    onClose();
  };
  return (
    <Modal title={`Add to ${room.name}`} onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={add}>Add to room</Btn></>}>
      <Field label="Student">
        <select className="field" value={sid} onChange={(e) => setSid(e.target.value)}>
          <option value="">Select a student…</option>
          {cands.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} ({x.id}) — {x.roomId ? `now in ${roomName(s, x.roomId)}` : x.hostel ? "hostel, no room" : "day scholar"}
            </option>
          ))}
        </select>
      </Field>
      <p className="mt-3 text-xs text-muted">Choosing a student who is already in another room moves them here.</p>
    </Modal>
  );
}

export default function Hostel({ who }: PageProps) {
  const s = useDb();
  const [form, setForm] = useState<Room | null | "new">(null);
  const [addTo, setAddTo] = useState<Room | null>(null);
  const [rel, setRel] = useState<Student | null>(null);

  const hs = hostelStudents(s);
  const placed = hs.filter((x) => x.roomId).length;
  const cap = s.rooms.reduce((a, r) => a + r.capacity, 0);
  const unplaced = hs.filter((x) => !x.roomId);
  const dueSoon = activeStudents(s)
    .filter((x) => x.courseEnd && daysBetween(todayStr(), x.courseEnd) <= s.settings.alertDays && (x.hostel || x.roomId))
    .sort((a, b) => a.courseEnd.localeCompare(b.courseEnd));

  const assign = (st: Student, roomId: string) => {
    const room = s.rooms.find((r) => r.id === roomId);
    if (!room) return;
    if (inRoom(s, roomId).length >= room.capacity) return toast(`${room.name} is full`, "warn");
    update((c) => { const x = c.students.find((y) => y.id === st.id); if (x) x.roomId = roomId; }, who, `Placed ${st.name} in ${room.name}`);
    toast(`${st.name} placed in ${room.name}`);
  };
  const vacate = (st: Student) => {
    update((c) => { const x = c.students.find((y) => y.id === st.id); if (x) x.roomId = ""; }, who, `Removed ${st.name} from ${roomName(s, st.roomId)}`);
    toast(`${st.name} removed from the room`);
  };
  const del = (r: Room) => {
    if (inRoom(s, r.id).length) return toast("Move the students out of this room first", "warn");
    if (!window.confirm(`Delete ${r.name}?`)) return;
    update((c) => { c.rooms = c.rooms.filter((x) => x.id !== r.id); }, who, `Deleted hostel room ${r.name}`);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Hostel students" value={hs.length} sub={`${activeStudents(s).length - hs.length} day scholars`} />
        <Stat label="Rooms" value={s.rooms.length} sub={`${cap} beds in total`} />
        <Stat label="Occupied beds" value={placed} sub={`${Math.max(0, cap - placed)} vacant`} tone="gold" />
        <Stat label="Need a room" value={unplaced.length} sub="hostel students without a room" tone={unplaced.length ? "clay" : "sage"} />
      </div>

      {(dueSoon.length > 0 || unplaced.length > 0) && (
        <Panel title="Alerts" sub="Release due and unplaced students" flush>
          <ul className="divide-y divide-line">
            {unplaced.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <Badge tone="gold">No room</Badge>
                <span className="flex-1 text-sm">{x.name} is marked for hostel but has no room.</span>
                <select className="field !w-auto" value="" onChange={(e) => e.target.value && assign(x, e.target.value)}>
                  <option value="">Assign to room…</option>
                  {s.rooms.map((r) => { const n = inRoom(s, r.id).length; return <option key={r.id} value={r.id} disabled={n >= r.capacity}>{r.name} ({n}/{r.capacity})</option>; })}
                </select>
              </li>
            ))}
            {dueSoon.map((x) => {
              const d = daysBetween(todayStr(), x.courseEnd);
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <Badge tone={d < 0 ? "clay" : "gold"}>{d < 0 ? "Overdue" : `In ${d} days`}</Badge>
                  <span className="flex-1 text-sm">
                    {x.name} — course {d < 0 ? "ended" : "ends"} on <span className="font-medium">{x.courseEnd}</span>
                    {x.roomId ? ` · ${roomName(s, x.roomId)}` : ""}
                  </span>
                  <Btn size="sm" variant="gold" onClick={() => setRel(x)}>Release</Btn>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}

      <Panel title="Rooms & occupants" sub="Who is staying in which room" action={<Btn onClick={() => setForm("new")}>+ Add room</Btn>}>
        {s.rooms.length === 0 ? (
          <Empty text="No hostel rooms yet. Add your rooms with their capacity, then place students in them." action={<Btn onClick={() => setForm("new")}>+ Add first room</Btn>} />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
            {s.rooms.map((r) => {
              const occ = inRoom(s, r.id);
              const pct = Math.min(100, (occ.length / r.capacity) * 100);
              const over = occ.length > r.capacity;
              return (
                <div key={r.id} className="flex flex-col border border-line bg-paper">
                  <div className="flex items-start justify-between gap-3 border-b border-line bg-cream/60 px-4 py-3">
                    <div>
                      <p className="font-display text-2xl leading-tight text-ink">{r.name}</p>
                      <p className="text-xs text-muted">{r.block || "—"}{r.notes ? ` · ${r.notes}` : ""}</p>
                    </div>
                    <Badge tone={over ? "clay" : occ.length === r.capacity ? "gold" : "sage"}>{occ.length} / {r.capacity}</Badge>
                  </div>
                  <div className="h-1.5 bg-linen"><div className={`h-full transition-all duration-700 ${over ? "bg-[#b9704f]" : occ.length === r.capacity ? "bg-gold" : "bg-sage"}`} style={{ width: `${pct}%` }} /></div>
                  <ul className="flex-1 divide-y divide-line">
                    {occ.length === 0 && <li className="px-4 py-5 text-center text-xs text-muted">Empty room</li>}
                    {occ.map((x) => (
                      <li key={x.id} className="flex items-center gap-3 px-4 py-2.5">
                        <Avatar name={x.name} photo={x.photo} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{x.name}</p>
                          <p className="truncate text-xs text-muted">{x.program} · {teacherName(s, x.teacherId)}</p>
                          {x.courseEnd && <p className="text-xs text-muted">Ends: <CourseChip date={x.courseEnd} days={s.settings.alertDays} /></p>}
                        </div>
                        <div className="flex shrink-0 flex-col gap-1">
                          <Btn size="sm" variant="line" onClick={() => vacate(x)}>Remove</Btn>
                          <Btn size="sm" variant="gold" onClick={() => setRel(x)}>Release</Btn>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="flex gap-2 border-t border-line bg-cream/40 px-4 py-2.5">
                    <Btn size="sm" onClick={() => setAddTo(r)} disabled={occ.length >= r.capacity}>+ Add student</Btn>
                    <Btn size="sm" variant="line" onClick={() => setForm(r)}>Edit</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => del(r)}>Delete</Btn>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {form && <RoomForm init={form === "new" ? null : form} who={who} onClose={() => setForm(null)} />}
      {addTo && <AddOccupant room={addTo} who={who} onClose={() => setAddTo(null)} />}
      {rel && <ReleaseDialog student={rel} who={who} onClose={() => setRel(null)} />}
    </div>
  );
}
