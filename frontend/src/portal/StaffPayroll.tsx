import { useEffect, useMemo, useState } from "react";
import { digits } from "../admission/data";
import { Field, Toggle } from "../forms/ui";
import { DateInput } from "../DateInput";
import { fmtD, money, monthLabel, todayStr, type PageProps, type SalaryRec } from "./db";
import { PayslipModal } from "./Payroll";
import {
  SUPPORT_PAY_MODES,
  addSupportPayment,
  calcSupportSalary,
  loadSupportStaff,
  removeSupportPayment,
  useSupportStaff,
  type SPay,
  type SStaff,
} from "./supportStore";
import { Badge, Btn, Empty, Modal, Panel, Stat, TableWrap, td, th, toast } from "./ui";

/** A non-teaching staff payment shaped like a teacher's salary record, so the same salary slip can print it. */
const toSalaryRec = (st: SStaff, p: SPay): SalaryRec => ({
  id: p.id,
  teacherId: st.id,
  month: p.forMonth,
  base: p.base > 0 ? p.base : p.amount,
  unpaidDays: p.absentDays,
  leaveDeduction: p.absentDeduction,
  bonus: p.bonus,
  otherDeduction: p.otherDeduction,
  net: p.amount,
  paidOn: p.paidOn,
  mode: p.mode || "—",
  ref: "",
  notes: p.note,
  by: "",
});

const slipPerson = (st: SStaff) => ({ name: st.name, subject: st.role, mobile: st.mobile, joinedAt: st.joinedAt, kind: "Staff" as const });

/* ------------------------------------------------------------------ */
/*  Pay dialog                                                         */
/* ------------------------------------------------------------------ */
function PayForm({ st, ym, onClose }: { st: SStaff; ym: string; onClose: () => void }) {
  const [f, setF] = useState({
    base: String(st.salary || ""),
    absent: "",
    other: "",
    bonus: "",
    paidOn: todayStr(),
    mode: SUPPORT_PAY_MODES[0],
    note: "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  const n = (v: string) => Number(digits(v)) || 0;
  const calc = calcSupportSalary(n(f.base), ym, n(f.absent), n(f.other), n(f.bonus));

  const save = async () => {
    if (!n(f.base)) return setErr("Enter the monthly salary");
    if (calc.net < 0) return setErr("Deductions are more than the salary");
    setBusy(true);
    const e = await addSupportPayment(st, {
      forMonth: ym,
      paidOn: f.paidOn,
      note: f.note.trim(),
      mode: f.mode,
      base: n(f.base),
      absentDays: n(f.absent),
      otherDeduction: n(f.other),
      bonus: n(f.bonus),
    });
    setBusy(false);
    if (e) return setErr(e);
    toast(`Salary of ${money(calc.net)} recorded for ${st.name} — added to the expenses`);
    onClose();
  };

  return (
    <Modal
      title={`Pay salary — ${st.name}`}
      wide
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn onClick={save} disabled={busy}>
            Confirm payment
          </Btn>
        </>
      }
    >
      <p className="mb-4 text-sm text-muted">
        Salary for <span className="font-semibold text-ink">{monthLabel(ym)}</span> · {st.role}
      </p>
      {err && <p className="mb-3 text-sm text-[#9a5a3a]">{err}</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Monthly salary (₹)">
          <input className="field" inputMode="numeric" value={f.base} onChange={(e) => set("base", digits(e.target.value))} />
        </Field>
        <Field label={`Absent days (of ${calc.days})`}>
          <input className="field" inputMode="numeric" maxLength={2} value={f.absent} placeholder="0" onChange={(e) => set("absent", digits(e.target.value))} />
        </Field>
        <Field label="Bonus / extra (₹)">
          <input className="field" inputMode="numeric" value={f.bonus} placeholder="0" onChange={(e) => set("bonus", digits(e.target.value))} />
        </Field>
        <Field label="Advance / other deduction (₹)">
          <input className="field" inputMode="numeric" value={f.other} placeholder="0" onChange={(e) => set("other", digits(e.target.value))} />
        </Field>
        <Field label="Paid on">
          <DateInput className="field" value={f.paidOn} max={todayStr()} onChange={(e) => set("paidOn", e.target.value)} />
        </Field>
        <Field label="Note">
          <input className="field" maxLength={200} value={f.note} onChange={(e) => set("note", e.target.value)} placeholder="optional" />
        </Field>
        <Field label="Paid by" group className="sm:col-span-2">
          <Toggle options={SUPPORT_PAY_MODES} value={f.mode} onChange={(v) => set("mode", v)} />
        </Field>
      </div>
      <p className="mt-3 text-xs text-muted">
        {money(n(f.base))}
        {calc.absentDeduction > 0 && <> − {money(calc.absentDeduction)} (absent)</>}
        {n(f.other) > 0 && <> − {money(n(f.other))}</>}
        {n(f.bonus) > 0 && <> + {money(n(f.bonus))}</>}
      </p>
      <div className="mt-3 flex items-center justify-between border border-sage bg-sage/10 px-5 py-4">
        <span className="text-[11px] uppercase tracking-[0.18em] text-sage-deep">Net salary to pay</span>
        <span className={`font-display text-4xl ${calc.net < 0 ? "text-[#9a5a3a]" : "text-sage-deep"}`}>{money(calc.net)}</span>
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/*  Section                                                            */
/* ------------------------------------------------------------------ */
export default function StaffPayroll({ go }: PageProps) {
  const { staff, loaded, error } = useSupportStaff();
  const [ym, setYm] = useState(todayStr().slice(0, 7));
  const [pay, setPay] = useState<SStaff | null>(null);
  const [slip, setSlip] = useState<{ st: SStaff; p: SPay } | null>(null);
  const [histId, setHistId] = useState<string | null>(null);

  useEffect(() => {
    void loadSupportStaff();
  }, []);

  const rows = useMemo(
    () =>
      staff
        .filter((x) => !x.temporary)
        .map((x) => ({ st: x, pays: x.payments.filter((p) => p.forMonth === ym) }))
        .filter((x) => x.st.active || x.pays.length > 0),
    [staff, ym]
  );
  const paidAmt = (pays: SPay[]) => pays.reduce((a, p) => a + p.amount, 0);
  const total = rows.reduce((a, x) => a + (x.pays.length ? paidAmt(x.pays) : x.st.salary), 0);
  const paid = rows.reduce((a, x) => a + paidAmt(x.pays), 0);
  const pending = rows.filter((x) => !x.pays.length && x.st.salary > 0);
  const noSalary = rows.filter((x) => !x.pays.length && !(x.st.salary > 0)).length;
  const year = ym.slice(0, 4);
  const ytd = staff.reduce((a, x) => a + x.payments.filter((p) => (p.paidOn || `${p.forMonth}-01`).startsWith(year)).reduce((b, p) => b + p.amount, 0), 0);
  const hist = histId ? staff.find((x) => x.id === histId) : undefined;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={`Payable · ${monthLabel(ym)}`} value={money(total)} sub={`${rows.length} staff member${rows.length === 1 ? "" : "s"}`} tone="gold" />
        <Stat label="Paid" value={money(paid)} sub={`${rows.filter((x) => x.pays.length).length} paid`} />
        <Stat label="Pending" value={money(pending.reduce((a, x) => a + x.st.salary, 0))} sub={`${pending.length} to pay`} tone={pending.length ? "clay" : "sage"} />
        <Stat label={`Paid in ${year}`} value={money(ytd)} sub="all non-teaching staff" />
      </div>

      <Panel
        title="Non-teaching staff salary"
        sub="Cook, peon, watchman and other staff. Monthly salary is taken from their record; absent days are deducted. Every payment is added to the expenses."
        action={<input type="month" className="field !w-auto" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} />}
        flush
      >
        {error && <p className="border-b border-line px-5 py-2.5 text-sm text-[#9a5a3a]">{error}</p>}
        {noSalary > 0 && (
          <p className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-[#f8ece3] px-5 py-2.5 text-sm text-[#9a5a3a]">
            {noSalary} staff member{noSalary > 1 ? "s have" : " has"} no monthly salary set.
            <Btn size="sm" variant="line" onClick={() => go("supportStaff")}>
              Set salary in Non-teaching Staff
            </Btn>
          </p>
        )}
        {!loaded ? (
          <Empty text="Loading…" />
        ) : rows.length === 0 ? (
          <Empty text="No non-teaching staff yet. Add them (with their monthly salary) in the Non-teaching Staff page." action={<Btn onClick={() => go("supportStaff")}>Go to Non-teaching Staff</Btn>} />
        ) : (
          <TableWrap min={900}>
            <thead>
              <tr>
                <th className={th}>Staff</th>
                <th className={th}>Basic</th>
                <th className={th}>Absent</th>
                <th className={th}>Deduction</th>
                <th className={th}>Net</th>
                <th className={th}>Status</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ st, pays }) => {
                const last = pays[0];
                const ded = pays.reduce((a, p) => a + p.absentDeduction + p.otherDeduction, 0);
                const absent = pays.reduce((a, p) => a + p.absentDays, 0);
                return (
                  <tr key={st.id} className="transition hover:bg-cream/50">
                    <td className={td}>
                      <button onClick={() => setHistId(st.id)} className="text-left">
                        <span className="block font-medium hover:text-sage-deep">{st.name}</span>
                        <span className="block text-xs text-muted">{st.role || "—"}</span>
                      </button>
                    </td>
                    <td className={td}>{last ? money(last.base > 0 ? last.base : last.amount) : st.salary ? money(st.salary) : <Badge tone="clay">Not set</Badge>}</td>
                    <td className={td}>{absent ? `${absent} day(s)` : "—"}</td>
                    <td className={td}>{ded ? money(ded) : "—"}</td>
                    <td className={`${td} font-display text-xl text-sage-deep`}>{money(last ? paidAmt(pays) : st.salary)}</td>
                    <td className={td}>
                      {last ? (
                        <>
                          <Badge tone="sage">Paid</Badge>
                          <p className="mt-1 text-xs text-muted">
                            {last.paidOn ? fmtD(last.paidOn) : "—"}
                            {last.mode ? ` · ${last.mode}` : ""}
                          </p>
                        </>
                      ) : (
                        <Badge tone={st.salary > 0 ? "gold" : "muted"}>{st.salary > 0 ? "Pending" : "No salary"}</Badge>
                      )}
                    </td>
                    <td className={`${td} text-right`}>
                      <div className="flex flex-wrap justify-end gap-2">
                        {last ? (
                          <>
                            <Btn size="sm" variant="line" onClick={() => setSlip({ st, p: last })}>
                              Slip
                            </Btn>
                            <Btn size="sm" variant="line" onClick={() => setHistId(st.id)}>
                              History
                            </Btn>
                          </>
                        ) : (
                          <Btn size="sm" disabled={!(st.salary > 0)} onClick={() => setPay(st)}>
                            Pay salary
                          </Btn>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      {pay && <PayForm key={pay.id + ym} st={pay} ym={ym} onClose={() => setPay(null)} />}
      {slip && <PayslipModal t={slipPerson(slip.st)} r={toSalaryRec(slip.st, slip.p)} onClose={() => setSlip(null)} />}
      {hist && (
        <Modal title={`Salary history — ${hist.name}`} wide onClose={() => setHistId(null)} footer={<Btn onClick={() => setHistId(null)}>Close</Btn>}>
          {hist.payments.length === 0 ? (
            <Empty text="No salary has been paid to this staff member yet." />
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">
                Total paid: <span className="font-display text-2xl text-sage-deep">{money(hist.payments.reduce((a, p) => a + p.amount, 0))}</span> · current monthly salary {money(hist.salary || 0)}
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
                  {[...hist.payments]
                    .sort((a, b) => b.forMonth.localeCompare(a.forMonth))
                    .map((p) => (
                      <tr key={p.id}>
                        <td className={`${td} font-medium`}>{monthLabel(p.forMonth)}</td>
                        <td className={td}>{p.base > 0 ? money(p.base) : "—"}</td>
                        <td className={td}>{p.absentDeduction + p.otherDeduction ? money(p.absentDeduction + p.otherDeduction) : "—"}</td>
                        <td className={td}>{p.bonus ? money(p.bonus) : "—"}</td>
                        <td className={`${td} font-medium`}>{money(p.amount)}</td>
                        <td className={`${td} text-xs text-muted`}>
                          {p.paidOn ? fmtD(p.paidOn) : "—"}
                          <br />
                          {p.mode}
                        </td>
                        <td className={`${td} text-right`}>
                          <div className="flex flex-wrap justify-end gap-2">
                            <Btn size="sm" variant="line" onClick={() => setSlip({ st: hist, p })}>
                              Slip
                            </Btn>
                            <Btn
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                if (!window.confirm(`Reverse the ${monthLabel(p.forMonth)} salary payment?`)) return;
                                const e = await removeSupportPayment(hist, p);
                                toast(e || "Payment reversed", e ? "warn" : undefined);
                              }}
                            >
                              Reverse
                            </Btn>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </TableWrap>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
