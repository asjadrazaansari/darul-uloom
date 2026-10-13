import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Field } from "../forms/ui";
import { SERVER, api, errorText } from "../api/client";
import { fmtDT, useDb } from "./db";
import { Badge, Btn, Empty, Modal, Panel, Seg, toast } from "./ui";
import { DateTimeInput } from "../DateInput";

type Mod = { key: string; label: string };
type Grant = {
  id: number;
  teacherId: number | null;
  teacherName: string;
  module: string;
  moduleLabel: string;
  readOnly: boolean;
  startsAt: string;
  expiresAt: string | null;
  note: string | null;
  grantedBy: string | null;
  createdAt: string;
  revokedAt: string | null;
  revokedBy: string | null;
  status: "ACTIVE" | "SCHEDULED" | "EXPIRED" | "REVOKED";
};
type Overview = { modules: Mod[]; grants: Grant[] };

/** how long the access should last */
const DURATIONS: { id: string; label: string; hours?: number }[] = [
  { id: "1h", label: "1 hour", hours: 1 },
  { id: "8h", label: "8 hours", hours: 8 },
  { id: "1d", label: "1 day", hours: 24 },
  { id: "7d", label: "1 week", hours: 24 * 7 },
  { id: "30d", label: "30 days", hours: 24 * 30 },
  { id: "custom", label: "Pick date & time" },
  { id: "none", label: "Until I remove it" },
];

const PRESETS: { label: string; keys: string[] }[] = [
  { label: "Admissions", keys: ["applications", "students", "assign", "hostel", "attendance", "studentLeaves"] },
  { label: "Accounts", keys: ["reports", "finance", "payroll", "donations", "boxes", "mess"] },
  { label: "Madarsa office", keys: ["supportStaff", "docs", "gallery", "dawatRecord"] },
];

const timeLeft = (iso: string | null): string => {
  if (!iso) return "until removed";
  const ms = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(ms)) return "";
  if (ms <= 0) return "ended";
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min left`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} left`;
  return `${Math.round(h / 24)} days left`;
};

/** "YYYY-MM-DDTHH:mm" for <DateTimeInput > */
const localInput = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

/** the body fields for "how long": forHours, or expiresAt, or neither = until removed */
function durationBody(dur: string, custom: string): { forHours?: number; expiresAt?: string } | string {
  if (dur === "none") return {};
  if (dur === "custom") {
    if (!custom) return "Pick the date and time when the access should end";
    if (new Date(custom).getTime() <= Date.now()) return "The end date and time must be in the future";
    return { expiresAt: custom };
  }
  return { forHours: DURATIONS.find((d) => d.id === dur)?.hours };
}

function DurationPicker({ dur, setDur, custom, setCustom }: { dur: string; setDur: (v: string) => void; custom: string; setCustom: (v: string) => void }) {
  return (
    <div className="space-y-3">
      <Seg value={dur} onChange={setDur} items={DURATIONS.map((d) => ({ id: d.id, label: d.label }))} />
      {dur === "custom" && (
        <DateTimeInput className="field !w-full sm:!w-72"
          min={localInput(new Date())}
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
      )}
      {dur === "none" && <p className="text-xs leading-6 text-muted">The access stays until you remove it from this page.</p>}
    </div>
  );
}

export default function AccessPage() {
  const s = useDb();
  const [data, setData] = useState<Overview | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [showOld, setShowOld] = useState(false);

  const [who, setWho] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [level, setLevel] = useState("full");
  const [dur, setDur] = useState("1d");
  const [custom, setCustom] = useState("");
  const [note, setNote] = useState("");

  const [edit, setEdit] = useState<Grant | null>(null);
  const [eDur, setEDur] = useState("1d");
  const [eCustom, setECustom] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>("GET", "/api/admin/access"));
      setErr("");
    } catch (e) {
      setErr(errorText(e));
    }
  }, []);

  useEffect(() => {
    if (SERVER) void load();
  }, [load]);

  // keep the "time left" text fresh
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const people = useMemo(() => s.teachers.filter((t) => t.status === "Active").sort((a, b) => a.name.localeCompare(b.name)), [s.teachers]);
  const mods = data?.modules ?? [];
  const allOn = mods.length > 0 && picked.length === mods.length;

  const current = (data?.grants ?? []).filter((g) => g.status === "ACTIVE" || g.status === "SCHEDULED");
  const old = (data?.grants ?? []).filter((g) => g.status === "EXPIRED" || g.status === "REVOKED").slice(0, 40);
  const groups = useMemo(() => {
    const m = new Map<string, Grant[]>();
    current.forEach((g) => m.set(`${g.teacherId}|${g.teacherName}`, [...(m.get(`${g.teacherId}|${g.teacherName}`) ?? []), g]));
    return Array.from(m.entries());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  if (!SERVER) {
    return <Empty text="Access control works with the live server. Open the portal with the server connected to give staff access to admin sections." />;
  }

  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));

  const give = async () => {
    if (!who) return toast("Choose who should get the access", "warn");
    if (!picked.length) return toast("Choose at least one section", "warn");
    const d = durationBody(dur, custom);
    if (typeof d === "string") return toast(d, "warn");
    setBusy(true);
    try {
      await api("POST", "/api/admin/access", { teacherId: Number(who), modules: allOn ? ["all"] : picked, readOnly: level === "view", note: note.trim() || null, ...d });
      toast("Access given");
      setPicked([]);
      setNote("");
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (g: Grant) => {
    if (!window.confirm(`Remove ${g.teacherName}'s access to ${g.moduleLabel}?`)) return;
    try {
      await api("DELETE", `/api/admin/access/${g.id}`);
      toast("Access removed");
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  const removeAll = async (teacherId: number | null, name: string) => {
    if (teacherId == null || !window.confirm(`Remove ALL extra access from ${name}?`)) return;
    try {
      await api("DELETE", `/api/admin/access/teacher/${teacherId}`);
      toast("All access removed");
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  const saveTime = async () => {
    if (!edit) return;
    const d = durationBody(eDur, eCustom);
    if (typeof d === "string") return toast(d, "warn");
    try {
      await api("PUT", `/api/admin/access/${edit.id}/expiry`, d);
      toast("Time updated");
      setEdit(null);
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  return (
    <div className="grid gap-6">
      {err && <p className="border-l-2 border-clay bg-paper px-4 py-3 text-sm text-clay">{err}</p>}

      <Panel title="Give access" sub="Let a staff member use parts of the admin portal — for as long as you choose">
        <div className="grid gap-5">
          <Field label="Who" required>
            <select className="field" value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">Choose a staff member…</option>
              {people.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.subject ? ` — ${t.subject}` : ""}
                </option>
              ))}
            </select>
          </Field>

          <Field label="Which sections" required group>
            <div className="mb-3 flex flex-wrap gap-2">
              <Btn size="sm" variant={allOn ? "solid" : "line"} onClick={() => setPicked(allOn ? [] : mods.map((m) => m.key))}>
                {allOn ? "Clear all" : "Everything"}
              </Btn>
              {PRESETS.map((p) => (
                <Btn key={p.label} size="sm" variant="line" onClick={() => setPicked(p.keys.filter((k) => mods.some((m) => m.key === k)))}>
                  {p.label}
                </Btn>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {mods.map((m) => (
                <Check key={m.key} checked={picked.includes(m.key)} onChange={() => toggle(m.key)}>
                  {m.label}
                </Check>
              ))}
            </div>
            <p className="mt-3 text-xs leading-6 text-muted">
              Settings, the activity log and this Access page always stay with the admin. A page that shows information from other sections
              (for example Collection &amp; Expenses) shows only what you also gave.
            </p>
          </Field>

          <Field label="What they can do" group>
            <Seg
              value={level}
              onChange={setLevel}
              items={[
                { id: "full", label: "Full — view, add, change, delete" },
                { id: "view", label: "View only" },
              ]}
            />
          </Field>

          <Field label="For how long" group>
            <DurationPicker dur={dur} setDur={setDur} custom={custom} setCustom={setCustom} />
          </Field>

          <Field label="Reason / note (optional)">
            <input className="field" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. covering the office while the clerk is away" />
          </Field>

          <div>
            <Btn onClick={give} disabled={busy}>
              {busy ? "Saving…" : "Give access"}
            </Btn>
          </div>
        </div>
      </Panel>

      <Panel title="Who has access now" sub="Removing or ending an access works immediately — the person is signed out of that section on their next click" flush>
        {!data ? (
          <Empty text="Loading…" />
        ) : groups.length === 0 ? (
          <Empty text="No staff member has extra access right now." />
        ) : (
          <div className="divide-y divide-line">
            {groups.map(([key, rows]) => (
              <div key={key} className="px-5 py-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="font-display text-lg text-ink">{rows[0].teacherName}</p>
                  <Btn size="sm" variant="danger" onClick={() => removeAll(rows[0].teacherId, rows[0].teacherName)}>
                    Remove all
                  </Btn>
                </div>
                <ul className="divide-y divide-line border border-line">
                  {rows.map((g) => (
                    <li key={g.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 bg-paper px-4 py-2.5 text-sm">
                      <span className="min-w-[10rem] flex-1 text-ink">{g.moduleLabel}</span>
                      <Badge tone={g.readOnly ? "gold" : "sage"}>{g.readOnly ? "View only" : "Full"}</Badge>
                      <span className="min-w-[11rem] text-xs text-muted">
                        {g.status === "SCHEDULED" ? "Starts " + fmtDT(g.startsAt) : g.expiresAt ? `${fmtDT(g.expiresAt)} · ${timeLeft(g.expiresAt)}` : "Until removed"}
                      </span>
                      <span className="flex gap-2">
                        <Btn
                          size="sm"
                          variant="line"
                          onClick={() => {
                            setEdit(g);
                            setEDur(g.expiresAt ? "custom" : "none");
                            setECustom(g.expiresAt ? g.expiresAt.slice(0, 16) : "");
                          }}
                        >
                          Change time
                        </Btn>
                        <Btn size="sm" variant="danger" onClick={() => remove(g)}>
                          Remove
                        </Btn>
                      </span>
                      {g.note && <span className="basis-full text-xs text-muted">Note: {g.note}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel
        title="Earlier access"
        sub="Ended or removed — kept as a record"
        action={
          <Btn size="sm" variant="line" onClick={() => setShowOld((v) => !v)}>
            {showOld ? "Hide" : `Show (${old.length})`}
          </Btn>
        }
        flush
      >
        {showOld &&
          (old.length === 0 ? (
            <Empty text="Nothing here yet." />
          ) : (
            <ul className="max-h-96 divide-y divide-line overflow-y-auto">
              {old.map((g) => (
                <li key={g.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-5 py-2.5 text-sm">
                  <span className="text-ink">{g.teacherName}</span>
                  <span className="text-muted">· {g.moduleLabel}</span>
                  <Badge tone={g.status === "REVOKED" ? "clay" : "muted"}>{g.status === "REVOKED" ? "Removed" : "Ended"}</Badge>
                  <span className="text-xs text-muted">
                    {g.status === "REVOKED" ? `${fmtDT(g.revokedAt ?? undefined)} by ${g.revokedBy ?? "admin"}` : fmtDT(g.expiresAt ?? undefined)}
                  </span>
                </li>
              ))}
            </ul>
          ))}
      </Panel>

      {edit && (
        <Modal
          title={`${edit.teacherName} — ${edit.moduleLabel}`}
          onClose={() => setEdit(null)}
          footer={
            <>
              <Btn variant="line" onClick={() => setEdit(null)}>
                Cancel
              </Btn>
              <Btn onClick={saveTime}>Save</Btn>
            </>
          }
        >
          <p className="mb-4 text-sm text-muted">Choose when this access should end.</p>
          <DurationPicker dur={eDur} setDur={setEDur} custom={eCustom} setCustom={setECustom} />
        </Modal>
      )}
    </div>
  );
}
