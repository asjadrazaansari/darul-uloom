import { useCallback, useEffect, useMemo, useState } from "react";
import { SERVER, api, errorText } from "../api/client";
import { Field } from "../forms/ui";
import { buildCsv, downloadText } from "./boxIO";
import { fmtD, todayStr, type PageProps } from "./db";
import { Btn, Empty, KV, Modal, Panel, Stat, TableWrap, td, th, toast } from "./ui";
import { DateInput } from "../DateInput";

type Visit = {
  id: string;
  visitDate: string;
  visitTime: string;
  purpose: string;
  details: string;
  onBehalfOf: string;
  visitorName: string;
  mobile: string;
  address: string;
  studentsCount: number;
  studentNames: string;
  accompaniedBy: string;
  hadiya: number | null;
  notes: string;
  createdBy: string;
};

type Form = {
  visitDate: string;
  visitTime: string;
  purpose: string;
  details: string;
  onBehalfOf: string;
  visitorName: string;
  mobile: string;
  address: string;
  studentsCount: string;
  studentNames: string;
  accompaniedBy: string;
  hadiya: string;
  notes: string;
};

const PURPOSES = ["Fatiha", "Quran Khwani", "Milad / Naat", "Khatm-e-Quran", "Niyaz / Dawat", "Other"];
const KEY = "drlm_fatiha";

const local = (): Visit[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as Visit[];
  } catch {
    return [];
  }
};

const blank = (): Form => ({
  visitDate: todayStr(),
  visitTime: "",
  purpose: PURPOSES[0],
  details: "",
  onBehalfOf: "",
  visitorName: "",
  mobile: "",
  address: "",
  studentsCount: "",
  studentNames: "",
  accompaniedBy: "",
  hadiya: "",
  notes: "",
});

const fromRow = (x: Record<string, unknown>): Visit => ({
  id: String(x.id),
  visitDate: String(x.visitDate ?? ""),
  visitTime: String(x.visitTime ?? ""),
  purpose: String(x.purpose ?? ""),
  details: String(x.details ?? ""),
  onBehalfOf: String(x.onBehalfOf ?? ""),
  visitorName: String(x.visitorName ?? ""),
  mobile: String(x.mobile ?? ""),
  address: String(x.address ?? ""),
  studentsCount: Number(x.studentsCount ?? 0),
  studentNames: String(x.studentNames ?? ""),
  accompaniedBy: String(x.accompaniedBy ?? ""),
  hadiya: x.hadiya == null ? null : Number(x.hadiya),
  notes: String(x.notes ?? ""),
  createdBy: String(x.createdBy ?? ""),
});

const rupees = (n: number | null) => (n == null ? "—" : `₹${n.toLocaleString("en-IN")}`);

/** Fatiha register — madarsa students taken out for Fatiha / Quran Khwani etc. */
export default function FatihaPage({ who }: PageProps) {
  const [rows, setRows] = useState<Visit[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Visit | "new" | null>(null);
  const [viewing, setViewing] = useState<Visit | null>(null);
  const [f, setF] = useState<Form>(blank());
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [purposeFilter, setPurposeFilter] = useState("");
  const [fromD, setFromD] = useState("");
  const [toD, setToD] = useState("");

  const load = useCallback(async () => {
    if (!SERVER) {
      setRows(local());
      setLoading(false);
      return;
    }
    try {
      const r = await api<Record<string, unknown>[]>("GET", "/api/admin/fatiha");
      setRows(r.map(fromRow));
    } catch (e) {
      toast(errorText(e), "warn");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  const openNew = () => {
    setF(blank());
    setErr("");
    setEditing("new");
  };

  const openEdit = (v: Visit) => {
    setF({
      visitDate: v.visitDate,
      visitTime: v.visitTime,
      purpose: v.purpose,
      details: v.details,
      onBehalfOf: v.onBehalfOf,
      visitorName: v.visitorName,
      mobile: v.mobile,
      address: v.address,
      studentsCount: String(v.studentsCount),
      studentNames: v.studentNames,
      accompaniedBy: v.accompaniedBy,
      hadiya: v.hadiya == null ? "" : String(v.hadiya),
      notes: v.notes,
    });
    setErr("");
    setViewing(null);
    setEditing(v);
  };

  const save = async () => {
    const n = Number(f.studentsCount);
    if (!f.visitDate) return setErr("Choose the date");
    if (!f.onBehalfOf.trim()) return setErr("Enter whose dawat it is (kis ki taraf se)");
    if (!f.visitorName.trim()) return setErr("Enter the name of the person who came to take the students");
    if (f.mobile && !/^\d{10}$/.test(f.mobile)) return setErr("Mobile number must be 10 digits");
    if (!Number.isInteger(n) || n < 1) return setErr("Enter how many students went (1 or more)");
    if (f.hadiya && !(Number(f.hadiya) >= 0)) return setErr("Hadiya amount is not valid");

    const body = {
      visitDate: f.visitDate,
      visitTime: f.visitTime.trim() || null,
      purpose: f.purpose,
      details: f.details.trim() || null,
      onBehalfOf: f.onBehalfOf.trim(),
      visitorName: f.visitorName.trim(),
      mobile: f.mobile || "",
      address: f.address.trim() || null,
      studentsCount: n,
      studentNames: f.studentNames.trim() || null,
      accompaniedBy: f.accompaniedBy.trim() || null,
      hadiya: f.hadiya ? Number(f.hadiya) : null,
      notes: f.notes.trim() || null,
    };

    setBusy(true);
    try {
      const isNew = editing === "new";
      if (SERVER) {
        if (isNew) await api("POST", "/api/admin/fatiha", body);
        else await api("PUT", `/api/admin/fatiha/${(editing as Visit).id}`, body);
      } else {
        const all = local();
        const rec: Visit = {
          id: isNew ? `fat-${Date.now()}` : (editing as Visit).id,
          visitDate: body.visitDate,
          visitTime: body.visitTime ?? "",
          purpose: body.purpose,
          details: body.details ?? "",
          onBehalfOf: body.onBehalfOf,
          visitorName: body.visitorName,
          mobile: body.mobile,
          address: body.address ?? "",
          studentsCount: body.studentsCount,
          studentNames: body.studentNames ?? "",
          accompaniedBy: body.accompaniedBy ?? "",
          hadiya: body.hadiya,
          notes: body.notes ?? "",
          createdBy: isNew ? who : (editing as Visit).createdBy,
        };
        const next = isNew ? [rec, ...all] : all.map((x) => (x.id === rec.id ? rec : x));
        localStorage.setItem(KEY, JSON.stringify(next));
      }
      toast(isNew ? "Fatiha entry saved" : "Entry updated");
      setEditing(null);
      await load();
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  const remove = async (v: Visit) => {
    if (!window.confirm(`Delete this entry (${v.onBehalfOf}, ${fmtD(v.visitDate)})?`)) return;
    try {
      if (SERVER) await api("DELETE", `/api/admin/fatiha/${v.id}`);
      else localStorage.setItem(KEY, JSON.stringify(local().filter((x) => x.id !== v.id)));
      toast("Entry deleted");
      setViewing(null);
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return rows
      .filter((r) => !purposeFilter || r.purpose === purposeFilter)
      .filter((r) => !fromD || r.visitDate >= fromD)
      .filter((r) => !toD || r.visitDate <= toD)
      .filter(
        (r) =>
          !s ||
          [r.onBehalfOf, r.visitorName, r.mobile, r.address, r.details, r.accompaniedBy, r.studentNames].some((x) => x.toLowerCase().includes(s))
      );
  }, [rows, q, purposeFilter, fromD, toD]);

  const ym = todayStr().slice(0, 7);
  const monthVisits = rows.filter((r) => r.visitDate.startsWith(ym));
  const totalStudents = shown.reduce((a, r) => a + r.studentsCount, 0);
  const totalHadiya = shown.reduce((a, r) => a + (r.hadiya ?? 0), 0);
  const filtered = !!(q || purposeFilter || fromD || toD);

  const exportCsv = () =>
    downloadText(
      `fatiha-register-${todayStr()}.csv`,
      buildCsv([
        ["#", "Date", "Time", "Purpose", "Details", "On behalf of", "Came to take", "Mobile", "Address", "Students", "Student names", "Accompanied by", "Hadiya", "Notes", "Entered by"],
        ...shown.map((r, i) => [
          i + 1,
          fmtD(r.visitDate),
          r.visitTime,
          r.purpose,
          r.details,
          r.onBehalfOf,
          r.visitorName,
          r.mobile,
          r.address,
          r.studentsCount,
          r.studentNames,
          r.accompaniedBy,
          r.hadiya ?? "",
          r.notes,
          r.createdBy,
        ]),
      ])
    );

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Visits this month" value={monthVisits.length} sub={`${monthVisits.reduce((a, r) => a + r.studentsCount, 0)} students went`} tone="sage" />
        <Stat label="Total visits" value={rows.length} sub="all time" tone="gold" />
        <Stat label="Students sent (all time)" value={rows.reduce((a, r) => a + r.studentsCount, 0)} sub="sum of every visit" tone="sage" />
      </div>

      <Panel
        title="Fatiha register"
        sub="Students taken out for Fatiha, Quran Khwani, Milad etc. — who invited, who came, when, and how many went."
        flush
        action={
          <div className="flex flex-wrap gap-2">
            <Btn variant="line" disabled={!shown.length} onClick={exportCsv}>
              Download ({shown.length})
            </Btn>
            <Btn onClick={openNew}>+ Add Fatiha entry</Btn>
          </div>
        }
      >
        <div className="grid gap-3 border-b border-line bg-cream/50 px-5 py-4 sm:grid-cols-2 lg:grid-cols-4">
          <input className="field" placeholder="Search name, mobile, address…" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field" value={purposeFilter} onChange={(e) => setPurposeFilter(e.target.value)}>
            <option value="">All purposes</option>
            {PURPOSES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <DateInput className="field" value={fromD} onChange={(e) => setFromD(e.target.value)} aria-label="From date" />
          <DateInput className="field" value={toD} onChange={(e) => setToD(e.target.value)} aria-label="To date" />
        </div>

        {loading ? (
          <p className="px-5 py-10 text-center text-sm text-muted">Loading…</p>
        ) : rows.length === 0 ? (
          <Empty text="No Fatiha entries yet." action={<Btn onClick={openNew}>+ Add Fatiha entry</Btn>} />
        ) : shown.length === 0 ? (
          <Empty text="No entries match these filters." />
        ) : (
          <>
            <p className="border-b border-line px-5 py-3 text-sm text-muted">
              {shown.length} visit{shown.length === 1 ? "" : "s"}
              {filtered ? " (filtered)" : ""} · {totalStudents} students
              {totalHadiya > 0 ? ` · Hadiya ${rupees(totalHadiya)}` : ""}
            </p>
            <TableWrap min={860}>
              <thead>
                <tr>
                  <th className={th}>Date</th>
                  <th className={th}>Purpose</th>
                  <th className={th}>On behalf of</th>
                  <th className={th}>Came to take</th>
                  <th className={th}>Students</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} className="cursor-pointer transition hover:bg-cream/50" onClick={() => setViewing(r)}>
                    <td className={`${td} whitespace-nowrap`}>
                      {fmtD(r.visitDate)}
                      {r.visitTime && <p className="text-xs text-muted">{r.visitTime}</p>}
                    </td>
                    <td className={td}>
                      <p className="font-medium">{r.purpose}</p>
                      {r.details && <p className="text-xs text-muted">{r.details}</p>}
                    </td>
                    <td className={td}>{r.onBehalfOf}</td>
                    <td className={td}>
                      <p>{r.visitorName}</p>
                      {r.mobile && <p className="text-xs text-muted">{r.mobile}</p>}
                    </td>
                    <td className={`${td} font-medium`}>{r.studentsCount}</td>
                    <td className={`${td} whitespace-nowrap text-right`} onClick={(e) => e.stopPropagation()}>
                      <Btn size="sm" variant="line" onClick={() => openEdit(r)}>Edit</Btn>{" "}
                      <Btn size="sm" variant="line" onClick={() => void remove(r)}>Delete</Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          </>
        )}
      </Panel>

      {viewing && (
        <Modal
          title="Fatiha visit details"
          onClose={() => setViewing(null)}
          footer={
            <>
              <Btn variant="line" onClick={() => void remove(viewing)}>Delete</Btn>
              <Btn onClick={() => openEdit(viewing)}>Edit</Btn>
            </>
          }
        >
          <KV
            rows={[
              ["Date", `${fmtD(viewing.visitDate)}${viewing.visitTime ? ` · ${viewing.visitTime}` : ""}`],
              ["Purpose", viewing.purpose],
              ["Details", viewing.details || "—"],
              ["On behalf of", viewing.onBehalfOf],
              ["Came to take", viewing.visitorName],
              ["Mobile", viewing.mobile || "—"],
              ["Address", viewing.address || "—"],
              ["Students went", String(viewing.studentsCount)],
              ["Student names", viewing.studentNames || "—"],
              ["Accompanied by", viewing.accompaniedBy || "—"],
              ["Hadiya", rupees(viewing.hadiya)],
              ["Notes", viewing.notes || "—"],
              ["Entered by", viewing.createdBy || "—"],
            ]}
          />
        </Modal>
      )}

      {editing && (
        <Modal
          title={editing === "new" ? "Add Fatiha entry" : "Edit Fatiha entry"}
          onClose={() => setEditing(null)}
          footer={
            <>
              <Btn variant="line" onClick={() => setEditing(null)}>Cancel</Btn>
              <Btn disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save entry"}</Btn>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" required>
              <DateInput className="field" value={f.visitDate} onChange={(e) => set("visitDate", e.target.value)} />
            </Field>
            <Field label="Time (optional)">
              <input className="field" maxLength={20} value={f.visitTime} onChange={(e) => set("visitTime", e.target.value)} placeholder="e.g. 4:30 PM" />
            </Field>
            <Field label="For what" required>
              <select className="field" value={f.purpose} onChange={(e) => set("purpose", e.target.value)}>
                {PURPOSES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Field>
            <Field label="Details (optional)">
              <input className="field" maxLength={300} value={f.details} onChange={(e) => set("details", e.target.value)} placeholder="e.g. Fatiha for late Haji Saleem, 3rd day" />
            </Field>
            <Field label="On behalf of (kis ki taraf se dawat)" required className="sm:col-span-2">
              <input className="field" maxLength={120} value={f.onBehalfOf} onChange={(e) => set("onBehalfOf", e.target.value)} placeholder="Person / family name" />
            </Field>
            <Field label="Who came to take the students" required>
              <input className="field" maxLength={120} value={f.visitorName} onChange={(e) => set("visitorName", e.target.value)} />
            </Field>
            <Field label="Mobile number">
              <input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", e.target.value.replace(/\D/g, ""))} placeholder="10 digits" />
            </Field>
            <Field label="Address" className="sm:col-span-2">
              <textarea className="field resize-y" rows={2} maxLength={300} value={f.address} onChange={(e) => set("address", e.target.value)} />
            </Field>
            <Field label="How many students went" required>
              <input className="field" inputMode="numeric" maxLength={5} value={f.studentsCount} onChange={(e) => set("studentsCount", e.target.value.replace(/\D/g, ""))} />
            </Field>
            <Field label="Accompanied by (teacher / senior)">
              <input className="field" maxLength={120} value={f.accompaniedBy} onChange={(e) => set("accompaniedBy", e.target.value)} />
            </Field>
            <Field label="Names of students (optional)" className="sm:col-span-2">
              <textarea className="field resize-y" rows={2} maxLength={1000} value={f.studentNames} onChange={(e) => set("studentNames", e.target.value)} placeholder="Comma separated" />
            </Field>
            <Field label="Hadiya received ₹ (optional)">
              <input className="field" inputMode="decimal" maxLength={10} value={f.hadiya} onChange={(e) => set("hadiya", e.target.value.replace(/[^\d.]/g, ""))} />
            </Field>
            <Field label="Notes (optional)">
              <input className="field" maxLength={500} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
            </Field>
          </div>
          {err && <p className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
        </Modal>
      )}
    </div>
  );
}
