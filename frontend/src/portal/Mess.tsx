import { useState } from "react";
import { Field, Toggle } from "../forms/ui";
import {
  addDays,
  fmtD,
  hostelStudents,
  money,
  monthLabel,
  todayStr,
  uid,
  update,
  useDb,
  type Meal,
  type MessEntry,
  type PageProps,
} from "./db";
import { Badge, Btn, Empty, Modal, Panel, Stat, TableWrap, td, th, toast } from "./ui";
import { DateInput } from "../DateInput";

const MEALS: Meal[] = ["Breakfast", "Lunch", "Dinner"];

function EntryForm({ init, date, persons, who, onClose }: { init: MessEntry | null; date: string; persons: number; who: string; onClose: () => void }) {
  const [f, setF] = useState({
    date: init?.date ?? date,
    meal: (init?.meal ?? "Lunch") as Meal,
    dish: init?.dish ?? "",
    persons: String(init?.persons ?? persons),
    estCost: String(init?.estCost ?? ""),
    actualCost: String(init?.actualCost ?? ""),
    status: init?.status ?? "Planned",
    notes: init?.notes ?? "",
  });
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const num = (v: string) => Number(v.replace(/\D/g, "")) || 0;

  const save = () => {
    if (!f.dish.trim()) return toast("Write what will be cooked", "warn");
    const entry: MessEntry = {
      id: init?.id ?? uid("ms"), date: f.date, meal: f.meal, dish: f.dish.trim(), persons: num(f.persons), estCost: num(f.estCost),
      actualCost: num(f.actualCost), status: f.status === "Cooked" || num(f.actualCost) > 0 ? "Cooked" : "Planned", notes: f.notes.trim(),
    };
    update((c) => { const i = c.mess.findIndex((x) => x.id === entry.id); if (i >= 0) c.mess[i] = entry; else c.mess.push(entry); }, who, `${init ? "Updated" : "Planned"} ${entry.meal} menu for ${fmtD(entry.date)}: ${entry.dish}`);
    toast("Menu saved");
    onClose();
  };

  return (
    <Modal title={init ? "Edit menu entry" : "Add menu entry"} onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date"><DateInput className="field" value={f.date} onChange={(e) => set("date", e.target.value)} /></Field>
        <Field label="Meal" group><Toggle options={MEALS} value={f.meal} onChange={(v) => set("meal", v)} /></Field>
        <Field label="What will be cooked" required className="sm:col-span-2"><input className="field" value={f.dish} onChange={(e) => set("dish", e.target.value)} placeholder="e.g. Dal Chawal, Aloo Gobi & Salad" /></Field>
        <Field label="Persons eating"><input className="field" inputMode="numeric" value={f.persons} onChange={(e) => set("persons", e.target.value)} /></Field>
        <Field label="Status" group><Toggle options={["Planned", "Cooked"]} value={f.status} onChange={(v) => set("status", v)} /></Field>
        <Field label="Estimated cost (₹)"><input className="field" inputMode="numeric" value={f.estCost} onChange={(e) => set("estCost", e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="Actual cost (₹)"><input className="field" inputMode="numeric" value={f.actualCost} onChange={(e) => set("actualCost", e.target.value.replace(/\D/g, ""))} placeholder="after cooking" /></Field>
        <Field label="Notes / items bought" className="sm:col-span-2"><textarea className="field resize-y" rows={2} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="e.g. 12 kg rice, 4 kg dal, vegetables from market" /></Field>
      </div>
    </Modal>
  );
}

export default function Mess({ who }: PageProps) {
  const s = useDb();
  const [date, setDate] = useState(todayStr());
  const [form, setForm] = useState<MessEntry | null | "new">(null);
  const heads = hostelStudents(s).length;
  const day = s.mess.filter((m) => m.date === date);
  const est = day.reduce((a, m) => a + m.estCost, 0);
  const act = day.reduce((a, m) => a + m.actualCost, 0);
  const shown = act || est;
  const perHead = heads ? shown / heads : 0;
  const over = perHead > s.settings.messBudget && s.settings.messBudget > 0;

  const ym = date.slice(0, 7);
  const monthEntries = s.mess.filter((m) => m.date.startsWith(ym));
  const byDate = Array.from(new Set(monthEntries.map((m) => m.date))).sort().reverse();
  const monthSpent = monthEntries.reduce((a, m) => a + m.actualCost, 0);

  const copyLast = () => {
    const prev = Array.from(new Set(s.mess.filter((m) => m.date < date).map((m) => m.date))).sort().pop();
    if (!prev) return toast("No earlier menu found to copy", "warn");
    if (day.length && !window.confirm("This date already has entries. Add the copied menu as well?")) return;
    update((c) => { c.mess.filter((m) => m.date === prev).forEach((m) => c.mess.push({ ...m, id: uid("ms"), date, persons: heads || m.persons, actualCost: 0, status: "Planned" })); }, who, `Copied menu of ${fmtD(prev)} to ${fmtD(date)}`);
    toast(`Menu copied from ${fmtD(prev)}`);
  };

  const cook = (m: MessEntry) => {
    const v = window.prompt(`Actual cost of ${m.meal} (₹)`, String(m.actualCost || m.estCost));
    if (v === null) return;
    const cost = Number(v.replace(/\D/g, "")) || 0;
    update((c) => { const x = c.mess.find((y) => y.id === m.id); if (x) { x.actualCost = cost; x.status = "Cooked"; } }, who, `${m.meal} cooked on ${fmtD(m.date)} — ${money(cost)}`);
    toast("Marked as cooked");
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Students eating" value={heads} sub="hostel residents" />
        <Stat label={date === todayStr() ? "Today's cost" : `Cost · ${fmtD(date)}`} value={money(shown)} sub={act ? "actual" : "estimated"} tone="gold" />
        <Stat label="Cost per student" value={money(perHead)} sub={s.settings.messBudget ? `budget ${money(s.settings.messBudget)} / day` : "set a budget in Settings"} tone={over ? "clay" : "sage"} />
        <Stat label={`Spent · ${monthLabel(ym)}`} value={money(monthSpent)} sub="actual mess cost" tone="gold" />
      </div>

      <Panel
        title={date === todayStr() ? "Today's menu — kya banega" : `Menu for ${fmtD(date)}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <DateInput className="field !w-auto" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
            <Btn variant="line" onClick={() => setDate(todayStr())}>Today</Btn>
            <Btn variant="line" onClick={() => setDate(addDays(date, 1))}>Next day →</Btn>
            <Btn variant="line" onClick={copyLast}>Copy last menu</Btn>
            <Btn onClick={() => setForm("new")}>+ Add</Btn>
          </div>
        }
        flush
      >
        {over && <p className="border-b border-line bg-[#f8ece3] px-5 py-2 text-sm text-[#9a5a3a]">Cost per student ({money(perHead)}) is above the daily budget of {money(s.settings.messBudget)}.</p>}
        <div className="grid divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {MEALS.map((meal) => {
            const items = day.filter((m) => m.meal === meal);
            return (
              <div key={meal} className="p-5">
                <div className="flex items-center justify-between">
                  <p className="font-display text-2xl text-ink">{meal}</p>
                  <p className="font-display text-xl text-sage-deep">{money(items.reduce((a, m) => a + (m.actualCost || m.estCost), 0))}</p>
                </div>
                {items.length === 0 ? (
                  <p className="mt-4 border border-dashed border-line px-3 py-6 text-center text-xs text-muted">Nothing planned</p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {items.map((m) => (
                      <li key={m.id} className="border border-line bg-cream/40 p-3">
                        <p className="text-sm font-medium text-ink">{m.dish}</p>
                        <p className="mt-1 text-xs text-muted">{m.persons} persons · est {money(m.estCost)}{m.actualCost ? ` · actual ${money(m.actualCost)}` : ""}</p>
                        {m.notes && <p className="mt-1 text-xs text-muted">{m.notes}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Badge tone={m.status === "Cooked" ? "sage" : "muted"}>{m.status}</Badge>
                          {m.status !== "Cooked" && <Btn size="sm" onClick={() => cook(m)}>Mark cooked</Btn>}
                          <Btn size="sm" variant="line" onClick={() => setForm(m)}>Edit</Btn>
                          <Btn size="sm" variant="ghost" onClick={() => update((c) => { c.mess = c.mess.filter((x) => x.id !== m.id); }, who, `Removed ${m.meal} menu entry`)}>Delete</Btn>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </Panel>

      <Panel title={`Mess record — ${monthLabel(ym)}`} sub="Day-wise cost" flush>
        {byDate.length === 0 ? <Empty text="No mess entries in this month yet." /> : (
          <TableWrap min={640}>
            <thead><tr><th className={th}>Date</th><th className={th}>Menu</th><th className={th}>Persons</th><th className={th}>Estimated</th><th className={th}>Actual</th><th className={th}>Per student</th></tr></thead>
            <tbody>
              {byDate.map((d) => {
                const e = s.mess.filter((m) => m.date === d);
                const a = e.reduce((x, m) => x + m.actualCost, 0);
                const p = Math.max(...e.map((m) => m.persons));
                return (
                  <tr key={d} className="cursor-pointer transition hover:bg-cream/50" onClick={() => setDate(d)}>
                    <td className={`${td} font-medium`}>{fmtD(d)}</td>
                    <td className={`${td} text-muted`}>{e.map((m) => m.dish).join(" · ")}</td>
                    <td className={td}>{p}</td>
                    <td className={td}>{money(e.reduce((x, m) => x + m.estCost, 0))}</td>
                    <td className={td}>{a ? money(a) : <span className="text-muted">—</span>}</td>
                    <td className={td}>{a && p ? money(a / p) : <span className="text-muted">—</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      {form && <EntryForm init={form === "new" ? null : form} date={date} persons={heads} who={who} onClose={() => setForm(null)} />}
    </div>
  );
}
