import { teacherName, ymd, type AdminPage, type Snap } from "./db";
import type { SStaff } from "./supportStore";

/** One money movement — either coming in (collection) or going out (expense). */
export type Tx = {
  id: string;
  date: string;
  kind: "in" | "out";
  source: string;
  category: string;
  name: string;
  ref: string;
  mode: string;
  amount: number;
  note: string;
  page: AdminPage;
};

export const IN_SOURCES = ["Donation", "Sadqa Box"];
export const OUT_SOURCES = ["Teacher Salary", "Staff Salary", "Bill", "Maintenance", "Mess / Kitchen", "Other Expense"];

export type Range = { from: string; to: string };
export const inRange = (d: string, r: Range) => d >= r.from && d <= r.to;
export const sumTx = (l: Tx[]) => l.reduce((a, x) => a + x.amount, 0);

/** `support` = the non-teaching staff (cook, peon …) — their salary payments are expenses too. */
export function buildTx(s: Snap, support: SStaff[] = []): Tx[] {
  const out: Tx[] = [];

  s.donations
    .filter((d) => d.status === "Received")
    .forEach((d) =>
      out.push({
        id: `don-${d.no}`,
        date: d.receivedAt || ymd(new Date(d.createdAt)),
        kind: "in",
        source: "Donation",
        category: d.purpose,
        name: d.name,
        ref: d.no,
        mode: d.mode,
        amount: d.receivedAmount ?? d.amount,
        note: d.anonymous ? "Donor asked to keep the name private" : d.esaal ? `Esaal-e-Sawab: ${d.esaal}` : "",
        page: "donations",
      })
    );

  s.collections.forEach((c) => {
    const b = s.boxes.find((x) => x.id === c.boxId);
    out.push({
      id: `box-${c.id}`,
      date: c.date,
      kind: "in",
      source: "Sadqa Box",
      category: "Box collection",
      name: b?.holderName ?? "Unknown box",
      ref: b?.serial ?? "",
      mode: "Cash",
      amount: c.amount,
      note: c.notes || `Collected by ${c.collectedBy}`,
      page: "boxes",
    });
  });

  s.salaries.forEach((r) =>
    out.push({
      id: `sal-${r.id}`,
      date: r.paidOn,
      kind: "out",
      source: "Teacher Salary",
      category: "Salary",
      name: teacherName(s, r.teacherId),
      ref: r.ref || r.month,
      mode: r.mode,
      amount: r.net,
      note: `Salary for ${r.month}`,
      page: "payroll",
    })
  );

  support.forEach((st) =>
    st.payments.forEach((p) =>
      out.push({
        id: `ssal-${st.id}-${p.id}`,
        date: p.paidOn || `${p.forMonth}-01`,
        kind: "out",
        source: "Staff Salary",
        category: "Salary",
        name: `${st.name} (${st.role})`,
        ref: p.forMonth,
        mode: p.mode || "",
        amount: p.amount,
        note: `Salary for ${p.forMonth}${p.note ? ` — ${p.note}` : ""}`,
        page: "supportStaff",
      })
    )
  );

  s.bills
    .filter((b) => b.status === "Paid" && b.paidOn)
    .forEach((b) =>
      out.push({
        id: `bill-${b.id}`,
        date: b.paidOn,
        kind: "out",
        source: "Bill",
        category: b.kind,
        name: `${b.kind} — ${b.period}`,
        ref: b.ref,
        mode: b.mode,
        amount: b.amount,
        note: b.notes,
        page: "finance",
      })
    );

  s.maint
    .filter((m) => m.cost > 0)
    .forEach((m) =>
      out.push({
        id: `mt-${m.id}`,
        date: m.doneOn || m.reportedOn,
        kind: "out",
        source: "Maintenance",
        category: m.area,
        name: m.title,
        ref: m.vendor,
        mode: "",
        amount: m.cost,
        note: m.status,
        page: "finance",
      })
    );

  s.expenses.forEach((e) =>
    out.push({
      id: `ex-${e.id}`,
      date: e.date,
      kind: "out",
      source: "Other Expense",
      category: e.category,
      name: e.paidTo || e.description || e.category,
      ref: "",
      mode: "",
      amount: e.amount,
      note: e.description,
      page: "finance",
    })
  );

  s.mess
    .filter((m) => m.actualCost > 0)
    .forEach((m) =>
      out.push({
        id: `ms-${m.id}`,
        date: m.date,
        kind: "out",
        source: "Mess / Kitchen",
        category: m.meal,
        name: m.dish,
        ref: "",
        mode: "",
        amount: m.actualCost,
        note: `${m.persons} persons`,
        page: "mess",
      })
    );

  return out.sort((a, b) => b.date.localeCompare(a.date));
}

export type Group = { key: string; total: number; count: number; last: string; list: Tx[] };

export function groupTx(list: Tx[], key: (t: Tx) => string): Group[] {
  const m = new Map<string, Group>();
  list.forEach((x) => {
    const k = key(x);
    const g = m.get(k) ?? { key: k, total: 0, count: 0, last: "", list: [] };
    g.total += x.amount;
    g.count += 1;
    if (x.date > g.last) g.last = x.date;
    g.list.push(x);
    m.set(k, g);
  });
  return Array.from(m.values()).sort((a, b) => b.total - a.total);
}

/** "2026-01" … oldest to newest, `n` months ending this month. */
export function monthsBack(n: number): string[] {
  const now = new Date();
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const blob = new Blob([`\ufeff${rows.map((r) => r.map(esc).join(",")).join("\n")}`], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000); // free the blob once the browser has started the download
}
