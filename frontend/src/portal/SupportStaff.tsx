import { useEffect, useMemo, useState } from "react";
import { SERVER } from "../api/client";
import { digits, fmtSize } from "../admission/data";
import { Field, Toggle } from "../forms/ui";
import { IdCardDialog, supportToId } from "./IdCard";
import { fmtD, money, uid, update, useDb, type AdminPage, type PageProps } from "./db";
import {
  SUPPORT_DOCS,
  SUPPORT_ROLES,
  addSupportDoc,
  deleteSupportStaff,
  loadSupportStaff,
  removeSupportDoc,
  saveSupportStaff,
  supportDocKey,
  useSupportStaff,
  type SStaff,
  type StagedDoc,
} from "./supportStore";
import { Avatar, Badge, Btn, Empty, KV, Modal, Panel, SearchBox, TableWrap, td, th, toast } from "./ui";
import { FileViewer } from "./viewer";
import { DateInput } from "../DateInput";

const HELPER_DUTIES = ["Volunteer", "Gate / Parking", "Food Service", "Stage / Decoration", "Cleaning", "Guest Reception", "Other"];
const today = () => new Date().toISOString().slice(0, 10);

/* ---------------- add / edit ---------------- */
function FormModal({ init, temporary, who, onClose }: { init?: SStaff; temporary?: boolean; who: string; onClose: () => void }) {
  const temp = init ? init.temporary : !!temporary; // temporary helper: only name, duty, mobile, event + ID card
  const [f, setF] = useState({
    name: init?.name ?? "",
    role: init?.role ?? (temporary ? HELPER_DUTIES[0] : SUPPORT_ROLES[0]),
    eventName: init?.eventName ?? "",
    validTill: init?.validTill ?? (temporary ? today() : ""),
    amount: "", // optional: money spent on this helper — goes into Maintenance as an expense
    mobile: init?.mobile ?? "",
    address: init?.address ?? "",
    dob: init?.dob ?? "",
    joinedAt: init?.joinedAt ?? today(),
    aadhaar: init?.aadhaar ?? "",
    pan: init?.pan ?? "",
    bankName: init?.bankName ?? "",
    accountHolder: init?.accountHolder ?? "",
    accountNumber: init?.accountNumber ?? "",
    ifsc: init?.ifsc ?? "",
    salary: init ? String(init.salary || "") : "",
    notes: init?.notes ?? "",
    active: init?.active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // documents picked here are uploaded right after the record is saved
  const [staged, setStaged] = useState<StagedDoc[]>([]);
  const [docLabel, setDocLabel] = useState(SUPPORT_DOCS[0]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!f.name.trim()) return setErr("Please enter the name");
    if (!f.role.trim()) return setErr("Please enter the work / designation");
    if (temp && digits(f.mobile).length !== 10) return setErr("Please enter the 10 digit mobile number of the helper");
    if (f.mobile && digits(f.mobile).length !== 10) return setErr("Mobile must be 10 digits");
    if (f.aadhaar && digits(f.aadhaar).length !== 12) return setErr("Aadhaar must be 12 digits");
    if (f.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(f.pan)) return setErr("PAN number looks wrong (format: ABCDE1234F)");
    if (!temp && f.accountNumber && !/^\d{9,18}$/.test(f.accountNumber)) return setErr("Account number must be 9 to 18 digits");
    if (!temp && f.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.ifsc)) return setErr("IFSC code looks wrong (format: SBIN0001234)");
    setBusy(true);
    setErr("");
    const res = await saveSupportStaff({
      id: init?.id,
      name: f.name,
      role: f.role,
      mobile: f.mobile,
      address: f.address.trim(),
      dob: temp ? "" : f.dob,
      joinedAt: f.joinedAt,
      aadhaar: temp ? "" : f.aadhaar,
      pan: temp ? "" : f.pan,
      bankName: temp ? "" : f.bankName.trim(),
      accountHolder: temp ? "" : f.accountHolder.trim(),
      accountNumber: temp ? "" : f.accountNumber,
      ifsc: temp ? "" : f.ifsc,
      salary: temp ? 0 : Number(digits(f.salary)) || 0,
      active: f.active,
      notes: f.notes.trim(),
      temporary: temp,
      eventName: f.eventName.trim(),
      validTill: temp ? f.validTill : "",
    }, staged);
    setBusy(false);
    if (res.error) return setErr(res.error);
    const amt = Number(digits(f.amount)) || 0;
    if (temp && !init && amt > 0) {
      const d = today();
      const ev = f.eventName.trim();
      update(
        (c) => {
          c.maint.push({
            id: uid("mt"),
            title: `Helper: ${f.name.trim()} — ${f.role.trim()}${ev ? ` (${ev})` : ""}`,
            area: "Other",
            priority: "Low",
            status: "Done",
            reportedOn: d,
            doneOn: d,
            cost: amt,
            vendor: f.name.trim(),
            notes: `Added from Temporary helper · helper:${res.id}`,
          });
        },
        who,
        `Helper ${f.name.trim()} — ${money(amt)} added to maintenance`
      );
    }
    toast(init ? "Details updated" : `${f.name.trim()} added${temp && !init && amt > 0 ? ` · ${money(amt)} added to maintenance` : ""}`);
    if (res.warn) toast(res.warn, "warn");
    onClose();
  };

  const pick = (file?: File | null) => {
    if (!file) return;
    if (!(file.type.startsWith("image/") || file.type === "application/pdf" || /\.pdf$/i.test(file.name))) return setErr("Please choose a photo (JPG / PNG) or a PDF");
    if (file.size > (SERVER ? 10 : 1.5) * 1024 * 1024) return setErr(`File is too large — keep it under ${SERVER ? "10" : "1.5"} MB`);
    setErr("");
    setStaged((l) => [...l, { label: docLabel, file }]);
  };

  return (
    <Modal
      title={init ? `Edit — ${init.name}` : temp ? "Add temporary helper" : "Add non-teaching staff"}
      wide
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Cancel</Btn>
          <Btn onClick={save} disabled={busy}>{busy ? (staged.length ? "Saving & uploading…" : "Saving…") : init ? "Save changes" : temp ? "Add helper" : "Add staff"}</Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required>
          <input className="field" value={f.name} maxLength={120} onChange={(e) => set("name", e.target.value)} autoFocus />
        </Field>
        <Field label={temp ? "Duty / work" : "Work / designation"} required>
          <input className="field" list="support-roles" value={f.role} maxLength={80} onChange={(e) => set("role", e.target.value)} />
          <datalist id="support-roles">
            {(temp ? HELPER_DUTIES : SUPPORT_ROLES).map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Mobile number" required={temp}>
          <input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", digits(e.target.value))} />
        </Field>
        {temp && (
          <>
            <Field label="Function / event">
              <input className="field" value={f.eventName} maxLength={120} onChange={(e) => set("eventName", e.target.value)} placeholder="e.g. Annual Jalsa 2026" />
            </Field>
            <Field label="ID card valid till">
              <DateInput className="field" value={f.validTill} onChange={(e) => set("validTill", e.target.value)} />
            </Field>
            {!init && (
              <Field label="Amount (₹) — optional, added to Maintenance as expense">
                <input className="field" inputMode="numeric" value={f.amount} onChange={(e) => set("amount", digits(e.target.value))} placeholder="e.g. 500" />
              </Field>
            )}
          </>
        )}
        {!temp && (
        <Field label="Monthly salary (₹)">
          <input className="field" inputMode="numeric" value={f.salary} onChange={(e) => set("salary", digits(e.target.value))} placeholder="e.g. 9000" />
        </Field>
        )}
        {!temp && (
        <Field label="Date of birth">
          <DateInput className="field" max={today()} value={f.dob} onChange={(e) => set("dob", e.target.value)} />
        </Field>
        )}
        <Field label={temp ? "Issued on" : "Joined on"}>
          <DateInput className="field" value={f.joinedAt} onChange={(e) => set("joinedAt", e.target.value)} />
        </Field>
        {!temp && (
        <Field label="Aadhaar number">
          <input className="field" inputMode="numeric" maxLength={12} value={f.aadhaar} onChange={(e) => set("aadhaar", digits(e.target.value))} placeholder="12 digits" />
        </Field>
        )}
        {!temp && (
        <Field label="PAN number">
          <input className="field" maxLength={10} value={f.pan} onChange={(e) => set("pan", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="ABCDE1234F" />
        </Field>
        )}
        {!temp && (
        <Field label="Bank name">
          <input className="field" maxLength={100} value={f.bankName} onChange={(e) => set("bankName", e.target.value)} placeholder="e.g. State Bank of India" />
        </Field>
        )}
        {!temp && (
        <Field label="Account holder name">
          <input className="field" maxLength={120} value={f.accountHolder} onChange={(e) => set("accountHolder", e.target.value)} placeholder="Name as on the bank account" />
        </Field>
        )}
        {!temp && (
        <Field label="Account number">
          <input className="field" inputMode="numeric" maxLength={18} value={f.accountNumber} onChange={(e) => set("accountNumber", digits(e.target.value))} placeholder="9 to 18 digits" />
        </Field>
        )}
        {!temp && (
        <Field label="IFSC code">
          <input className="field" maxLength={11} value={f.ifsc} onChange={(e) => set("ifsc", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="SBIN0001234" />
        </Field>
        )}
        <Field label="Status" group>
          <Toggle options={["Working", "Left"]} value={f.active ? "Working" : "Left"} onChange={(v) => set("active", v === "Working")} />
        </Field>
        <Field label="Address" className="sm:col-span-2">
          <input className="field" value={f.address} maxLength={300} onChange={(e) => set("address", e.target.value)} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <input className="field" value={f.notes} maxLength={500} onChange={(e) => set("notes", e.target.value)} placeholder="Anything worth remembering" />
        </Field>

        <div className="sm:col-span-2">
          <p className="mb-2 text-[11px] uppercase tracking-[0.16em] text-muted">Documents {init ? "(add more)" : "(optional — saved together with the record)"}</p>
          <div className="flex flex-wrap items-end gap-3 border border-line bg-cream/60 p-4">
            <Field label="Document type" className="min-w-[220px] flex-1">
              <select className="field" value={docLabel} onChange={(e) => setDocLabel(e.target.value)}>
                {SUPPORT_DOCS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
            <label className="cursor-pointer bg-sage px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-paper transition hover:bg-sage-deep">
              Choose file
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  pick(file);
                }}
              />
            </label>
          </div>
          <p className="mt-2 text-xs text-muted">Photo (JPG / PNG) or PDF up to {SERVER ? "10" : "1.5"} MB. Aadhaar, PAN, photograph, appointment letter …</p>
          {staged.length > 0 && (
            <ul className="mt-3 divide-y divide-line border border-line">
              {staged.map((d, i) => (
                <li key={`${d.file.name}-${i}`} className="flex items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{d.label}</p>
                    <p className="truncate text-xs text-muted">{d.file.name} · {fmtSize(d.file.size)}</p>
                  </div>
                  <Btn size="sm" variant="ghost" onClick={() => setStaged((l) => l.filter((_, j) => j !== i))}>Remove</Btn>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {err && <p className="mt-4 text-sm text-[#9a5a3a]">{err}</p>}
    </Modal>
  );
}

/* ---------------- one person: details · salary · documents ---------------- */
function DetailModal({ id, who, onClose, onEdit, go }: { id: string; who: string; onClose: () => void; onEdit: (s: SStaff) => void; go: (p: AdminPage) => void }) {
  const { staff } = useSupportStaff();
  const st = staff.find((x) => x.id === id);
  const [tab, setTab] = useState<"details" | "docs" | "spent">("details");
  const snap = useDb();
  const [sp, setSp] = useState({ amount: "", date: today(), note: "" });
  const [idCard, setIdCard] = useState(false);
  const [view, setView] = useState<{ key: string; name: string; type: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [label, setLabel] = useState(SUPPORT_DOCS[0]);
  if (!st) return null;

  const done = (e: string, ok: string) => (e ? setErr(e) : (setErr(""), toast(ok)));

  // money spent on this helper — each one is a Maintenance entry (so it is also in Finance, the ledger and the balance)
  const tag = `helper:${st.id}`;
  const spent = snap.maint.filter((m) => (m.notes || "").includes(tag)).sort((a, b) => (b.doneOn || b.reportedOn).localeCompare(a.doneOn || a.reportedOn));
  const spentTotal = spent.reduce((a, m) => a + m.cost, 0);
  const addSpent = () => {
    const amt = Number(digits(sp.amount)) || 0;
    if (amt <= 0) return setErr("Enter the amount");
    setErr("");
    const ev = st.eventName ? ` (${st.eventName})` : "";
    update(
      (c) => {
        c.maint.push({ id: uid("mt"), title: `Helper: ${st.name} — ${st.role}${ev}${sp.note.trim() ? ` — ${sp.note.trim()}` : ""}`, area: "Other", priority: "Low", status: "Done", reportedOn: sp.date, doneOn: sp.date, cost: amt, vendor: st.name, notes: `Added from Temporary helper · ${tag}` });
      },
      who,
      `Helper ${st.name} — ${money(amt)} added to maintenance`
    );
    toast(`${money(amt)} added to maintenance`);
    setSp({ amount: "", date: today(), note: "" });
  };

  const upload = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    done(await addSupportDoc(st, label, file), `${label} uploaded`);
    setBusy(false);
  };

  const del = async () => {
    if (!window.confirm(`Delete ${st.name} and all of this record (documents and salary history)?`)) return;
    const e = await deleteSupportStaff(st);
    if (e) return toast(e, "warn");
    toast("Record deleted");
    onClose();
  };

  const tabBtn = (k: typeof tab, text: string) => (
    <button
      type="button"
      onClick={() => setTab(k)}
      className={`px-4 py-2 text-[11px] uppercase tracking-[0.16em] transition ${tab === k ? "bg-sage text-paper" : "border border-line text-muted hover:border-gold"}`}
    >
      {text}
    </button>
  );

  return (
    <Modal
      title={`${st.name} · ${st.role}`}
      wide
      onClose={onClose}
      footer={
        <>
          <Btn variant="danger" onClick={del}>Delete record</Btn>
          {st.temporary && <Btn variant="line" onClick={() => setIdCard(true)}>ID card</Btn>}
          {!st.temporary && st.active && <Btn variant="line" onClick={() => go("payroll")}>Pay salary</Btn>}
          <Btn variant="line" onClick={() => onEdit(st)}>Edit details</Btn>
          <Btn onClick={onClose}>Close</Btn>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={st.name} size={64} />
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-display text-2xl text-ink">{st.name}</h4>
            <Badge tone={st.active ? "sage" : "muted"}>{st.active ? "Working" : "Left"}</Badge>
          </div>
          <p className="text-sm text-muted">{st.temporary ? `${st.role} · ${st.eventName || "Temporary helper"}` : `${st.role} · ${money(st.salary)} / month`}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {tabBtn("details", "Details")}
        {st.temporary && tabBtn("spent", `Amount spent (${spent.length})`)}
        {tabBtn("docs", `Documents (${st.docs.length})`)}
      </div>
      {err && <p className="mt-3 text-sm text-[#9a5a3a]">{err}</p>}

      {tab === "details" && (
        <div className="mt-5">
          <KV
            rows={
              st.temporary
                ? [
                    ["Mobile", st.mobile],
                    ["Function / event", st.eventName],
                    ["Issued on", st.joinedAt ? fmtD(st.joinedAt) : ""],
                    ["ID card valid till", st.validTill ? fmtD(st.validTill) : ""],
                    ["Address", st.address],
                    ["Notes", st.notes],
                  ]
                : [
                    ["Mobile", st.mobile],
                    ["Monthly salary", money(st.salary)],
                    ["Date of birth", st.dob ? fmtD(st.dob) : ""],
                    ["Joined on", st.joinedAt ? fmtD(st.joinedAt) : ""],
                    ["Aadhaar", st.aadhaar],
                    ["PAN", st.pan],
                    ["Bank name", st.bankName],
                    ["Account holder", st.accountHolder],
                    ["Account number", st.accountNumber],
                    ["IFSC code", st.ifsc],
                    ["Address", st.address],
                    ["Notes", st.notes],
                  ]
            }
          />
        </div>
      )}

      {tab === "spent" && (
        <div className="mt-5">
          <div className="border border-line bg-cream/60 p-4">
            <p className="mb-3 text-[11px] uppercase tracking-[0.16em] text-muted">Add amount — goes to Maintenance and is deducted from the madarsa balance</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Amount (₹)">
                <input className="field" inputMode="numeric" value={sp.amount} onChange={(e) => setSp((p) => ({ ...p, amount: digits(e.target.value) }))} placeholder="e.g. 500" />
              </Field>
              <Field label="Date">
                <DateInput className="field" value={sp.date} onChange={(e) => setSp((p) => ({ ...p, date: e.target.value }))} />
              </Field>
              <Field label="Note">
                <input className="field" value={sp.note} maxLength={100} onChange={(e) => setSp((p) => ({ ...p, note: e.target.value }))} placeholder="e.g. food, travel, wages" />
              </Field>
            </div>
            <div className="mt-4 flex justify-end border-t border-line pt-3">
              <Btn onClick={addSpent}>Add amount</Btn>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted">Total spent on {st.name}: <span className="font-semibold text-ink">{money(spentTotal)}</span> · {spent.length} entr{spent.length === 1 ? "y" : "ies"}</p>
          {spent.length === 0 ? (
            <Empty text="No amount recorded for this helper yet." />
          ) : (
            <ul className="mt-3 divide-y divide-line border border-line">
              {spent.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{money(m.cost)}</p>
                    <p className="truncate text-xs text-muted">{fmtD(m.doneOn || m.reportedOn)} · {m.title}</p>
                  </div>
                  <Btn
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm("Delete this entry? It will also be removed from Maintenance and the balance.")) {
                        update((c) => { c.maint = c.maint.filter((x) => x.id !== m.id); }, who, `Deleted helper amount ${money(m.cost)} (${st.name})`);
                        toast("Entry deleted");
                      }
                    }}
                  >
                    Delete
                  </Btn>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "docs" && (
        <div className="mt-5">
          <div className="flex flex-wrap items-end gap-3 border border-line bg-cream/60 p-4">
            <Field label="Document type" className="min-w-[220px] flex-1">
              <select className="field" value={label} onChange={(e) => setLabel(e.target.value)}>
                {SUPPORT_DOCS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </Field>
            <label className={`cursor-pointer px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-paper transition ${busy ? "bg-muted" : "bg-sage hover:bg-sage-deep"}`}>
              {busy ? "Uploading…" : "Upload file"}
              <input
                type="file"
                accept="image/*,application/pdf"
                className="hidden"
                disabled={busy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  await upload(file);
                }}
              />
            </label>
          </div>
          <p className="mt-2 text-xs text-muted">Photo (JPG / PNG) or PDF up to 1.5 MB.</p>
          {st.docs.length === 0 ? (
            <Empty text="No documents uploaded yet." />
          ) : (
            <ul className="mt-4 divide-y divide-line border border-line">
              {st.docs.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{d.label}</p>
                    <p className="truncate text-xs text-muted">{d.name} · {fmtSize(d.size)} · {fmtD(d.addedAt)}</p>
                  </div>
                  <Btn size="sm" variant="line" onClick={() => setView({ key: supportDocKey(st.id, d.id), name: d.name, type: d.type })}>View</Btn>
                  <Btn
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (window.confirm(`Delete ${d.label}?`)) done(await removeSupportDoc(st, d), "Document deleted");
                    }}
                  >
                    Delete
                  </Btn>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {view && <FileViewer fileKey={view.key} name={view.name} type={view.type} onClose={() => setView(null)} />}
      {idCard && <IdCardDialog people={[supportToId(st)]} onClose={() => setIdCard(false)} />}
    </Modal>
  );
}

/* ---------------- page ---------------- */
export default function SupportStaff({ autoAdd, who, go }: PageProps) {
  const { staff, loaded, error } = useSupportStaff();
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"Working" | "Left" | "All">("Working");
  const [form, setForm] = useState<{ init?: SStaff; temporary?: boolean } | null>(autoAdd ? {} : null);
  const [open, setOpen] = useState<string | null>(null);
  const [kind, setKind] = useState<"Regular" | "Temporary">("Regular");
  const [ids, setIds] = useState<SStaff[] | null>(null);

  useEffect(() => {
    void loadSupportStaff();
  }, []);

  const list = useMemo(
    () =>
      staff.filter(
        (x) =>
          x.temporary === (kind === "Temporary") &&
          (show === "All" || (show === "Working" ? x.active : !x.active)) &&
          `${x.name} ${x.role} ${x.mobile}`.toLowerCase().includes(q.toLowerCase())
      ),
    [staff, q, show, kind]
  );
  const temps = staff.filter((x) => x.temporary);
  const regulars = staff.filter((x) => !x.temporary);
  const isTemp = kind === "Temporary";
  const expired = (x: SStaff) => !!x.validTill && x.validTill < today();
  const working = staff.filter((x) => x.active && !x.temporary);
  const payroll = working.reduce((a, x) => a + x.salary, 0);

  return (
    <Panel
      title="Non-teaching staff"
      sub={
        isTemp
          ? "Temporary helpers for a function or event — just name, mobile number and an ID card. No salary, no login."
          : "Record of the cook, peon and other staff — details and documents. Their salary is paid from the Salary page. They have no login."
      }
      action={
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={q} onChange={setQ} placeholder={isTemp ? "Search name, duty, event, mobile…" : "Search name, work, mobile…"} />
          {isTemp ? (
            <>
              <Btn variant="line" onClick={() => setIds(list)} disabled={list.length === 0}>Print all ID cards ({list.length})</Btn>
              <Btn onClick={() => setForm({ temporary: true })}>+ Add helper</Btn>
            </>
          ) : (
            <Btn onClick={() => setForm({})}>+ Add staff</Btn>
          )}
        </div>
      }
      flush
    >
      <div className="flex gap-2 border-b border-line px-5 py-3">
        {(["Regular", "Temporary"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => { setKind(k); setShow(k === "Temporary" ? "All" : "Working"); }}
            className={`px-4 py-2 text-[11px] uppercase tracking-[0.16em] transition ${kind === k ? "bg-ink text-paper" : "border border-line text-muted hover:border-gold"}`}
          >
            {k === "Regular" ? `Regular staff (${regulars.length})` : `Temporary helpers (${temps.length})`}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="flex gap-2">
          {(["Working", "Left", "All"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setShow(k)}
              className={`px-3 py-1.5 text-[10.5px] uppercase tracking-[0.16em] transition ${show === k ? "bg-sage text-paper" : "border border-line text-muted hover:border-gold"}`}
            >
              {isTemp ? { Working: "Active", Left: "Closed", All: "All" }[k] : k}
            </button>
          ))}
        </div>
        {isTemp ? (
          <p className="text-xs text-muted">
            {temps.filter((x) => x.active && !expired(x)).length} active · {temps.filter(expired).length} card{temps.filter(expired).length === 1 ? "" : "s"} expired
          </p>
        ) : (
        <p className="text-xs text-muted">
          {working.length} working · monthly salary total <span className="font-semibold text-ink">{money(payroll)}</span> ·{" "}
          <button type="button" onClick={() => go("payroll")} className="font-semibold text-sage-deep underline-offset-2 hover:underline">
            Pay salary →
          </button>
        </p>
        )}
      </div>

      {error && <p className="px-5 py-3 text-sm text-[#9a5a3a]">{error}</p>}
      {!loaded ? (
        <Empty text="Loading…" />
      ) : list.length === 0 ? (
        <Empty text={staff.some((x) => x.temporary === isTemp) ? "No one matches this filter." : isTemp ? "No temporary helpers yet. Use “Add helper” before a function." : "No non-teaching staff added yet. Use “Add staff” to start the record."} />
      ) : isTemp ? (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Duty</th>
              <th className={th}>Mobile</th>
              <th className={th}>Function / event</th>
              <th className={th}>Valid till</th>
              <th className={th}>Status</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id} className="transition hover:bg-cream/50">
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <Avatar name={x.name} size={34} />
                    <span className="font-medium">{x.name}</span>
                  </div>
                </td>
                <td className={td}>{x.role}</td>
                <td className={`${td} text-muted`}>{x.mobile || "—"}</td>
                <td className={`${td} text-muted`}>{x.eventName || "—"}</td>
                <td className={td}>{x.validTill ? fmtD(x.validTill) : "—"}</td>
                <td className={td}>
                  <Badge tone={x.active && !expired(x) ? "sage" : "muted"}>{!x.active ? "Closed" : expired(x) ? "Expired" : "Active"}</Badge>
                </td>
                <td className={`${td} whitespace-nowrap text-right`}>
                  <Btn size="sm" variant="line" onClick={() => setIds([x])}>ID card</Btn>{" "}
                  <Btn size="sm" variant="line" onClick={() => setOpen(x.id)}>Open</Btn>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Name</th>
              <th className={th}>Work</th>
              <th className={th}>Mobile</th>
              <th className={th}>Monthly salary</th>
              <th className={th}>Joined</th>
              <th className={th}>Docs</th>
              <th className={th}>Status</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {list.map((x) => (
              <tr key={x.id} className="transition hover:bg-cream/50">
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <Avatar name={x.name} size={34} />
                    <span className="font-medium">{x.name}</span>
                  </div>
                </td>
                <td className={td}>{x.role}</td>
                <td className={`${td} text-muted`}>{x.mobile || "—"}</td>
                <td className={td}>{money(x.salary)}</td>
                <td className={`${td} text-muted`}>{x.joinedAt ? fmtD(x.joinedAt) : "—"}</td>
                <td className={`${td} text-muted`}>{x.docs.length}</td>
                <td className={td}><Badge tone={x.active ? "sage" : "muted"}>{x.active ? "Working" : "Left"}</Badge></td>
                <td className={`${td} text-right`}>
                  <Btn size="sm" variant="line" onClick={() => setOpen(x.id)}>Open</Btn>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      {form && <FormModal init={form.init} temporary={form.temporary} who={who} onClose={() => setForm(null)} />}
      {ids && <IdCardDialog people={ids.map((x) => supportToId(x))} onClose={() => setIds(null)} />}
      {open && (
        <DetailModal
          id={open}
          who={who}
          onClose={() => setOpen(null)}
          go={go}
          onEdit={(x) => {
            setOpen(null);
            setForm({ init: x });
          }}
        />
      )}
    </Panel>
  );
}
