import { useRef, useState } from "react";
import type { SadqaRequest } from "../forms/store";
import { Field, Toggle } from "../forms/ui";
import {
  decideRequest,
  fmtD,
  fmtDT,
  importBoxes,
  money,
  saveBox,
  todayStr,
  uid,
  update,
  useDb,
  type PageProps,
  BOX_CONDITIONS,
  BOX_PLACES,
  BOX_SCHEDULES,
  BOX_SPOTS,
  type SadqaBox,
} from "./db";
import { boxesToCsv, downloadText, rowsFromText, sampleCsv, type ImportRow } from "./boxIO";
import { Badge, Btn, Empty, KV, Modal, Panel, Seg, Stat, TableWrap, td, th, toast, type Tone } from "./ui";
import { DateInput } from "../DateInput";

const tone = (s: string): Tone => (s === "Approved" || s === "Delivered" ? "sage" : s === "Declined" ? "clay" : "gold");

function RequestDetail({ r, who, onClose }: { r: SadqaRequest; who: string; onClose: () => void }) {
  const [remarks, setRemarks] = useState(r.remarks ?? "");
  const decide = (status: string) => {
    if (status === "Declined" && !remarks.trim()) return toast("Please write a reason in remarks before declining", "warn");
    decideRequest(r.no, status, remarks.trim(), who);
    toast(status === "Approved" ? "Approved — mark it Delivered once the box is handed over" : status === "Delivered" ? `Delivered — ${r.boxes} box(es) added to the register` : `Request marked as ${status}`);
    onClose();
  };
  return (
    <Modal
      wide
      title={`${r.no} · ${r.name}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Close</Btn>
          {r.status !== "Request Received" && r.status !== "Delivered" && <Btn variant="line" onClick={() => decide("Request Received")}>Move back to review</Btn>}
          {r.status !== "Declined" && r.status !== "Delivered" && <Btn variant="danger" onClick={() => decide("Declined")}>Decline</Btn>}
          {(r.status === "Request Received" || r.status === "Declined") && <Btn onClick={() => decide("Approved")}>Approve request</Btn>}
          {r.status === "Approved" && <Btn onClick={() => decide("Delivered")}>Mark delivered &amp; add {r.boxes} box{r.boxes > 1 ? "es" : ""} to register</Btn>}
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={tone(r.status)}>{r.status}</Badge>
          <span className="text-sm text-muted">Submitted {fmtDT(r.createdAt)}</span>
        </div>
        {r.status === "Approved" && <p className="border-l-2 border-gold bg-cream/60 px-4 py-3 text-sm text-ink">Approved. The {r.boxes} box{r.boxes > 1 ? "es" : ""} will be added to the register when you press <b>Mark delivered</b>.</p>}
        {r.status === "Delivered" && <p className="border-l-2 border-sage bg-cream/60 px-4 py-3 text-sm text-ink">Delivered — the box{r.boxes > 1 ? "es are" : " is"} in the Box register.</p>}
        <KV rows={[["Name", r.name], ["Mobile", r.mobile], ["Email", r.email], ["Best time to call", r.contactTime], ["Location type", r.locationType], ["Place name", r.placeName], ["Address", `${r.address}${r.area ? `, ${r.area}` : ""}`], ["City / PIN", `${r.city} – ${r.pin}`], ["Boxes requested", String(r.boxes)], ["Collection", r.frequency], ["Applicant's remarks", r.note]]} />
        <label className="block text-[11px] uppercase tracking-[0.16em] text-muted">
          Office remarks (visible on the request status page)
          <textarea className="field mt-2 resize-y" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Representative will visit on Friday. / Reason for decline…" />
        </label>
      </div>
    </Modal>
  );
}

/** text box you can type in freely, plus a ▾ list of ready options (presets + every value already used in the register) */
function Combo({ value, onChange, options, placeholder, maxLength }: { value: string; onChange: (v: string) => void; options: string[]; placeholder?: string; maxLength?: number }) {
  const [open, setOpen] = useState(false);
  const list = Array.from(new Set(options.map((o) => (o ?? "").trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false); }}>
      <input className="field !pr-10" value={value} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      <button type="button" aria-label="Show options" onClick={() => setOpen((o) => !o)} className="absolute inset-y-0 right-0 w-10 text-muted transition hover:text-ink">▾</button>
      {open && (
        <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-auto border border-line bg-paper shadow-[0_12px_30px_rgba(74,69,60,0.15)]">
          {list.length === 0 && <li className="px-3 py-2 text-sm text-muted">No saved options yet — just type.</li>}
          {list.map((o) => (
            <li key={o}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(o); setOpen(false); }} className={`block w-full px-3 py-2 text-left text-sm transition hover:bg-cream ${o === value.trim() ? "bg-cream font-medium text-sage-deep" : "text-ink"}`}>{o}</button>
            </li>
          ))}
          {value && <li><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(""); setOpen(false); }} className="block w-full border-t border-line px-3 py-2 text-left text-xs uppercase tracking-[0.14em] text-muted hover:bg-cream">Clear</button></li>}
        </ul>
      )}
    </div>
  );
}

function BoxForm({ init, who, areas, boxes, onClose }: { init: SadqaBox | null; who: string; areas: string[]; boxes: SadqaBox[]; onClose: () => void }) {
  const used = (pick: (b: SadqaBox) => string | undefined) => boxes.map((b) => pick(b) ?? "");
  const [f, setF] = useState({
    holderName: init?.holderName ?? "", mobile: init?.mobile ?? "", place: init?.place ?? "Home", area: init?.area ?? "", address: init?.address ?? "", issuedOn: init?.issuedOn ?? todayStr(),
    frequency: init?.frequency ?? "Every month", status: init?.status ?? "Active", notes: init?.notes ?? "", serial: init?.serial ?? "",
    inspectedBy: init?.inspectedBy ?? "", boxPlace: init?.boxPlace ?? "", lastInspected: init?.lastInspected ?? "", condition: init?.condition ?? "",
  });
  const save = () => {
    if (!f.holderName.trim()) return toast("Enter the holder's name", "warn");
    const sr = f.serial.trim().toUpperCase();
    if (sr && boxes.some((b) => b.id !== init?.id && b.serial.toUpperCase() === sr)) return toast(`Serial ${sr} is already used by another box`, "warn");
    if (init && !sr) return toast("Serial number cannot be empty for an existing box", "warn");
    saveBox({ id: init?.id, serial: f.serial.trim().toUpperCase() || undefined, requestNo: init?.requestNo ?? "", holderName: f.holderName.trim(), mobile: f.mobile, place: f.place, area: f.area.trim(), address: f.address.trim(), issuedOn: f.issuedOn, frequency: f.frequency, status: f.status as SadqaBox["status"], notes: f.notes.trim(), inspectedBy: f.inspectedBy.trim(), boxPlace: f.boxPlace.trim(), lastInspected: f.lastInspected, condition: f.condition }, who);
    toast("Box saved");
    onClose();
  };
  return (
    <Modal title={init ? `Edit ${init.serial}` : "Add box to register"} wide onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save box</Btn></>}>
      {init?.requestNo && <p className="mb-4 text-sm text-muted">Allotted from request <b>{init.requestNo}</b></p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Holder name" required><input className="field" maxLength={120} value={f.holderName} onChange={(e) => setF({ ...f, holderName: e.target.value })} /></Field>
        <Field label="Mobile"><input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Place (home / shop / masjid)" group><Combo value={f.place} maxLength={150} options={[...BOX_PLACES, ...used((b) => b.place)]} onChange={(v) => setF({ ...f, place: v })} /></Field>
        <Field label={init ? "Serial no. (editable)" : "Serial no. (auto if empty)"}><input className="field" maxLength={30} value={f.serial} onChange={(e) => setF({ ...f, serial: e.target.value })} placeholder="BX-001" /></Field>
        <Field label="Area / locality (used to filter & sort the register)" className="sm:col-span-2">
          <input className="field" list="box-area-options" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })} placeholder="e.g. Mangal Bazar" />
          <datalist id="box-area-options">{areas.map((a) => <option key={a} value={a} />)}</datalist>
        </Field>
        <Field label="Address" className="sm:col-span-2"><input className="field" maxLength={400} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="Issued on"><DateInput className="field" value={f.issuedOn} onChange={(e) => setF({ ...f, issuedOn: e.target.value })} /></Field>
        <Field label="Collection schedule" group><Combo value={f.frequency} maxLength={40} options={[...BOX_SCHEDULES, ...used((b) => b.frequency)]} onChange={(v) => setF({ ...f, frequency: v })} /></Field>
        <Field label="Status" group className="sm:col-span-2"><Toggle options={["Active", "Returned", "Lost"]} value={f.status} onChange={(v) => setF({ ...f, status: v as SadqaBox["status"] })} /></Field>
        <Field label="Who inspected" group><Combo value={f.inspectedBy} maxLength={120} placeholder="e.g. Sameer Shaikh" options={used((b) => b.inspectedBy)} onChange={(v) => setF({ ...f, inspectedBy: v })} /></Field>
        <Field label="Box place" group><Combo value={f.boxPlace} maxLength={150} placeholder="e.g. Office, Counter, Shelf" options={[...BOX_SPOTS, ...used((b) => b.boxPlace)]} onChange={(v) => setF({ ...f, boxPlace: v })} /></Field>
        <Field label="Last inspected date"><DateInput className="field" value={f.lastInspected} onChange={(e) => setF({ ...f, lastInspected: e.target.value })} /></Field>
        <Field label="Condition of box" group><Combo value={f.condition} maxLength={40} placeholder="Select or type" options={[...BOX_CONDITIONS, ...used((b) => b.condition)]} onChange={(v) => setF({ ...f, condition: v })} /></Field>
        <Field label="Notes" className="sm:col-span-2"><input className="field" maxLength={300} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function ImportForm({ who, existing, onClose }: { who: string; existing: SadqaBox[]; onClose: () => void }) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [error, setError] = useState("");
  const [mode, setMode] = useState("Add new + update existing");
  const pick = useRef<HTMLInputElement>(null);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setFileName(f.name);
    const r = rowsFromText(await f.text());
    setError(r.error ?? "");
    setRows(r.rows);
  };

  const have = new Set(existing.map((b) => b.serial.toUpperCase()));
  const seen = new Set<string>();
  const dupInFile = new Set<number>();
  rows.forEach((r) => {
    const k = (r.box.serial ?? "").toUpperCase();
    if (!k) return;
    if (seen.has(k)) dupInFile.add(r.line);
    seen.add(k);
  });
  const usable = rows.filter((r) => !dupInFile.has(r.line));
  const updating = mode.startsWith("Add new + ");
  const nUpdate = usable.filter((r) => have.has((r.box.serial ?? "").toUpperCase())).length;
  const nNew = usable.length - nUpdate;
  const withWarn = rows.filter((r) => r.warnings.length);

  const run = () => {
    const res = importBoxes(usable.map((r) => r.box), who, updating);
    toast(`Import done — ${res.added} added, ${res.updated} updated${res.skipped ? `, ${res.skipped} skipped` : ""}`);
    onClose();
  };

  return (
    <Modal
      wide
      title="Import boxes from file"
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Cancel</Btn>
          <Btn disabled={!usable.length || (!updating && !nNew)} onClick={run}>Import {updating ? usable.length : nNew} box{(updating ? usable.length : nNew) === 1 ? "" : "es"}</Btn>
        </>
      }
    >
      <div className="space-y-5">
        <p className="text-sm text-muted">
          Upload your Excel sheet saved as <b>CSV</b> (Excel: File → Save As → CSV). The Airtable “Box Registry” columns (Box Number, Location Name, Specific Area, Complete Address, Assignment Date, Assigned To …) and the file downloaded from this page are both understood.
          A box whose <b>Box Number</b> already exists is matched and updated — collections already recorded stay untouched.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <input ref={pick} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="hidden" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
          <Btn onClick={() => pick.current?.click()}>{fileName ? "Choose another file" : "Choose CSV file"}</Btn>
          <Btn variant="line" onClick={() => downloadText("sadqa-boxes-sample.csv", sampleCsv())}>Download sample format</Btn>
          {fileName && <span className="text-sm text-muted">{fileName}</span>}
        </div>
        {error && <p className="border border-[#e6c2b0] bg-[#f1ddd0] px-3 py-2 text-sm text-[#9a5a3a]">{error}</p>}
        {rows.length > 0 && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="border border-line bg-cream/50 px-4 py-3"><p className="text-[11px] uppercase tracking-[0.16em] text-muted">New boxes</p><p className="font-display text-2xl text-sage-deep">{nNew}</p></div>
              <div className="border border-line bg-cream/50 px-4 py-3"><p className="text-[11px] uppercase tracking-[0.16em] text-muted">Already in register</p><p className="font-display text-2xl text-ink">{nUpdate}</p></div>
              <div className="border border-line bg-cream/50 px-4 py-3"><p className="text-[11px] uppercase tracking-[0.16em] text-muted">Repeated in file (ignored)</p><p className="font-display text-2xl text-ink">{dupInFile.size}</p></div>
            </div>
            {nUpdate > 0 && <Field label="Boxes that already exist" group><Toggle options={["Add new + update existing", "Add new only"]} value={mode} onChange={setMode} /></Field>}
            <div className="max-h-64 overflow-auto border border-line">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-cream"><tr><th className={th}>Row</th><th className={th}>Box</th><th className={th}>Holder</th><th className={th}>Place</th><th className={th}>Mobile</th><th className={th}>Issued</th><th className={th}>What happens</th></tr></thead>
                <tbody>
                  {rows.slice(0, 12).map((r) => {
                    const k = (r.box.serial ?? "").toUpperCase();
                    return (
                      <tr key={r.line}>
                        <td className={`${td} text-muted`}>{r.line}</td><td className={`${td} font-medium`}>{r.box.serial || "auto"}</td><td className={td}>{r.box.holderName}</td>
                        <td className={td}>{r.box.place || "—"}</td><td className={td}>{r.box.mobile || "—"}</td><td className={td}>{fmtD(r.box.issuedOn)}</td>
                        <td className={td}>{dupInFile.has(r.line) ? <Badge tone="clay">Repeated</Badge> : have.has(k) ? <Badge tone="gold">Update</Badge> : <Badge tone="sage">New</Badge>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {rows.length > 12 && <p className="-mt-3 text-xs text-muted">Showing the first 12 of {rows.length} rows.</p>}
            {(withWarn.length > 0 || dupInFile.size > 0) && (
              <details className="border border-line px-4 py-3 text-sm">
                <summary className="cursor-pointer font-medium text-ink">{withWarn.length + dupInFile.size} note{withWarn.length + dupInFile.size === 1 ? "" : "s"} about your file (import still works)</summary>
                <ul className="mt-3 max-h-40 list-disc space-y-1 overflow-auto pl-5 text-muted">
                  {rows.filter((r) => dupInFile.has(r.line)).map((r) => <li key={`d${r.line}`}>Row {r.line}: Box Number {r.box.serial} appears more than once — this later row is ignored.</li>)}
                  {withWarn.map((r) => <li key={r.line}>Row {r.line}{r.box.serial ? ` (${r.box.serial})` : ""}: {r.warnings.join("; ")}</li>)}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

function CollectForm({ box, who, onClose }: { box: SadqaBox; who: string; onClose: () => void }) {
  const [f, setF] = useState({ date: todayStr(), amount: "", collectedBy: who, notes: "" });
  const save = () => {
    const amount = Number(f.amount.replace(/\D/g, "")) || 0;
    if (!amount) return toast("Enter the amount found in the box", "warn");
    update((c) => { c.collections.push({ id: uid("cl"), boxId: box.id, date: f.date, amount, collectedBy: f.collectedBy.trim() || who, notes: f.notes.trim() }); }, who, `Collected ${money(amount)} from ${box.serial} (${box.holderName})`);
    toast(`${money(amount)} recorded for ${box.serial}`);
    onClose();
  };
  return (
    <Modal title={`Record collection — ${box.serial}`} onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save collection</Btn></>}>
      <p className="mb-4 text-sm text-muted">{box.holderName} · {box.place} · {box.address || "—"}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date"><DateInput className="field" value={f.date} max={todayStr()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Amount (₹)" required><input className="field" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Collected by"><input className="field" value={f.collectedBy} onChange={(e) => setF({ ...f, collectedBy: e.target.value })} /></Field>
        <Field label="Notes"><input className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

/* ---------------- register: area filter + sort ---------------- */
type SortKey = "serial" | "area" | "holder" | "status" | "collected" | "last" | "issued";
const SORTS: { id: SortKey; label: string }[] = [
  { id: "serial", label: "Serial no." },
  { id: "area", label: "Area" },
  { id: "holder", label: "Holder name" },
  { id: "status", label: "Status (Active / Returned / Lost)" },
  { id: "collected", label: "Total collected" },
  { id: "last", label: "Last collection" },
  { id: "issued", label: "Issued date" },
];
const STATUS_RANK: Record<SadqaBox["status"], number> = { Active: 0, Returned: 1, Lost: 2 };
/** "BX-2" before "BX-10", case-insensitive */
const natural = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
const areaKey = (b: SadqaBox) => (b.area ?? "").trim().toLowerCase();

export default function Boxes({ who }: PageProps) {
  const s = useDb();
  const [tab, setTab] = useState("requests");
  const [rf, setRf] = useState("Request Received");
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<SadqaBox | null | "new">(null);
  const [collect, setCollect] = useState<SadqaBox | null>(null);
  const [importing, setImporting] = useState(false);
  const [boxFilter, setBoxFilter] = useState("all");
  const [cq, setCq] = useState("");
  const [cf, setCf] = useState("");
  const [ct, setCt] = useState("");
  const [rq, setRq] = useState("");
  const [areaQ, setAreaQ] = useState(""); // register: text typed in the area box (matches any part of the area, any case)
  const [noArea, setNoArea] = useState(false); // register: only boxes that have no area yet
  const [statusF, setStatusF] = useState("all");
  const [sortKey, setSortKey] = useState<SortKey>("serial"); // serial-wise by default
  const [sortDesc, setSortDesc] = useState(false);

  const cnt = (st: string) => s.requests.filter((r) => r.status === st).length;
  const reqs = s.requests.filter((r) => rf === "All" || r.status === rf);
  const totals = new Map<string, number>();
  const lastOn = new Map<string, string>();
  s.collections.forEach((c) => {
    totals.set(c.boxId, (totals.get(c.boxId) ?? 0) + c.amount);
    if (c.date > (lastOn.get(c.boxId) ?? "")) lastOn.set(c.boxId, c.date);
  });
  const total = (id: string) => totals.get(id) ?? 0;
  const grand = s.collections.reduce((a, c) => a + c.amount, 0);
  const ym = todayStr().slice(0, 7);
  const month = s.collections.filter((c) => c.date.startsWith(ym)).reduce((a, c) => a + c.amount, 0);
  const cql = cq.trim().toLowerCase();
  const cols = s.collections
    .filter((c) => {
      const b = s.boxes.find((x) => x.id === c.boxId);
      return (
        (boxFilter === "all" || c.boxId === boxFilter) &&
        (!cf || c.date >= cf) &&
        (!ct || c.date <= ct) &&
        (!cql || `${b?.holderName ?? ""} ${b?.serial ?? ""} ${b?.mobile ?? ""} ${c.collectedBy} ${c.notes}`.toLowerCase().includes(cql))
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const holderMap = new Map<string, { name: string; serial: string; n: number; total: number }>();
  cols.forEach((c) => {
    const b = s.boxes.find((x) => x.id === c.boxId);
    const k = b ? `${b.holderName}|${b.serial}` : "unknown";
    const g = holderMap.get(k) ?? { name: b?.holderName ?? "Unknown", serial: b?.serial ?? "—", n: 0, total: 0 };
    g.n += 1;
    g.total += c.amount;
    holderMap.set(k, g);
  });
  const holderTotals = Array.from(holderMap.values()).sort((a, b) => b.total - a.total);
  const rql = rq.trim().toLowerCase();
  // areas that exist in the register (grouped without caring about capital letters), with how many boxes each has
  const areaMap = new Map<string, { label: string; n: number }>();
  s.boxes.forEach((b) => {
    const k = areaKey(b);
    if (!k) return;
    const g = areaMap.get(k) ?? { label: b.area.trim(), n: 0 };
    g.n += 1;
    areaMap.set(k, g);
  });
  const areaList = Array.from(areaMap.entries()).sort((a, b) => natural(a[1].label, b[1].label));
  const noAreaCount = s.boxes.filter((b) => !areaKey(b)).length;
  const aq = areaQ.trim().toLowerCase();
  const dir = sortDesc ? -1 : 1;
  const cmpBy = (a: SadqaBox, b: SadqaBox): number => {
    switch (sortKey) {
      case "area": {
        // boxes without an area always go to the bottom
        const x = areaKey(a), y = areaKey(b);
        if (!x !== !y) return x ? -1 : 1;
        return dir * natural(x, y);
      }
      case "holder": return dir * natural(a.holderName, b.holderName);
      case "status": return dir * (STATUS_RANK[a.status] - STATUS_RANK[b.status]);
      case "collected": return dir * (total(a.id) - total(b.id));
      case "last": {
        // boxes never collected always go to the bottom
        const x = lastOn.get(a.id) ?? "", y = lastOn.get(b.id) ?? "";
        if (!x !== !y) return x ? -1 : 1;
        return dir * x.localeCompare(y);
      }
      case "issued": return dir * (a.issuedOn ?? "").localeCompare(b.issuedOn ?? "");
      default: return dir * natural(a.serial, b.serial);
    }
  };
  const boxesShown = s.boxes
    .filter(
      (b) =>
        (noArea ? !areaKey(b) : !aq || areaKey(b).includes(aq)) &&
        (statusF === "all" || b.status === statusF) &&
        (!rql || `${b.serial} ${b.holderName} ${b.mobile} ${b.place} ${b.area ?? ""} ${b.address} ${b.boxPlace ?? ""} ${b.inspectedBy ?? ""} ${b.condition ?? ""}`.toLowerCase().includes(rql))
    )
    .sort((a, b) => cmpBy(a, b) || natural(a.serial, b.serial));
  const filtersOn = !!aq || noArea || statusF !== "all" || sortKey !== "serial" || sortDesc || !!rql;
  const cur = s.requests.find((r) => r.no === open) ?? null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Requests to review" value={cnt("Request Received")} tone={cnt("Request Received") ? "gold" : "sage"} />
        <Stat label="Active boxes" value={s.boxes.filter((b) => b.status === "Active").length} sub={`${s.boxes.length} in register`} />
        <Stat label="Total collected" value={money(grand)} sub={`${s.collections.length} collections`} tone="gold" />
        <Stat label="Collected this month" value={money(month)} />
      </div>

      <Panel title="Sadqa Boxes" sub="Review requests, keep the box register and record every collection." flush>
        <div className="border-b border-line px-5 py-3">
          <Seg value={tab} onChange={setTab} items={[{ id: "requests", label: "Requests", count: cnt("Request Received") }, { id: "register", label: "Box register", count: s.boxes.length }, { id: "collections", label: "Collections", count: s.collections.length }]} />
        </div>

        {tab === "requests" && (
          <div>
            <div className="border-b border-line bg-cream/50 px-5 py-3">
              <Seg value={rf} onChange={setRf} items={[{ id: "Request Received", label: "To review", count: cnt("Request Received") }, { id: "Approved", label: "Approved · to deliver", count: cnt("Approved") }, { id: "Delivered", label: "Delivered", count: cnt("Delivered") }, { id: "Declined", label: "Declined", count: cnt("Declined") }, { id: "All", label: "All", count: s.requests.length }]} />
            </div>
            {reqs.length === 0 ? <Empty text={s.requests.length ? "No requests in this list." : "No requests yet. They appear here when someone submits the Sadqa Box form on the website."} /> : (
              <TableWrap min={760}>
                <thead><tr><th className={th}>Request</th><th className={th}>Requester</th><th className={th}>Place</th><th className={th}>Boxes</th><th className={th}>Submitted</th><th className={th}>Status</th><th className={th} /></tr></thead>
                <tbody>
                  {reqs.map((r) => (
                    <tr key={r.no} className="transition hover:bg-cream/50">
                      <td className={`${td} font-medium`}>{r.no}</td>
                      <td className={td}><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.mobile}</p></td>
                      <td className={td}>{r.locationType} · {r.city}</td><td className={td}>{r.boxes}</td><td className={`${td} text-muted`}>{fmtD(r.createdAt)}</td>
                      <td className={td}><Badge tone={tone(r.status)}>{r.status}</Badge></td>
                      <td className={`${td} text-right`}><Btn size="sm" variant={r.status === "Request Received" ? "solid" : "line"} onClick={() => setOpen(r.no)}>{r.status === "Request Received" ? "Review" : "View"}</Btn></td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}

        {tab === "register" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-3">
              <input className="field !w-full sm:!w-72" value={rq} onChange={(e) => setRq(e.target.value)} placeholder="Find by holder name, serial, mobile, place…" />
              <div className="flex flex-wrap gap-2">
                <Btn variant="line" onClick={() => setImporting(true)}>Import file</Btn>
                <Btn variant="line" disabled={!boxesShown.length} onClick={() => downloadText(`sadqa-boxes-${todayStr()}.csv`, boxesToCsv(boxesShown, total, (id) => lastOn.get(id) ?? ""))}>Download ({boxesShown.length})</Btn>
                <Btn onClick={() => setForm("new")}>+ Add box</Btn>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
              <input className="field !w-full sm:!w-56" list="register-area-options" value={areaQ} disabled={noArea} onChange={(e) => setAreaQ(e.target.value)} placeholder="Type or pick an area…" aria-label="Search by area" />
              <datalist id="register-area-options">{areaList.map(([k, g]) => <option key={k} value={g.label} label={`${g.n} box${g.n === 1 ? "" : "es"}`} />)}</datalist>
              {noAreaCount > 0 && <Btn size="sm" variant={noArea ? "solid" : "line"} onClick={() => setNoArea((v) => !v)}>No area ({noAreaCount})</Btn>}
              <select className="field !w-auto" value={statusF} onChange={(e) => setStatusF(e.target.value)} aria-label="Filter by status">
                <option value="all">Any status</option>
                <option value="Active">Active</option>
                <option value="Returned">Returned</option>
                <option value="Lost">Lost</option>
              </select>
              <span className="ml-auto text-xs uppercase tracking-[0.16em] text-muted">Sort</span>
              <select className="field !w-auto" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} aria-label="Sort the register by">
                {SORTS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
              <Btn size="sm" variant="line" onClick={() => setSortDesc((d) => !d)} aria-label={sortDesc ? "Descending — click for ascending" : "Ascending — click for descending"}>{sortDesc ? "▼ Descending" : "▲ Ascending"}</Btn>
              {filtersOn && <Btn size="sm" variant="ghost" onClick={() => { setAreaQ(""); setNoArea(false); setStatusF("all"); setSortKey("serial"); setSortDesc(false); setRq(""); }}>Reset</Btn>}
              <span className="w-full text-xs text-muted sm:w-auto">Showing {boxesShown.length} of {s.boxes.length}</span>
            </div>
            {s.boxes.length === 0 ? <Empty text="The register is empty. Use “Import file” to load your existing sheet, or approve a request to add boxes automatically." /> : (
              boxesShown.length === 0 ? <Empty text="No boxes match these filters." /> : <TableWrap min={1500}>
                <thead><tr><th className={th}>Serial</th><th className={th}>Holder</th><th className={th}>Area</th><th className={th}>Place</th><th className={th}>Box place</th><th className={th}>Issued</th><th className={th}>Collected</th><th className={th}>Last</th><th className={th}>Inspected by</th><th className={th}>Last inspected</th><th className={th}>Condition</th><th className={th}>Status</th><th className={th} /></tr></thead>
                <tbody>
                  {boxesShown.map((b) => {
                    const last = lastOn.get(b.id);
                    return (
                      <tr key={b.id} className="transition hover:bg-cream/50">
                        <td className={`${td} font-medium`}>{b.serial}</td>
                        <td className={td}><p className="font-medium">{b.holderName}</p><p className="text-xs text-muted">{b.mobile}</p></td>
                        <td className={td}>{b.area?.trim() ? b.area : <span className="text-muted">—</span>}</td>
                        <td className={td}>{b.place}<p className="max-w-[200px] truncate text-xs text-muted">{b.address}</p></td>
                        <td className={td}>{b.boxPlace?.trim() ? b.boxPlace : <span className="text-muted">—</span>}</td>
                        <td className={td}>{fmtD(b.issuedOn)}</td><td className={`${td} font-medium`}>{money(total(b.id))}</td>
                        <td className={`${td} text-muted`}>{last ? fmtD(last) : "—"}</td>
                        <td className={td}>{b.inspectedBy?.trim() ? b.inspectedBy : <span className="text-muted">—</span>}</td>
                        <td className={td}>{b.lastInspected ? fmtD(b.lastInspected) : <span className="text-muted">—</span>}</td>
                        <td className={td}>{b.condition ? <Badge tone={b.condition === "Excellent" || b.condition === "Good" ? "sage" : b.condition === "Fair" ? "gold" : "clay"}>{b.condition}</Badge> : <span className="text-muted">—</span>}</td>
                        <td className={td}><Badge tone={b.status === "Active" ? "sage" : b.status === "Lost" ? "clay" : "muted"}>{b.status}</Badge></td>
                        <td className={`${td} text-right`}><div className="flex justify-end gap-2">
                          {b.status === "Active" && <Btn size="sm" onClick={() => setCollect(b)}>Collect</Btn>}
                          <Btn size="sm" variant="line" onClick={() => setForm(b)}>Edit</Btn>
                        </div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}

        {tab === "collections" && (
          <div>
            <div className="flex flex-wrap items-center gap-2 border-b border-line bg-cream/50 px-5 py-3">
              <input className="field !w-full sm:!w-56" value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Holder name, serial…" />
              <select className="field !w-auto" value={boxFilter} onChange={(e) => setBoxFilter(e.target.value)}>
                <option value="all">All boxes</option>
                {s.boxes.map((b) => <option key={b.id} value={b.id}>{b.serial} — {b.holderName}</option>)}
              </select>
              <DateInput className="field !w-auto" value={cf} onChange={(e) => setCf(e.target.value)} />
              <span className="text-muted">to</span>
              <DateInput className="field !w-auto" value={ct} min={cf} onChange={(e) => setCt(e.target.value)} />
              {(cq || cf || ct || boxFilter !== "all") && (
                <Btn size="sm" variant="line" onClick={() => { setCq(""); setCf(""); setCt(""); setBoxFilter("all"); }}>Clear</Btn>
              )}
              <p className="ml-auto text-sm text-muted">Total shown: <span className="font-display text-xl text-sage-deep">{money(cols.reduce((a, c) => a + c.amount, 0))}</span></p>
            </div>
            {holderTotals.length > 0 && (
              <div className="border-b border-line">
                <p className="px-5 pt-4 eyebrow">Holder-wise total (for the filter above)</p>
                <div className="flex flex-wrap gap-2 px-5 pb-4 pt-3">
                  {holderTotals.map((h) => (
                    <div key={h.name + h.serial} className="border border-line bg-paper px-3 py-2 text-sm">
                      <p className="font-medium text-ink">{h.name} <span className="text-xs text-muted">{h.serial}</span></p>
                      <p className="text-xs text-muted">{h.n} collection{h.n > 1 ? "s" : ""} · <span className="font-semibold text-sage-deep">{money(h.total)}</span></p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {cols.length === 0 ? <Empty text="No collections recorded yet. Use “Collect” in the Box register after opening a box." /> : (
              <TableWrap min={640}>
                <thead><tr><th className={th}>Date</th><th className={th}>Box</th><th className={th}>Holder</th><th className={th}>Amount</th><th className={th}>Collected by</th><th className={th}>Notes</th><th className={th} /></tr></thead>
                <tbody>
                  {cols.map((c) => { const b = s.boxes.find((x) => x.id === c.boxId); return (
                    <tr key={c.id}>
                      <td className={td}>{fmtD(c.date)}</td><td className={`${td} font-medium`}>{b?.serial ?? "—"}</td><td className={td}>{b?.holderName ?? "—"}</td>
                      <td className={`${td} font-medium`}>{money(c.amount)}</td><td className={td}>{c.collectedBy}</td><td className={`${td} text-muted`}>{c.notes || "—"}</td>
                      <td className={`${td} text-right`}><Btn size="sm" variant="ghost" onClick={() => window.confirm("Delete this collection entry?") && update((x) => { x.collections = x.collections.filter((y) => y.id !== c.id); }, who, "Deleted a collection entry")}>Delete</Btn></td>
                    </tr>); })}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}
      </Panel>

      {cur && <RequestDetail key={cur.no} r={cur} who={who} onClose={() => setOpen(null)} />}
      {form && <BoxForm key={form === "new" ? "n" : form.id} init={form === "new" ? null : form} who={who} areas={areaList.map(([, g]) => g.label)} boxes={s.boxes} onClose={() => setForm(null)} />}
      {importing && <ImportForm who={who} existing={s.boxes} onClose={() => setImporting(false)} />}
      {collect && <CollectForm box={collect} who={who} onClose={() => setCollect(null)} />}
    </div>
  );
}
