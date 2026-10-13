import { useEffect, useMemo, useState } from "react";
import { SERVER } from "../api/client";
import { digits, fmtSize } from "../admission/data";
import { Field, Toggle } from "../forms/ui";
import { fmtD, money, type PageProps } from "./db";
import {
  SUPPORT_DOCS,
  SUPPORT_PAY_MODES,
  SUPPORT_ROLES,
  calcSupportSalary,
  addSupportDoc,
  addSupportPayment,
  deleteSupportStaff,
  loadSupportStaff,
  removeSupportDoc,
  removeSupportPayment,
  saveSupportStaff,
  supportDocKey,
  useSupportStaff,
  type SStaff,
  type StagedDoc,
} from "./supportStore";
import { Avatar, Badge, Btn, Empty, KV, Modal, Panel, SearchBox, TableWrap, td, th, toast } from "./ui";
import { FileViewer } from "./viewer";
import { DateInput } from "../DateInput";

const thisMonth = () => new Date().toISOString().slice(0, 7);
const today = () => new Date().toISOString().slice(0, 10);
const monthLabel = (m: string) => {
  const [y, mo] = m.split("-");
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
};

/* ---------------- add / edit ---------------- */
function FormModal({ init, onClose }: { init?: SStaff; onClose: () => void }) {
  const [f, setF] = useState({
    name: init?.name ?? "",
    role: init?.role ?? SUPPORT_ROLES[0],
    mobile: init?.mobile ?? "",
    address: init?.address ?? "",
    dob: init?.dob ?? "",
    joinedAt: init?.joinedAt ?? today(),
    aadhaar: init?.aadhaar ?? "",
    pan: init?.pan ?? "",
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
    if (f.mobile && digits(f.mobile).length !== 10) return setErr("Mobile must be 10 digits");
    if (f.aadhaar && digits(f.aadhaar).length !== 12) return setErr("Aadhaar must be 12 digits");
    if (f.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(f.pan)) return setErr("PAN number looks wrong (format: ABCDE1234F)");
    setBusy(true);
    setErr("");
    const res = await saveSupportStaff({
      id: init?.id,
      name: f.name,
      role: f.role,
      mobile: f.mobile,
      address: f.address.trim(),
      dob: f.dob,
      joinedAt: f.joinedAt,
      aadhaar: f.aadhaar,
      pan: f.pan,
      salary: Number(digits(f.salary)) || 0,
      active: f.active,
      notes: f.notes.trim(),
    }, staged);
    setBusy(false);
    if (res.error) return setErr(res.error);
    toast(init ? "Details updated" : `${f.name.trim()} added`);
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
      title={init ? `Edit — ${init.name}` : "Add non-teaching staff"}
      wide
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Cancel</Btn>
          <Btn onClick={save} disabled={busy}>{busy ? (staged.length ? "Saving & uploading…" : "Saving…") : init ? "Save changes" : "Add staff"}</Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required>
          <input className="field" value={f.name} maxLength={120} onChange={(e) => set("name", e.target.value)} autoFocus />
        </Field>
        <Field label="Work / designation" required>
          <input className="field" list="support-roles" value={f.role} maxLength={80} onChange={(e) => set("role", e.target.value)} />
          <datalist id="support-roles">
            {SUPPORT_ROLES.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
        <Field label="Mobile number">
          <input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", digits(e.target.value))} />
        </Field>
        <Field label="Monthly salary (₹)">
          <input className="field" inputMode="numeric" value={f.salary} onChange={(e) => set("salary", digits(e.target.value))} placeholder="e.g. 9000" />
        </Field>
        <Field label="Date of birth">
          <DateInput className="field" max={today()} value={f.dob} onChange={(e) => set("dob", e.target.value)} />
        </Field>
        <Field label="Joined on">
          <DateInput className="field" value={f.joinedAt} onChange={(e) => set("joinedAt", e.target.value)} />
        </Field>
        <Field label="Aadhaar number">
          <input className="field" inputMode="numeric" maxLength={12} value={f.aadhaar} onChange={(e) => set("aadhaar", digits(e.target.value))} placeholder="12 digits" />
        </Field>
        <Field label="PAN number">
          <input className="field" maxLength={10} value={f.pan} onChange={(e) => set("pan", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="ABCDE1234F" />
        </Field>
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
function DetailModal({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: (s: SStaff) => void }) {
  const { staff } = useSupportStaff();
  const st = staff.find((x) => x.id === id);
  const [tab, setTab] = useState<"details" | "salary" | "docs">("details");
  const [view, setView] = useState<{ key: string; name: string; type: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [label, setLabel] = useState(SUPPORT_DOCS[0]);
  const [pay, setPay] = useState({ forMonth: thisMonth(), base: "", absentDays: "", otherDeduction: "", bonus: "", paidOn: today(), mode: SUPPORT_PAY_MODES[0], note: "" });
  if (!st) return null;

  const year = String(new Date().getFullYear());
  const paidThisYear = st.payments.filter((p) => p.forMonth.startsWith(year)).reduce((a, p) => a + p.amount, 0);
  const done = (e: string, ok: string) => (e ? setErr(e) : (setErr(""), toast(ok)));

  // salary calculation — same rules as the teacher payroll
  const baseNum = Number(digits(pay.base || String(st.salary)));
  const calc = calcSupportSalary(baseNum, pay.forMonth, Number(digits(pay.absentDays)) || 0, Number(digits(pay.otherDeduction)) || 0, Number(digits(pay.bonus)) || 0);

  const addPay = async () => {
    if (!baseNum) return setErr("Set the monthly salary first (Edit details) or type it in the Salary field");
    if (calc.net < 0) return setErr("Deductions are more than the salary");
    const already = st.payments.find((p) => p.forMonth === pay.forMonth);
    if (already && !window.confirm(`Salary for ${monthLabel(pay.forMonth)} is already recorded (${money(already.amount)}). Record another payment for the same month?`)) return;
    setBusy(true);
    done(
      await addSupportPayment(st, {
        forMonth: pay.forMonth,
        paidOn: pay.paidOn,
        note: pay.note.trim(),
        mode: pay.mode,
        base: baseNum,
        absentDays: Number(digits(pay.absentDays)) || 0,
        otherDeduction: Number(digits(pay.otherDeduction)) || 0,
        bonus: Number(digits(pay.bonus)) || 0,
      }),
      "Salary payment recorded — added to the expenses"
    );
    setPay({ forMonth: thisMonth(), base: "", absentDays: "", otherDeduction: "", bonus: "", paidOn: today(), mode: SUPPORT_PAY_MODES[0], note: "" });
    setBusy(false);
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
          <p className="text-sm text-muted">{st.role} · {money(st.salary)} / month</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {tabBtn("details", "Details")}
        {tabBtn("salary", `Salary (${st.payments.length})`)}
        {tabBtn("docs", `Documents (${st.docs.length})`)}
      </div>
      {err && <p className="mt-3 text-sm text-[#9a5a3a]">{err}</p>}

      {tab === "details" && (
        <div className="mt-5">
          <KV
            rows={[
              ["Mobile", st.mobile],
              ["Monthly salary", money(st.salary)],
              ["Date of birth", st.dob ? fmtD(st.dob) : ""],
              ["Joined on", st.joinedAt ? fmtD(st.joinedAt) : ""],
              ["Aadhaar", st.aadhaar],
              ["PAN", st.pan],
              ["Address", st.address],
              ["Notes", st.notes],
            ]}
          />
        </div>
      )}

      {tab === "salary" && (
        <div className="mt-5">
          <div className="border border-line bg-cream/60 p-4">
            <p className="mb-3 text-[11px] uppercase tracking-[0.16em] text-muted">Salary calculation — recorded as an expense</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="For month">
                <input type="month" className="field" value={pay.forMonth} onChange={(e) => e.target.value && setPay((p) => ({ ...p, forMonth: e.target.value }))} />
              </Field>
              <Field label="Monthly salary (₹)">
                <input className="field" inputMode="numeric" value={pay.base} placeholder={String(st.salary || "")} onChange={(e) => setPay((p) => ({ ...p, base: digits(e.target.value) }))} />
              </Field>
              <Field label={`Absent days (of ${calc.days})`}>
                <input className="field" inputMode="numeric" maxLength={2} value={pay.absentDays} placeholder="0" onChange={(e) => setPay((p) => ({ ...p, absentDays: digits(e.target.value) }))} />
              </Field>
              <Field label="Advance / other deduction (₹)">
                <input className="field" inputMode="numeric" value={pay.otherDeduction} placeholder="0" onChange={(e) => setPay((p) => ({ ...p, otherDeduction: digits(e.target.value) }))} />
              </Field>
              <Field label="Bonus / extra (₹)">
                <input className="field" inputMode="numeric" value={pay.bonus} placeholder="0" onChange={(e) => setPay((p) => ({ ...p, bonus: digits(e.target.value) }))} />
              </Field>
              <Field label="Paid on">
                <DateInput className="field" value={pay.paidOn} onChange={(e) => setPay((p) => ({ ...p, paidOn: e.target.value }))} />
              </Field>
              <Field label="Paid by">
                <select className="field" value={pay.mode} onChange={(e) => setPay((p) => ({ ...p, mode: e.target.value }))}>
                  {SUPPORT_PAY_MODES.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              <Field label="Note">
                <input className="field" value={pay.note} maxLength={200} onChange={(e) => setPay((p) => ({ ...p, note: e.target.value }))} placeholder="optional" />
              </Field>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <p className="text-sm text-muted">
                {money(baseNum)}
                {calc.absentDeduction > 0 && <> − {money(calc.absentDeduction)} <span className="text-xs">(absent)</span></>}
                {Number(digits(pay.otherDeduction)) > 0 && <> − {money(Number(digits(pay.otherDeduction)))}</>}
                {Number(digits(pay.bonus)) > 0 && <> + {money(Number(digits(pay.bonus)))}</>} ={" "}
                <span className={`text-base font-semibold ${calc.net < 0 ? "text-[#9a5a3a]" : "text-ink"}`}>{money(calc.net)}</span> to pay
              </p>
              <Btn onClick={addPay} disabled={busy}>Record salary</Btn>
            </div>
          </div>
          <p className="mt-3 text-sm text-muted">Paid in {year}: <span className="font-semibold text-ink">{money(paidThisYear)}</span></p>
          {st.payments.length === 0 ? (
            <Empty text="No salary payments recorded yet." />
          ) : (
            <ul className="mt-3 divide-y divide-line border border-line">
              {st.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-ink">{monthLabel(p.forMonth)} — {money(p.amount)}</p>
                    {(p.base ?? 0) > 0 && (
                      <p className="text-xs text-muted">
                        {money(p.base)}
                        {p.absentDeduction > 0 ? ` − ${money(p.absentDeduction)} (${p.absentDays} day${p.absentDays === 1 ? "" : "s"} absent)` : ""}
                        {p.otherDeduction > 0 ? ` − ${money(p.otherDeduction)}` : ""}
                        {p.bonus > 0 ? ` + ${money(p.bonus)} bonus` : ""}
                      </p>
                    )}
                    <p className="truncate text-xs text-muted">Paid on {p.paidOn ? fmtD(p.paidOn) : "—"}{p.mode ? ` · ${p.mode}` : ""}{p.note ? ` · ${p.note}` : ""}</p>
                  </div>
                  <Btn
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (window.confirm("Delete this salary entry?")) done(await removeSupportPayment(st, p), "Entry deleted");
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
    </Modal>
  );
}

/* ---------------- page ---------------- */
export default function SupportStaff({ autoAdd }: PageProps) {
  const { staff, loaded, error } = useSupportStaff();
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"Working" | "Left" | "All">("Working");
  const [form, setForm] = useState<{ init?: SStaff } | null>(autoAdd ? {} : null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    void loadSupportStaff();
  }, []);

  const list = useMemo(
    () =>
      staff.filter(
        (x) =>
          (show === "All" || (show === "Working" ? x.active : !x.active)) &&
          `${x.name} ${x.role} ${x.mobile}`.toLowerCase().includes(q.toLowerCase())
      ),
    [staff, q, show]
  );
  const working = staff.filter((x) => x.active);
  const payroll = working.reduce((a, x) => a + x.salary, 0);
  const ym = thisMonth();
  const paidThisMonth = (x: SStaff) => x.payments.some((p) => p.forMonth === ym);
  const due = working.filter((x) => x.salary > 0 && !paidThisMonth(x));
  const dueAmt = due.reduce((a, x) => a + x.salary, 0);

  return (
    <Panel
      title="Non-teaching staff"
      sub="Record of the cook, peon and other staff — details, salary calculation and documents. Salary paid is added to the expenses. They have no login."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, work, mobile…" />
          <Btn onClick={() => setForm({})}>+ Add staff</Btn>
        </div>
      }
      flush
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="flex gap-2">
          {(["Working", "Left", "All"] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setShow(k)}
              className={`px-3 py-1.5 text-[10.5px] uppercase tracking-[0.16em] transition ${show === k ? "bg-sage text-paper" : "border border-line text-muted hover:border-gold"}`}
            >
              {k}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">
          {working.length} working · monthly salary total <span className="font-semibold text-ink">{money(payroll)}</span>
          {due.length > 0 && <> · {monthLabel(ym)} salary due <span className="font-semibold text-[#9a5a3a]">{money(dueAmt)}</span> ({due.length})</>}
        </p>
      </div>

      {error && <p className="px-5 py-3 text-sm text-[#9a5a3a]">{error}</p>}
      {!loaded ? (
        <Empty text="Loading…" />
      ) : list.length === 0 ? (
        <Empty text={staff.length ? "No one matches this filter." : "No non-teaching staff added yet. Use “Add staff” to start the record."} />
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
              <th className={th}>{monthLabel(ym)}</th>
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
                <td className={td}>
                  {x.salary <= 0 ? <span className="text-muted">—</span> : <Badge tone={paidThisMonth(x) ? "sage" : "clay"}>{paidThisMonth(x) ? "Salary paid" : "Salary due"}</Badge>}
                </td>
                <td className={td}><Badge tone={x.active ? "sage" : "muted"}>{x.active ? "Working" : "Left"}</Badge></td>
                <td className={`${td} text-right`}>
                  <Btn size="sm" variant="line" onClick={() => setOpen(x.id)}>Open</Btn>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}

      {form && <FormModal init={form.init} onClose={() => setForm(null)} />}
      {open && (
        <DetailModal
          id={open}
          onClose={() => setOpen(null)}
          onEdit={(x) => {
            setOpen(null);
            setForm({ init: x });
          }}
        />
      )}
    </Panel>
  );
}
