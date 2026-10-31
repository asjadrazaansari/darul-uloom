import { useState } from "react";
import { createPortal } from "react-dom";
import { Logo } from "../logos";
import { ORG } from "../content";
import { Field, Toggle } from "../forms/ui";
import {
  PAY_MODES_OFFICE,
  fmtD,
  money,
  monthLabel,
  paySalary,
  payable,
  salaryRec,
  todayStr,
  undoSalary,
  useDb,
  type PageProps,
  type SalaryRec,
  type Teacher,
} from "./db";
import { Badge, Btn, Empty, Modal, Panel, Stat, TableWrap, td, th, toast } from "./ui";
import { DateInput } from "../DateInput";

/* ------------------------------------------------------------------ */
/*  Salary slip (also used by the teacher's own login)                 */
/* ------------------------------------------------------------------ */
/** Whoever the slip is for — a Teacher fits this as is; non-teaching staff pass `kind: "Staff"`. */
export type PayslipPerson = { name: string; subject?: string; mobile?: string; joinedAt?: string; kind?: "Teacher" | "Staff" };

export function Payslip({ t, r }: { t: PayslipPerson; r: SalaryRec }) {
  const staff = t.kind === "Staff";
  const rows: [string, string, string][] = [
    ["Basic monthly salary", money(r.base), ""],
    ["Bonus / allowance", r.bonus ? money(r.bonus) : "—", ""],
    [`Unpaid leave deduction${r.unpaidDays ? ` (${r.unpaidDays} day${r.unpaidDays > 1 ? "s" : ""})` : ""}`, "", r.leaveDeduction ? money(r.leaveDeduction) : "—"],
    ["Advance / other deduction", "", r.otherDeduction ? money(r.otherDeduction) : "—"],
  ];
  return (
    <article className="mx-auto w-full max-w-[760px] border border-line bg-paper p-5 text-ink sm:p-7 print:max-w-none print:border-0 print:p-1">
      <header className="flex items-center gap-4 border-b border-line pb-4">
        <Logo kind="darul" className="h-16 w-16 shrink-0" />
        <div className="min-w-0 flex-1 text-center">
          <h2 className="font-display text-2xl font-semibold leading-tight">{ORG.name}</h2>
          <p className="font-display text-base text-sage-deep">{ORG.trust}</p>
          <p className="text-xs text-muted">{ORG.addressShort}</p>
        </div>
        <Logo kind="society" className="h-16 w-16 shrink-0" />
      </header>
      <div className="mt-4 bg-sage px-4 py-2.5 text-center text-paper">
        <p className="text-[13px] font-semibold uppercase tracking-[0.1em]">Salary slip — {monthLabel(r.month)}</p>
      </div>
      <div className="mt-4 grid gap-px border border-line bg-line text-sm sm:grid-cols-2">
        {[
          [staff ? "Staff member" : "Teacher", t.name],
          [staff ? "Work" : "Subject", t.subject || "—"],
          ["Mobile", t.mobile || "—"],
          ["Joined on", fmtD(t.joinedAt || "")],
        ].map(([k, v]) => (
          <div key={k} className="bg-paper px-3 py-2">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{k}</p>
            <p className="font-medium">{v}</p>
          </div>
        ))}
      </div>
      <table className="mt-4 w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="bg-cream px-3 py-2 text-left text-[10.5px] uppercase tracking-[0.14em] text-muted">Description</th>
            <th className="bg-cream px-3 py-2 text-right text-[10.5px] uppercase tracking-[0.14em] text-muted">Earnings</th>
            <th className="bg-cream px-3 py-2 text-right text-[10.5px] uppercase tracking-[0.14em] text-muted">Deductions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, a, b]) => (
            <tr key={k} className="border-b border-line">
              <td className="px-3 py-2">{k}</td>
              <td className="px-3 py-2 text-right">{a}</td>
              <td className="px-3 py-2 text-right">{b}</td>
            </tr>
          ))}
          <tr className="bg-[#eef2e8]">
            <td className="px-3 py-3 font-display text-xl text-sage-deep">Net salary paid</td>
            <td colSpan={2} className="px-3 py-3 text-right font-display text-2xl text-sage-deep">
              {money(r.net)}
            </td>
          </tr>
        </tbody>
      </table>
      <div className="mt-4 grid gap-px border border-line bg-line text-sm sm:grid-cols-3">
        {[
          ["Paid on", fmtD(r.paidOn)],
          ["Mode", r.mode],
          ["Reference", r.ref || "—"],
        ].map(([k, v]) => (
          <div key={k} className="bg-paper px-3 py-2">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{k}</p>
            <p className="font-medium">{v}</p>
          </div>
        ))}
      </div>
      {r.notes && <p className="mt-3 text-xs text-muted">Note: {r.notes}</p>}
      <div className="mt-10 grid grid-cols-2 gap-10 text-center text-xs text-muted">
        <div>
          <div className="mx-auto h-px w-4/5 bg-ink/40" />
          <p className="mt-2 text-ink">{staff ? "Staff member's signature" : "Teacher's signature"}</p>
        </div>
        <div>
          <div className="mx-auto h-px w-4/5 bg-ink/40" />
          <p className="mt-2 text-ink">{ORG.directorGeneralLine}</p>
        </div>
      </div>
    </article>
  );
}

export function PayslipModal({ t, r, onClose }: { t: PayslipPerson; r: SalaryRec; onClose: () => void }) {
  /* prints through a portal so only the slip is sent to the printer */
  return (
    <>
      <Modal
        title={`Salary slip — ${monthLabel(r.month)}`}
        wide
        onClose={onClose}
        footer={
          <>
            <Btn variant="line" onClick={onClose}>
              Close
            </Btn>
            <Btn onClick={() => window.print()}>Print / Save PDF</Btn>
          </>
        }
      >
        <Payslip t={t} r={r} />
      </Modal>
      {createPortal(
        <div className="print-portal">
          <Payslip t={t} r={r} />
        </div>,
        document.body
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Pay dialog                                                         */
/* ------------------------------------------------------------------ */
function PayForm({ t, ym, rec, who, onClose }: { t: Teacher; ym: string; rec?: SalaryRec; who: string; onClose: () => void }) {
  const s = useDb();
  const p = payable(s, t, ym);
  const [f, setF] = useState({
    base: String(rec?.base ?? p.base),
    ded: String(rec?.leaveDeduction ?? p.ded),
    bonus: String(rec?.bonus ?? 0),
    other: String(rec?.otherDeduction ?? 0),
    paidOn: rec?.paidOn ?? todayStr(),
    mode: rec?.mode ?? PAY_MODES_OFFICE[0],
    ref: rec?.ref ?? "",
    notes: rec?.notes ?? "",
  });
  const n = (v: string) => Number(v.replace(/\D/g, "")) || 0;
  const net = n(f.base) - n(f.ded) + n(f.bonus) - n(f.other);
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));

  const save = () => {
    if (!n(f.base)) return toast("Enter the basic salary", "warn");
    if (net < 0) return toast("Deductions are more than the salary", "warn");
    paySalary(
      {
        teacherId: t.id,
        month: ym,
        base: n(f.base),
        unpaidDays: rec?.unpaidDays ?? p.unpaid,
        leaveDeduction: n(f.ded),
        bonus: n(f.bonus),
        otherDeduction: n(f.other),
        net,
        paidOn: f.paidOn,
        mode: f.mode,
        ref: f.ref.trim(),
        notes: f.notes.trim(),
        by: who,
      },
      who
    );
    toast(`Salary of ${money(net)} recorded for ${t.name}`);
    onClose();
  };

  return (
    <Modal
      title={`${rec ? "Edit payment" : "Pay salary"} — ${t.name}`}
      wide
      onClose={onClose}
      footer={
        <>
          {rec && (
            <Btn
              variant="danger"
              onClick={() => {
                if (window.confirm("Reverse this salary payment?")) {
                  undoSalary(rec.id, who);
                  toast("Payment reversed");
                  onClose();
                }
              }}
            >
              Reverse payment
            </Btn>
          )}
          <Btn variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn onClick={save}>{rec ? "Update payment" : "Confirm payment"}</Btn>
        </>
      }
    >
      <p className="mb-4 text-sm text-muted">
        Salary for <span className="font-semibold text-ink">{monthLabel(ym)}</span>
        {p.unpaid > 0 && <> · <span className="text-[#9a5a3a]">{p.unpaid} unpaid leave day(s) found</span> — deduction pre-filled</>}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Basic salary (₹)">
          <input className="field" inputMode="numeric" value={f.base} onChange={(e) => set("base", e.target.value)} />
        </Field>
        <Field label="Unpaid-leave deduction (₹)">
          <input className="field" inputMode="numeric" value={f.ded} onChange={(e) => set("ded", e.target.value)} />
        </Field>
        <Field label="Bonus / allowance (₹)">
          <input className="field" inputMode="numeric" value={f.bonus} onChange={(e) => set("bonus", e.target.value)} />
        </Field>
        <Field label="Advance / other deduction (₹)">
          <input className="field" inputMode="numeric" value={f.other} onChange={(e) => set("other", e.target.value)} />
        </Field>
        <Field label="Paid on">
          <DateInput className="field" value={f.paidOn} max={todayStr()} onChange={(e) => set("paidOn", e.target.value)} />
        </Field>
        <Field label="Reference / receipt no.">
          <input className="field" value={f.ref} onChange={(e) => set("ref", e.target.value)} />
        </Field>
        <Field label="Paid by" group className="sm:col-span-2">
          <Toggle options={PAY_MODES_OFFICE} value={f.mode} onChange={(v) => set("mode", v)} />
        </Field>
        <Field label="Notes" className="sm:col-span-2">
          <input className="field" value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. Includes Eid bonus" />
        </Field>
      </div>
      <div className="mt-5 flex items-center justify-between border border-sage bg-sage/10 px-5 py-4">
        <span className="text-[11px] uppercase tracking-[0.18em] text-sage-deep">Net salary to pay</span>
        <span className="font-display text-4xl text-sage-deep">{money(net)}</span>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */
export default function Payroll({ who, go }: PageProps) {
  const s = useDb();
  const [ym, setYm] = useState(todayStr().slice(0, 7));
  const [pay, setPay] = useState<Teacher | null>(null);
  const [slip, setSlip] = useState<{ t: Teacher; r: SalaryRec } | null>(null);
  const [hist, setHist] = useState<Teacher | null>(null);

  const rows = s.teachers
    .filter((t) => t.status === "Active" || salaryRec(s, t.id, ym))
    .map((t) => ({ t, r: salaryRec(s, t.id, ym), p: payable(s, t, ym) }));
  const total = rows.reduce((a, x) => a + (x.r ? x.r.net : x.p.net), 0);
  const paid = rows.filter((x) => x.r).reduce((a, x) => a + (x.r?.net ?? 0), 0);
  const noSalary = rows.filter((x) => !x.r && !(x.t.salary > 0)).length;
  const year = ym.slice(0, 4);
  const ytd = s.salaries.filter((r) => r.paidOn.startsWith(year)).reduce((a, r) => a + r.net, 0);
  const payRow = pay ? rows.find((x) => x.t.id === pay.id) : undefined;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={`Payable · ${monthLabel(ym)}`} value={money(total)} sub={`${rows.length} teacher${rows.length === 1 ? "" : "s"}`} tone="gold" />
        <Stat label="Paid" value={money(paid)} sub={`${rows.filter((x) => x.r).length} paid`} />
        <Stat label="Pending" value={money(Math.max(0, total - paid))} sub={`${rows.filter((x) => !x.r && x.t.salary > 0).length} to pay`} tone={total - paid > 0 ? "clay" : "sage"} />
        <Stat label={`Paid in ${year}`} value={money(ytd)} sub="all teachers" />
      </div>

      <Panel
        title="Teacher salary"
        sub="Monthly salary is taken from each teacher's profile. Unpaid-leave days are deducted automatically."
        action={<input type="month" className="field !w-auto" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} />}
        flush
      >
        {noSalary > 0 && (
          <p className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#f8ece3] px-5 py-2.5 text-sm text-[#9a5a3a]">
            {noSalary} teacher{noSalary > 1 ? "s have" : " has"} no monthly salary set.
            <Btn size="sm" variant="line" onClick={() => go("teachers")}>
              Set salary in Teachers
            </Btn>
          </p>
        )}
        {rows.length === 0 ? (
          <Empty text="No teachers yet. Add teachers (with their monthly salary) in the Teachers page." action={<Btn onClick={() => go("teachers")}>Go to Teachers</Btn>} />
        ) : (
          <TableWrap min={900}>
            <thead>
              <tr>
                <th className={th}>Teacher</th>
                <th className={th}>Basic</th>
                <th className={th}>Unpaid leave</th>
                <th className={th}>Deduction</th>
                <th className={th}>Net</th>
                <th className={th}>Status</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ t, r, p }) => (
                <tr key={t.id} className="transition hover:bg-cream/50">
                  <td className={td}>
                    <button onClick={() => setHist(t)} className="text-left">
                      <span className="block font-medium hover:text-sage-deep">{t.name}</span>
                      <span className="block text-xs text-muted">{t.subject || "—"}</span>
                    </button>
                  </td>
                  <td className={td}>{r ? money(r.base) : t.salary ? money(t.salary) : <Badge tone="clay">Not set</Badge>}</td>
                  <td className={td}>{(r ? r.unpaidDays : p.unpaid) ? `${r ? r.unpaidDays : p.unpaid} day(s)` : "—"}</td>
                  <td className={td}>{(r ? r.leaveDeduction + r.otherDeduction : p.ded) ? money(r ? r.leaveDeduction + r.otherDeduction : p.ded) : "—"}</td>
                  <td className={`${td} font-display text-xl text-sage-deep`}>{money(r ? r.net : p.net)}</td>
                  <td className={td}>
                    {r ? (
                      <>
                        <Badge tone="sage">Paid</Badge>
                        <p className="mt-1 text-xs text-muted">
                          {fmtD(r.paidOn)} · {r.mode}
                        </p>
                      </>
                    ) : (
                      <Badge tone={t.salary > 0 ? "gold" : "muted"}>{t.salary > 0 ? "Pending" : "No salary"}</Badge>
                    )}
                  </td>
                  <td className={`${td} text-right`}>
                    <div className="flex flex-wrap justify-end gap-2">
                      {r ? (
                        <>
                          <Btn size="sm" variant="line" onClick={() => setSlip({ t, r })}>
                            Slip
                          </Btn>
                          <Btn size="sm" variant="line" onClick={() => setPay(t)}>
                            Edit
                          </Btn>
                        </>
                      ) : (
                        <Btn size="sm" disabled={!(t.salary > 0)} onClick={() => setPay(t)}>
                          Pay salary
                        </Btn>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      {pay && <PayForm key={pay.id + ym} t={pay} ym={ym} rec={payRow?.r} who={who} onClose={() => setPay(null)} />}
      {slip && <PayslipModal t={slip.t} r={slip.r} onClose={() => setSlip(null)} />}
      {hist && (
        <Modal title={`Salary history — ${hist.name}`} wide onClose={() => setHist(null)} footer={<Btn onClick={() => setHist(null)}>Close</Btn>}>
          {(() => {
            const list = s.salaries.filter((r) => r.teacherId === hist.id).sort((a, b) => b.month.localeCompare(a.month));
            if (!list.length) return <Empty text="No salary has been paid to this teacher yet." />;
            return (
              <>
                <p className="mb-3 text-sm text-muted">
                  Total paid: <span className="font-display text-2xl text-sage-deep">{money(list.reduce((a, r) => a + r.net, 0))}</span> · current monthly salary {money(hist.salary || 0)}
                </p>
                <TableWrap min={640}>
                  <thead>
                    <tr>
                      <th className={th}>Month</th>
                      <th className={th}>Basic</th>
                      <th className={th}>Deductions</th>
                      <th className={th}>Bonus</th>
                      <th className={th}>Net</th>
                      <th className={th}>Paid</th>
                      <th className={th} />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((r) => (
                      <tr key={r.id}>
                        <td className={`${td} font-medium`}>{monthLabel(r.month)}</td>
                        <td className={td}>{money(r.base)}</td>
                        <td className={td}>{r.leaveDeduction + r.otherDeduction ? money(r.leaveDeduction + r.otherDeduction) : "—"}</td>
                        <td className={td}>{r.bonus ? money(r.bonus) : "—"}</td>
                        <td className={`${td} font-medium`}>{money(r.net)}</td>
                        <td className={`${td} text-xs text-muted`}>
                          {fmtD(r.paidOn)}
                          <br />
                          {r.mode}
                        </td>
                        <td className={`${td} text-right`}>
                          <Btn size="sm" variant="line" onClick={() => setSlip({ t: hist, r })}>
                            Slip
                          </Btn>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableWrap>
              </>
            );
          })()}
        </Modal>
      )}
    </div>
  );
}
