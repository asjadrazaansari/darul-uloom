import { useCallback, useEffect, useMemo, useState } from "react";
import { SERVER, api, errorText } from "../api/client";
import { Field } from "../forms/ui";
import { buildCsv, downloadText } from "./boxIO";
import { daysBetween, fmtD, hydrateAll, todayStr, type PageProps } from "./db";
import { REFRESH_EVENT } from "./refresh";
import { Badge, Btn, Empty, Modal, Panel, SearchBox, Seg, Stat, TableWrap, td, th, toast, type Tone } from "./ui";
import { DateInput } from "../DateInput";

type Rec = {
  id: string;
  name: string;
  address: string;
  mobile: string;
  purpose: string;
  reason: string;
  takenDate: string;
  takenTime: string;
  nextDate: string;
  nextTime: string;
  /** number of students taken (text in the form) */
  students: string;
  /** money given at the dawat (rupees, text in the form); also counted as Maintenance collection */
  amount: string;
  notes: string;
  createdBy: string;
  /** PENDING = website request waiting for the admin, ACCEPTED, REJECTED */
  approval: "PENDING" | "ACCEPTED" | "REJECTED";
};

type Form = Omit<Rec, "id" | "createdBy" | "approval">;

const PURPOSES = ["Fatiha", "Quran Khwani", "Milad / Naat", "Khatm-e-Quran", "Niyaz / Dawat", "Other"];
const KEY = "drlm_dawat_record";

const local = (): Rec[] => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]") as (Rec & { status?: string })[];
    // demo mode: the website form saves "status", older records have none (= accepted)
    return raw.map((x) => ({ ...x, approval: x.approval ?? (x.status === "PENDING" || x.status === "REJECTED" ? x.status : "ACCEPTED") }));
  } catch {
    return [];
  }
};

const blank = (): Form => ({ name: "", address: "", mobile: "", purpose: PURPOSES[0], reason: "", takenDate: "", takenTime: "", nextDate: "", nextTime: "", students: "", amount: "", notes: "" });

const fromRow = (x: Record<string, unknown>): Rec => ({
  id: String(x.id),
  name: String(x.name ?? ""),
  address: String(x.address ?? ""),
  mobile: String(x.mobile ?? ""),
  purpose: String(x.purpose ?? ""),
  reason: String(x.reason ?? ""),
  takenDate: String(x.takenDate ?? ""),
  takenTime: String(x.takenTime ?? "").slice(0, 5),
  nextDate: String(x.nextDate ?? ""),
  nextTime: String(x.nextTime ?? "").slice(0, 5),
  students: x.studentCount == null ? "" : String(x.studentCount),
  amount: x.amount == null || Number(x.amount) === 0 ? "" : String(x.amount),
  notes: String(x.notes ?? ""),
  createdBy: String(x.createdBy ?? ""),
  approval: x.status === "PENDING" || x.status === "REJECTED" ? x.status : "ACCEPTED",
});

type Status = "request" | "rejected" | "today" | "upcoming" | "done" | "pending";

/** 24h "HH:mm" -> "9:30 AM" */
const fmtT = (t: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || "");
  if (!m) return "";
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
};

const statusOf = (r: Rec, today: string): Status => {
  if (r.approval === "PENDING") return "request";
  if (r.approval === "REJECTED") return "rejected";
  if (r.nextDate && r.nextDate === today) return "today";
  if (r.nextDate && r.nextDate > today) return "upcoming";
  if (r.takenDate) return "done";
  return "pending";
};

const STATUS_UI: Record<Status, { label: string; tone: Tone }> = {
  request: { label: "New request", tone: "clay" },
  rejected: { label: "Rejected", tone: "muted" },
  today: { label: "Today", tone: "clay" },
  upcoming: { label: "Upcoming", tone: "gold" },
  done: { label: "Done", tone: "sage" },
  pending: { label: "Pending", tone: "muted" },
};

/** Dawat record: whose dawat, contact, reason, when students were taken and when they are due next. */
export default function DawatRecordPage({ who, autoAdd }: PageProps) {
  const [rows, setRows] = useState<Rec[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Rec | "new" | null>(null);
  const [f, setF] = useState<Form>(blank());
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const today = todayStr();

  const load = useCallback(async () => {
    if (!SERVER) {
      setRows(local());
      setLoading(false);
      return;
    }
    try {
      const r = await api<Record<string, unknown>[]>("GET", "/api/admin/dawat-record");
      setRows(r.map(fromRow));
    } catch (e) {
      toast(errorText(e), "warn");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // a new Dawat request arrived (push / bell): show it without a manual refresh
  useEffect(() => {
    const f = () => void load();
    window.addEventListener(REFRESH_EVENT, f);
    return () => window.removeEventListener(REFRESH_EVENT, f);
  }, [load]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  const openNew = useCallback(() => {
    setF(blank());
    setErr("");
    setEditing("new");
  }, []);

  useEffect(() => {
    if (autoAdd) openNew();
  }, [autoAdd, openNew]);

  const openEdit = (r: Rec) => {
    setF({ name: r.name, address: r.address, mobile: r.mobile, purpose: r.purpose, reason: r.reason, takenDate: r.takenDate, takenTime: r.takenTime, nextDate: r.nextDate, nextTime: r.nextTime, students: r.students, amount: r.amount, notes: r.notes });
    setErr("");
    setEditing(r);
  };

  const save = async () => {
    if (!f.name.trim()) return setErr("Name is required (whose dawat it is)");
    if (f.mobile && !/^\d{10}$/.test(f.mobile)) return setErr("Mobile number must be 10 digits");
    if (f.takenDate && f.nextDate && f.nextDate < f.takenDate) return setErr("Next dawat date cannot be before the date taken");
    if (f.students !== "" && Number(f.students) > 2000) return setErr("Number of students looks too large");
    if (f.amount !== "" && !/^\d{1,10}(\.\d{1,2})?$/.test(f.amount)) return setErr("Amount must be a number (up to 2 decimals)");
    if (f.takenTime && !f.takenDate) return setErr("Choose the date taken along with the time");
    if (f.nextTime && !f.nextDate) return setErr("Choose the next dawat date along with the time");

    const body = {
      studentCount: f.students === "" ? null : Number(f.students),
      amount: f.amount === "" || Number(f.amount) === 0 ? null : Number(f.amount),
      name: f.name.trim(),
      address: f.address.trim() || null,
      mobile: f.mobile || "",
      purpose: f.purpose,
      reason: f.reason.trim() || null,
      takenDate: f.takenDate || null,
      takenTime: f.takenDate && f.takenTime ? f.takenTime : null,
      nextDate: f.nextDate || null,
      nextTime: f.nextDate && f.nextTime ? f.nextTime : null,
      notes: f.notes.trim() || null,
    };

    setBusy(true);
    try {
      const isNew = editing === "new";
      if (SERVER) {
        if (isNew) await api("POST", "/api/admin/dawat-record", body);
        else await api("PUT", `/api/admin/dawat-record/${(editing as Rec).id}`, body);
      } else {
        const all = local();
        const rec: Rec = {
          id: isNew ? `dwr-${Date.now()}` : (editing as Rec).id,
          name: body.name,
          address: body.address ?? "",
          mobile: body.mobile,
          purpose: body.purpose,
          reason: body.reason ?? "",
          takenDate: body.takenDate ?? "",
          takenTime: body.takenTime ?? "",
          nextDate: body.nextDate ?? "",
          nextTime: body.nextTime ?? "",
          students: body.studentCount == null ? "" : String(body.studentCount),
          amount: body.amount == null ? "" : String(body.amount),
          notes: body.notes ?? "",
          createdBy: isNew ? who : (editing as Rec).createdBy,
          approval: isNew ? "ACCEPTED" : (editing as Rec).approval,
        };
        localStorage.setItem(KEY, JSON.stringify(isNew ? [rec, ...all] : all.map((x) => (x.id === rec.id ? rec : x))));
      }
      if (SERVER) await hydrateAll().catch(() => undefined); // the amount is now part of the collection: refresh Finance / Reports
      toast(isNew ? "Dawat record saved" : "Record updated");
      setEditing(null);
      await load();
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  const remove = async (r: Rec) => {
    if (!window.confirm(`Delete the dawat record of ${r.name}?`)) return;
    try {
      if (SERVER) await api("DELETE", `/api/admin/dawat-record/${r.id}`);
      else localStorage.setItem(KEY, JSON.stringify(local().filter((x) => x.id !== r.id)));
      if (SERVER) await hydrateAll().catch(() => undefined);
      toast("Record deleted");
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  const review = async (r: Rec, action: "accept" | "reject") => {
    if (action === "reject" && !window.confirm(`Reject the dawat request of ${r.name}?`)) return;
    try {
      if (SERVER) await api("POST", `/api/admin/dawat-record/${r.id}/${action}`);
      else localStorage.setItem(KEY, JSON.stringify(local().map((x) => (x.id === r.id ? { ...x, approval: action === "accept" ? "ACCEPTED" : "REJECTED" } : x))));
      toast(action === "accept" ? `Request of ${r.name} accepted` : `Request of ${r.name} rejected`);
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  const counts = useMemo(() => {
    const c = { request: 0, rejected: 0, today: 0, upcoming: 0, done: 0, pending: 0 };
    rows.forEach((r) => (c[statusOf(r, today)] += 1));
    return c;
  }, [rows, today]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = rows.filter((r) => {
      const st = statusOf(r, today);
      if (tab === "requests" && st !== "request") return false;
      if (tab === "rejected" && st !== "rejected") return false;
      if (tab === "upcoming" && st !== "upcoming" && st !== "today") return false;
      if (tab === "done" && st !== "done") return false;
      if (tab === "pending" && st !== "pending") return false;
      if (!s) return true;
      return [r.name, r.mobile, r.address, r.purpose, r.reason, r.notes].some((v) => v.toLowerCase().includes(s));
    });
    // new requests first, then upcoming (nearest date on top), then the rest newest first
    return list.sort((a, b) => {
      const ra = a.approval === "PENDING" ? 0 : 1;
      const rb = b.approval === "PENDING" ? 0 : 1;
      if (ra !== rb) return ra - rb;
      if (ra === 0) return Number(b.id) - Number(a.id);
      const ua = a.nextDate >= today ? 0 : 1;
      const ub = b.nextDate >= today ? 0 : 1;
      if (ua !== ub) return ua - ub;
      if (ua === 0) return a.nextDate.localeCompare(b.nextDate);
      return (b.takenDate || "").localeCompare(a.takenDate || "");
    });
  }, [rows, q, tab, today]);

  const nextHint = (r: Rec) => {
    if (!r.nextDate || r.nextDate < today) return "";
    const d = daysBetween(today, r.nextDate);
    return d === 0 ? "today" : d === 1 ? "tomorrow" : `in ${d} days`;
  };

  const download = () =>
    downloadText(
      `dawat-record-${today}.csv`,
      buildCsv([
        ["#", "Name", "Mobile", "Address", "Purpose", "Students", "Amount (Rs)", "Details", "Date taken", "Time taken", "Next dawat date", "Next dawat time", "Notes", "Entered by"],
        ...shown.map((r, i) => [i + 1, r.name, r.mobile, r.address, r.purpose, r.students, r.amount, r.reason, r.takenDate ? fmtD(r.takenDate) : "", fmtT(r.takenTime), r.nextDate ? fmtD(r.nextDate) : "", fmtT(r.nextTime), r.notes, r.createdBy]),
      ])
    );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="New requests" value={String(counts.request)} tone="clay" onClick={() => setTab("requests")} />
        <Stat label="Today's dawat" value={String(counts.today)} tone="clay" onClick={() => setTab("upcoming")} />
        <Stat label="Upcoming" value={String(counts.upcoming)} tone="gold" onClick={() => setTab("upcoming")} />
        <Stat label="Completed" value={String(counts.done)} tone="sage" onClick={() => setTab("done")} />
      </div>

      <Panel
        title="Dawat record"
        sub="Whose dawat it is, where, for what purpose, when the students were taken and when they are due next."
        flush
        action={
          <div className="flex flex-wrap gap-2">
            <Btn variant="line" disabled={!shown.length} onClick={download}>Download ({shown.length})</Btn>
            <Btn onClick={openNew}>+ Add dawat</Btn>
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Seg
            value={tab}
            onChange={setTab}
            items={[
              { id: "all", label: "All", count: rows.length },
              { id: "requests", label: "New requests", count: counts.request },
              { id: "upcoming", label: "Upcoming", count: counts.today + counts.upcoming },
              { id: "done", label: "Completed", count: counts.done },
              { id: "pending", label: "Pending", count: counts.pending },
              { id: "rejected", label: "Rejected", count: counts.rejected },
            ]}
          />
          <SearchBox value={q} onChange={setQ} placeholder="Name, mobile, address…" />
        </div>

        {loading ? (
          <p className="px-5 py-10 text-center text-sm text-muted">Loading…</p>
        ) : rows.length === 0 ? (
          <Empty text="No dawat records yet." action={<Btn onClick={openNew}>+ Add dawat</Btn>} />
        ) : shown.length === 0 ? (
          <Empty text="No records match this filter." />
        ) : (
          <TableWrap min={900}>
            <thead>
              <tr>
                <th className={th}>Name / Contact</th>
                <th className={th}>Address</th>
                <th className={th}>Purpose</th>
                <th className={th}>Students</th>
                <th className={th}>Amount</th>
                <th className={th}>Date & time taken</th>
                <th className={th}>Next dawat</th>
                <th className={th}>Status</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const st = statusOf(r, today);
                return (
                  <tr key={r.id} className="transition hover:bg-cream/50">
                    <td className={td}>
                      <p className="font-medium">{r.name}</p>
                      {r.mobile && (
                        <a href={`tel:${r.mobile}`} className="text-xs text-sage-deep hover:underline">{r.mobile}</a>
                      )}
                    </td>
                    <td className={`${td} max-w-[220px] text-muted`}>{r.address || "—"}</td>
                    <td className={td}>
                      <p className="font-medium">{r.purpose}</p>
                      {r.reason && <p className="text-xs text-muted">{r.reason}</p>}
                      {r.notes && <p className="text-xs italic text-muted">{r.notes}</p>}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>{r.students ? <span className="font-display text-xl text-sage-deep">{r.students}</span> : "—"}</td>
                    <td className={`${td} whitespace-nowrap`}>{r.amount ? `₹ ${Number(r.amount).toLocaleString("en-IN")}` : "—"}</td>
                    <td className={`${td} whitespace-nowrap`}>{r.takenDate ? fmtD(r.takenDate) : "—"}
                      {r.takenDate && fmtT(r.takenTime) && <p className="text-xs text-muted">{fmtT(r.takenTime)}</p>}
                    </td>
                    <td className={`${td} whitespace-nowrap`}>
                      {r.nextDate ? fmtD(r.nextDate) : "—"}
                      {r.nextDate && fmtT(r.nextTime) && <p className="text-xs text-muted">{fmtT(r.nextTime)}</p>}
                      {nextHint(r) && <p className="text-xs text-muted">{nextHint(r)}</p>}
                    </td>
                    <td className={td}>
                      <Badge tone={STATUS_UI[st].tone}>{STATUS_UI[st].label}</Badge>
                    </td>
                    <td className={`${td} whitespace-nowrap text-right`}>
                      {r.approval === "PENDING" && (
                        <>
                          <Btn size="sm" onClick={() => void review(r, "accept")}>Accept</Btn>{" "}
                          <Btn size="sm" variant="line" onClick={() => void review(r, "reject")}>Reject</Btn>{" "}
                        </>
                      )}
                      {r.approval === "REJECTED" && (
                        <>
                          <Btn size="sm" variant="line" onClick={() => void review(r, "accept")}>Accept</Btn>{" "}
                        </>
                      )}
                      <Btn size="sm" variant="line" onClick={() => openEdit(r)}>Edit</Btn>{" "}
                      <Btn size="sm" variant="line" onClick={() => void remove(r)}>Delete</Btn>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      {editing && (
        <Modal
          title={editing === "new" ? "Add dawat record" : "Edit dawat record"}
          onClose={() => setEditing(null)}
          footer={
            <>
              <Btn variant="line" onClick={() => setEditing(null)}>Cancel</Btn>
              <Btn disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save record"}</Btn>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name (whose dawat it is)" required>
              <input className="field" maxLength={120} value={f.name} onChange={(e) => set("name", e.target.value)} />
            </Field>
            <Field label="Mobile number">
              <input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} placeholder="10 digits" />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <textarea className="field resize-y" rows={2} maxLength={300} value={f.address} onChange={(e) => set("address", e.target.value)} />
            </Field>
            <Field label="Purpose (taken for)" required>
              <select className="field" value={f.purpose} onChange={(e) => set("purpose", e.target.value)}>
                {PURPOSES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label="Number of students taken">
              <input className="field" inputMode="numeric" maxLength={4} value={f.students} onChange={(e) => set("students", e.target.value.replace(/\D/g, ""))} placeholder="e.g. 12" />
            </Field>
            <Field label="Amount received (₹) — added to Maintenance collection">
              <input className="field" inputMode="decimal" maxLength={13} value={f.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, ""))} placeholder="optional, e.g. 500" />
            </Field>
            <Field label="Reason / details (optional)">
              <input className="field" maxLength={300} value={f.reason} onChange={(e) => set("reason", e.target.value)} placeholder="e.g. Fatiha for Haji Saleem, 3rd day" />
            </Field>
            <Field label="Date taken">
              <DateInput className="field" value={f.takenDate} onChange={(e) => set("takenDate", e.target.value)} />
            </Field>
            <Field label="Time taken">
              <input type="time" className="field" value={f.takenTime} onChange={(e) => set("takenTime", e.target.value)} />
            </Field>
            <Field label="Next dawat date">
              <DateInput className="field" value={f.nextDate} onChange={(e) => set("nextDate", e.target.value)} />
            </Field>
            <Field label="Next dawat time">
              <input type="time" className="field" value={f.nextTime} onChange={(e) => set("nextTime", e.target.value)} />
            </Field>
            <Field label="Notes (optional)" className="sm:col-span-2">
              <input className="field" maxLength={500} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
          </div>
          {err && <p className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
        </Modal>
      )}
    </div>
  );
}
