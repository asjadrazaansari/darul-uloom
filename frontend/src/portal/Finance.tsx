import { useEffect, useState } from "react";
import { Field, Toggle } from "../forms/ui";
import {
  BILL_KINDS,
  EXPENSE_CATS,
  MAINT_AREAS,
  PAY_MODES_OFFICE,
  daysBetween,
  fmtD,
  money,
  monthLabel,
  monthTotals,
  todayStr,
  uid,
  update,
  useDb,
  type Bill,
  type Expense,
  type Maint,
  type PageProps,
} from "./db";
import { loadSupportStaff, supportPaidIn, useSupportStaff } from "./supportStore";
import { Badge, Btn, Empty, Modal, Panel, Seg, Stat, TableWrap, td, th, toast, type Tone } from "./ui";
import { DateInput } from "../DateInput";

const num = (v: string) => Number(v.replace(/\D/g, "")) || 0;

function BillForm({ init, who, onClose }: { init: Bill | null; who: string; onClose: () => void }) {
  const [f, setF] = useState({ kind: init?.kind ?? BILL_KINDS[0], period: init?.period ?? monthLabel(todayStr().slice(0, 7)), amount: String(init?.amount ?? ""), dueDate: init?.dueDate ?? todayStr(), notes: init?.notes ?? "" });
  const save = () => {
    if (!num(f.amount)) return toast("Enter the bill amount", "warn");
    update((c) => {
      if (init) { const b = c.bills.find((x) => x.id === init.id); if (b) Object.assign(b, { ...f, amount: num(f.amount) }); }
      else c.bills.push({ id: uid("bl"), ...f, amount: num(f.amount), status: "Pending", paidOn: "", mode: "", ref: "" });
    }, who, `${init ? "Updated" : "Added"} ${f.kind} bill (${f.period})`);
    toast("Bill saved");
    onClose();
  };
  return (
    <Modal title={init ? "Edit bill" : "Add bill"} onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save bill</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bill type" className="sm:col-span-2"><select className="field" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>{BILL_KINDS.map((k) => <option key={k}>{k}</option>)}</select></Field>
        <Field label="Billing period"><input className="field" value={f.period} onChange={(e) => setF({ ...f, period: e.target.value })} placeholder="e.g. May 2026" /></Field>
        <Field label="Amount (₹)" required><input className="field" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Due date"><DateInput className="field" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
        <Field label="Consumer no. / notes"><input className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function PayForm({ bill, who, onClose }: { bill: Bill; who: string; onClose: () => void }) {
  const [f, setF] = useState({ paidOn: todayStr(), mode: PAY_MODES_OFFICE[0], ref: "" });
  return (
    <Modal title={`Mark paid — ${bill.kind}`} onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={() => {
      update((c) => { const b = c.bills.find((x) => x.id === bill.id); if (b) Object.assign(b, { status: "Paid", ...f }); }, who, `Paid ${bill.kind} (${bill.period}) — ${money(bill.amount)}`);
      toast("Bill marked as paid");
      onClose();
    }}>Confirm payment</Btn></>}>
      <p className="mb-4 text-sm text-muted">{bill.kind} · {bill.period} · <span className="font-semibold text-ink">{money(bill.amount)}</span></p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Paid on"><DateInput className="field" value={f.paidOn} max={todayStr()} onChange={(e) => setF({ ...f, paidOn: e.target.value })} /></Field>
        <Field label="Payment reference / receipt no."><input className="field" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} /></Field>
        <Field label="Paid by" group className="sm:col-span-2"><Toggle options={PAY_MODES_OFFICE} value={f.mode} onChange={(v) => setF({ ...f, mode: v })} /></Field>
      </div>
    </Modal>
  );
}

function MaintForm({ init, who, onClose }: { init: Maint | null; who: string; onClose: () => void }) {
  const [f, setF] = useState({
    title: init?.title ?? "", area: init?.area ?? MAINT_AREAS[0], priority: init?.priority ?? "Medium", status: init?.status ?? "Open",
    reportedOn: init?.reportedOn ?? todayStr(), doneOn: init?.doneOn ?? "", cost: String(init?.cost ?? ""), vendor: init?.vendor ?? "", notes: init?.notes ?? "",
  });
  const save = () => {
    if (!f.title.trim()) return toast("Describe the work", "warn");
    const done = f.status === "Done";
    const rec: Maint = { id: init?.id ?? uid("mt"), ...f, title: f.title.trim(), priority: f.priority as Maint["priority"], status: f.status as Maint["status"], cost: num(f.cost), doneOn: done ? f.doneOn || todayStr() : "" };
    update((c) => { const i = c.maint.findIndex((x) => x.id === rec.id); if (i >= 0) c.maint[i] = rec; else c.maint.push(rec); }, who, `${init ? "Updated" : "Logged"} maintenance: ${rec.title}`);
    toast("Maintenance saved");
    onClose();
  };
  return (
    <Modal title={init ? "Edit maintenance" : "Log maintenance / repair"} wide onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="What needs to be done" required className="sm:col-span-2"><input className="field" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Fix leaking tap in wudu area" /></Field>
        <Field label="Area"><select className="field" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>{MAINT_AREAS.map((a) => <option key={a}>{a}</option>)}</select></Field>
        <Field label="Reported on"><DateInput className="field" value={f.reportedOn} onChange={(e) => setF({ ...f, reportedOn: e.target.value })} /></Field>
        <Field label="Priority" group><Toggle options={["Low", "Medium", "High"]} value={f.priority} onChange={(v) => setF({ ...f, priority: v as Maint["priority"] })} /></Field>
        <Field label="Status" group><Toggle options={["Open", "In Progress", "Done"]} value={f.status} onChange={(v) => setF({ ...f, status: v as Maint["status"] })} /></Field>
        <Field label="Cost (₹)"><input className="field" inputMode="numeric" value={f.cost} onChange={(e) => setF({ ...f, cost: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Vendor / mistri"><input className="field" value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} /></Field>
        {f.status === "Done" && <Field label="Completed on"><DateInput className="field" value={f.doneOn || todayStr()} onChange={(e) => setF({ ...f, doneOn: e.target.value })} /></Field>}
        <Field label="Notes" className="sm:col-span-2"><input className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function ExpenseForm({ who, onClose }: { who: string; onClose: () => void }) {
  const [f, setF] = useState({ date: todayStr(), category: EXPENSE_CATS[0], amount: "", description: "", paidTo: "" });
  return (
    <Modal title="Add expense" onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={() => {
      if (!num(f.amount)) return toast("Enter the amount", "warn");
      update((c) => { c.expenses.push({ id: uid("ex"), ...f, amount: num(f.amount) }); }, who, `Expense added: ${f.category} ${money(num(f.amount))}`);
      toast("Expense saved");
      onClose();
    }}>Save expense</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date"><DateInput className="field" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Category"><select className="field" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Amount (₹)" required><input className="field" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Paid to"><input className="field" value={f.paidTo} onChange={(e) => setF({ ...f, paidTo: e.target.value })} /></Field>
        <Field label="Description" className="sm:col-span-2"><input className="field" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export default function Finance({ who }: PageProps) {
  const s = useDb();
  const [tab, setTab] = useState("overview");
  const [ym, setYm] = useState(todayStr().slice(0, 7));
  const [bill, setBill] = useState<Bill | null | "new">(null);
  const [pay, setPay] = useState<Bill | null>(null);
  const [mt, setMt] = useState<Maint | null | "new">(null);
  const [ex, setEx] = useState(false);
  const [mFilter, setMFilter] = useState("open");
  const [eq, setEq] = useState("");
  const [ecat, setEcat] = useState("all");
  const { staff: support } = useSupportStaff();
  useEffect(() => {
    void loadSupportStaff(); // non-teaching staff salary is part of the total
  }, []);
  const t = todayStr();
  const tot = monthTotals(s, ym, supportPaidIn(support, ym));
  const max = Math.max(1, tot.bills, tot.maint, tot.expenses, tot.mess, tot.salary, tot.staffSalary);
  const pending = s.bills.filter((b) => b.status === "Pending");
  const maints = s.maint.filter((m) => (mFilter === "open" ? m.status !== "Done" : true)).sort((a, b) => b.reportedOn.localeCompare(a.reportedOn));
  const bills = [...s.bills].sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const eql = eq.trim().toLowerCase();
  const exps = s.expenses
    .filter(
      (e) =>
        e.date.startsWith(ym) &&
        (ecat === "all" || e.category === ecat) &&
        (!eql || `${e.description} ${e.paidTo} ${e.category}`.toLowerCase().includes(eql))
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const expShown = exps.reduce((a, e) => a + e.amount, 0);

  const billTone = (b: Bill): { tone: Tone; label: string } => {
    if (b.status === "Paid") return { tone: "sage", label: "Paid" };
    const d = daysBetween(t, b.dueDate);
    return d < 0 ? { tone: "clay", label: `Overdue ${-d}d` } : d <= 5 ? { tone: "gold", label: `Due in ${d}d` } : { tone: "muted", label: "Pending" };
  };

  return (
    <Panel title="Bills, maintenance & expenses" sub="Light bill, water, repairs and every other running cost." flush>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
        <Seg value={tab} onChange={setTab} items={[{ id: "overview", label: "Overview" }, { id: "bills", label: "Bills", count: pending.length }, { id: "maint", label: "Maintenance", count: s.maint.filter((m) => m.status !== "Done").length }, { id: "expenses", label: "Other expenses" }]} />
        {(tab === "overview" || tab === "expenses") && <input type="month" className="field ml-auto !w-auto" value={ym} onChange={(e) => e.target.value && setYm(e.target.value)} />}
      </div>

      {tab === "overview" && (
        <div className="space-y-6 p-5">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            <Stat label={`Total · ${monthLabel(ym)}`} value={money(tot.total)} tone="gold" />
            <Stat label="Teacher salaries" value={money(tot.salary)} sub="paid this month" />
            <Stat label="Non-teaching staff salaries" value={money(tot.staffSalary)} sub="cook, peon, watchman …" />
            <Stat label="Bills paid" value={money(tot.bills)} sub={`${pending.length} pending · ${money(pending.reduce((a, b) => a + b.amount, 0))}`} />
            <Stat label="Maintenance" value={money(tot.maint)} sub={`${s.maint.filter((m) => m.status !== "Done").length} open`} />
            <Stat label="Mess (kitchen)" value={money(tot.mess)} sub="from daily mess record" />
          </div>
          <div className="border border-line">
            <p className="border-b border-line bg-cream/60 px-5 py-3 font-display text-xl text-ink">Where the money went — {monthLabel(ym)}</p>
            <div className="space-y-4 p-5">
              {[["Teacher salaries", tot.salary], ["Non-teaching staff salaries", tot.staffSalary], ["Bills paid", tot.bills], ["Maintenance", tot.maint], ["Mess / kitchen", tot.mess], ["Other expenses", tot.expenses]].map(([k, v]) => (
                <div key={String(k)}>
                  <div className="flex justify-between text-sm"><span className="text-ink">{k}</span><span className="font-medium text-ink">{money(Number(v))}</span></div>
                  <div className="mt-1 h-2 bg-linen"><div className="h-full bg-sage transition-all duration-700" style={{ width: `${(Number(v) / max) * 100}%` }} /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "bills" && (
        <div>
          <div className="flex justify-end border-b border-line bg-cream/50 px-5 py-3"><Btn onClick={() => setBill("new")}>+ Add bill</Btn></div>
          {bills.length === 0 ? <Empty text="No bills recorded. Add the light bill and other regular bills with due dates to get reminders." /> : (
            <TableWrap min={820}>
              <thead><tr><th className={th}>Bill</th><th className={th}>Period</th><th className={th}>Amount</th><th className={th}>Due</th><th className={th}>Status</th><th className={th}>Paid</th><th className={th} /></tr></thead>
              <tbody>
                {bills.map((b) => { const st = billTone(b); return (
                  <tr key={b.id} className="transition hover:bg-cream/50">
                    <td className={td}><p className="font-medium">{b.kind}</p>{b.notes && <p className="text-xs text-muted">{b.notes}</p>}</td>
                    <td className={td}>{b.period}</td><td className={`${td} font-medium`}>{money(b.amount)}</td><td className={td}>{fmtD(b.dueDate)}</td>
                    <td className={td}><Badge tone={st.tone}>{st.label}</Badge></td>
                    <td className={`${td} text-xs text-muted`}>{b.status === "Paid" ? <>{fmtD(b.paidOn)}<br />{b.mode}{b.ref ? ` · ${b.ref}` : ""}</> : "—"}</td>
                    <td className={`${td} text-right`}><div className="flex justify-end gap-2">
                      {b.status === "Pending" && <Btn size="sm" onClick={() => setPay(b)}>Mark paid</Btn>}
                      <Btn size="sm" variant="line" onClick={() => setBill(b)}>Edit</Btn>
                      <Btn size="sm" variant="ghost" onClick={() => window.confirm("Delete this bill?") && update((c) => { c.bills = c.bills.filter((x) => x.id !== b.id); }, who, `Deleted ${b.kind} bill`)}>Delete</Btn>
                    </div></td>
                  </tr>); })}
              </tbody>
            </TableWrap>
          )}
        </div>
      )}

      {tab === "maint" && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-3">
            <Seg value={mFilter} onChange={setMFilter} items={[{ id: "open", label: "Open & in progress" }, { id: "all", label: "All" }]} />
            <Btn onClick={() => setMt("new")}>+ Log maintenance</Btn>
          </div>
          {maints.length === 0 ? <Empty text="No maintenance items. Log repairs and upkeep work to track cost and progress." /> : (
            <TableWrap min={820}>
              <thead><tr><th className={th}>Work</th><th className={th}>Area</th><th className={th}>Priority</th><th className={th}>Status</th><th className={th}>Reported</th><th className={th}>Cost</th><th className={th} /></tr></thead>
              <tbody>
                {maints.map((m) => (
                  <tr key={m.id} className="transition hover:bg-cream/50">
                    <td className={td}><p className="font-medium">{m.title}</p><p className="text-xs text-muted">{m.vendor || "No vendor yet"}{m.notes ? ` · ${m.notes}` : ""}</p></td>
                    <td className={td}>{m.area}</td>
                    <td className={td}><Badge tone={m.priority === "High" ? "clay" : m.priority === "Medium" ? "gold" : "muted"}>{m.priority}</Badge></td>
                    <td className={td}><Badge tone={m.status === "Done" ? "sage" : m.status === "In Progress" ? "gold" : "muted"}>{m.status}</Badge></td>
                    <td className={td}>{fmtD(m.reportedOn)}</td><td className={td}>{m.cost ? money(m.cost) : "—"}</td>
                    <td className={`${td} text-right`}><div className="flex justify-end gap-2">
                      {m.status !== "Done" && <Btn size="sm" onClick={() => setMt({ ...m, status: "Done", doneOn: todayStr() })}>Complete</Btn>}
                      <Btn size="sm" variant="line" onClick={() => setMt(m)}>Edit</Btn>
                      <Btn size="sm" variant="ghost" onClick={() => window.confirm("Delete this item?") && update((c) => { c.maint = c.maint.filter((x) => x.id !== m.id); }, who, `Deleted maintenance: ${m.title}`)}>Delete</Btn>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
      )}

      {tab === "expenses" && (
        <div>
          <div className="flex items-center justify-between border-b border-line bg-cream/50 px-5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <input className="field !w-full sm:!w-56" value={eq} onChange={(e) => setEq(e.target.value)} placeholder="Find description, paid to…" />
              <select className="field !w-auto" value={ecat} onChange={(e) => setEcat(e.target.value)}>
                <option value="all">All categories</option>
                {EXPENSE_CATS.map((c) => <option key={c}>{c}</option>)}
              </select>
              <p className="text-sm text-muted">{monthLabel(ym)}: <span className="font-display text-xl text-[#9a5a3a]">{money(expShown)}</span></p>
            </div>
            <Btn onClick={() => setEx(true)}>+ Add expense</Btn>
          </div>
          {exps.length === 0 ? <Empty text="No other expenses recorded for this month." /> : (
            <TableWrap min={640}>
              <thead><tr><th className={th}>Date</th><th className={th}>Category</th><th className={th}>Description</th><th className={th}>Paid to</th><th className={th}>Amount</th><th className={th} /></tr></thead>
              <tbody>
                {exps.map((e: Expense) => (
                  <tr key={e.id}>
                    <td className={td}>{fmtD(e.date)}</td><td className={td}><Badge tone="gold">{e.category}</Badge></td>
                    <td className={td}>{e.description || "—"}</td><td className={td}>{e.paidTo || "—"}</td><td className={`${td} font-medium`}>{money(e.amount)}</td>
                    <td className={`${td} text-right`}><Btn size="sm" variant="ghost" onClick={() => window.confirm("Delete this expense?") && update((c) => { c.expenses = c.expenses.filter((x) => x.id !== e.id); }, who, "Deleted an expense")}>Delete</Btn></td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </div>
      )}

      {bill && <BillForm key={bill === "new" ? "n" : bill.id} init={bill === "new" ? null : bill} who={who} onClose={() => setBill(null)} />}
      {pay && <PayForm bill={pay} who={who} onClose={() => setPay(null)} />}
      {mt && <MaintForm key={mt === "new" ? "n" : mt.id + mt.status} init={mt === "new" ? null : mt} who={who} onClose={() => setMt(null)} />}
      {ex && <ExpenseForm who={who} onClose={() => setEx(false)} />}
    </Panel>
  );
}
