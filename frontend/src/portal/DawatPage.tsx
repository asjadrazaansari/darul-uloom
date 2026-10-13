import { useCallback, useEffect, useState } from "react";
import { SERVER, api, errorText } from "../api/client";
import { Field } from "../forms/ui";
import { buildCsv, downloadText } from "./boxIO";
import { fmtD, todayStr, type PageProps } from "./db";
import { Btn, Empty, Modal, Panel, TableWrap, td, th, toast } from "./ui";
import { DateInput } from "../DateInput";

type Dawat = { id: string; fromDate: string; students: number; reason: string; notes: string; createdBy: string };

const KEY = "drlm_dawat";
const local = (): Dawat[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as Dawat[];
  } catch {
    return [];
  }
};

/** Dawat register — from which date, for how many students, and the reason. */
export default function DawatPage({ who }: PageProps) {
  const [rows, setRows] = useState<Dawat[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(todayStr());
  const [count, setCount] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!SERVER) {
      setRows(local());
      setLoading(false);
      return;
    }
    try {
      const r = await api<Record<string, unknown>[]>("GET", "/api/admin/dawat");
      setRows(
        r.map((x) => ({
          id: String(x.id),
          fromDate: String(x.fromDate ?? ""),
          students: Number(x.students ?? 0),
          reason: String(x.reason ?? ""),
          notes: String(x.notes ?? ""),
          createdBy: String(x.createdBy ?? ""),
        }))
      );
    } catch (e) {
      toast(errorText(e), "warn");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const reset = () => {
    setFrom(todayStr());
    setCount("");
    setReason("");
    setNotes("");
    setErr("");
  };

  const save = async () => {
    const n = Number(count);
    if (!from) return setErr("Choose the date the dawat is needed from");
    if (!Number.isInteger(n) || n < 1) return setErr("Enter the number of students (1 or more)");
    if (!reason.trim()) return setErr("Reason is required");
    setBusy(true);
    try {
      if (SERVER) {
        await api("POST", "/api/admin/dawat", { fromDate: from, students: n, reason: reason.trim(), notes: notes.trim() || null });
      } else {
        const all = local();
        all.unshift({ id: `dwt-${Date.now()}`, fromDate: from, students: n, reason: reason.trim(), notes: notes.trim(), createdBy: who });
        localStorage.setItem(KEY, JSON.stringify(all));
      }
      toast("Dawat entry saved");
      setOpen(false);
      reset();
      await load();
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  const remove = async (d: Dawat) => {
    if (!window.confirm(`Delete this entry (${d.students} students from ${fmtD(d.fromDate)})?`)) return;
    try {
      if (SERVER) await api("DELETE", `/api/admin/dawat/${d.id}`);
      else localStorage.setItem(KEY, JSON.stringify(local().filter((x) => x.id !== d.id)));
      toast("Entry deleted");
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  const total = rows.reduce((a, r) => a + r.students, 0);

  return (
    <Panel
      title="Dawat register"
      sub="Date from which dawat is needed, number of students and the reason."
      flush
      action={
        <div className="flex flex-wrap gap-2">
          <Btn
            variant="line"
            disabled={!rows.length}
            onClick={() =>
              downloadText(
                `dawat-${todayStr()}.csv`,
                buildCsv([["#", "From date", "Students", "Reason", "Notes", "Entered by"], ...rows.map((r, i) => [i + 1, fmtD(r.fromDate), r.students, r.reason, r.notes, r.createdBy])])
              )
            }
          >
            Download ({rows.length})
          </Btn>
          <Btn onClick={() => { reset(); setOpen(true); }}>+ Add dawat entry</Btn>
        </div>
      }
    >
      {loading ? (
        <p className="px-5 py-10 text-center text-sm text-muted">Loading…</p>
      ) : rows.length === 0 ? (
        <Empty text="No dawat entries yet." action={<Btn onClick={() => { reset(); setOpen(true); }}>+ Add dawat entry</Btn>} />
      ) : (
        <>
          <p className="border-b border-line bg-cream/50 px-5 py-3 text-sm text-muted">
            {rows.length} entr{rows.length === 1 ? "y" : "ies"} · {total} students in total
          </p>
          <TableWrap min={720}>
            <thead>
              <tr>
                <th className={th}>From</th>
                <th className={th}>Students</th>
                <th className={th}>Reason</th>
                <th className={th}>Entered by</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="transition hover:bg-cream/50">
                  <td className={`${td} whitespace-nowrap`}>{fmtD(r.fromDate)}</td>
                  <td className={`${td} font-medium`}>{r.students}</td>
                  <td className={td}>
                    <p>{r.reason}</p>
                    {r.notes && <p className="text-xs text-muted">{r.notes}</p>}
                  </td>
                  <td className={`${td} text-muted`}>{r.createdBy || "—"}</td>
                  <td className={`${td} text-right`}>
                    <Btn size="sm" variant="line" onClick={() => void remove(r)}>Delete</Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </>
      )}

      {open && (
        <Modal
          title="Add dawat entry"
          onClose={() => setOpen(false)}
          footer={
            <>
              <Btn variant="line" onClick={() => setOpen(false)}>Cancel</Btn>
              <Btn disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save entry"}</Btn>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Needed from (date)" required>
              <DateInput className="field" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label="Number of students" required>
              <input className="field" inputMode="numeric" maxLength={6} value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field label="Reason" required className="sm:col-span-2">
              <input className="field" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Jalsa guests, Ramzan iftar" />
            </Field>
            <Field label="Notes (optional)" className="sm:col-span-2">
              <textarea className="field resize-y" rows={2} maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          {err && <p className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
        </Modal>
      )}
    </Panel>
  );
}
