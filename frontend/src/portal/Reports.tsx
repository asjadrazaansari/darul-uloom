import { useEffect, useMemo, useState } from "react";
import { addDays, fmtD, money, monthLabel, todayStr, useDb, type PageProps } from "./db";
import { loadSupportStaff, useSupportStaff } from "./supportStore";
import { IN_SOURCES, OUT_SOURCES, buildTx, downloadCsv, groupTx, inRange, monthsBack, sumTx, type Group, type Range, type Tx } from "./ledger";
import { Badge, Btn, Empty, Modal, Panel, Seg, Stat, TableWrap, td, th } from "./ui";
import { DateInput } from "../DateInput";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
type Preset = "today" | "month" | "lastmonth" | "year" | "all" | "custom";

function Bars({ rows, tone }: { rows: [string, number][]; tone: "in" | "out" }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  if (!rows.length) return <p className="py-4 text-sm text-muted">Nothing in this period.</p>;
  return (
    <div className="space-y-3">
      {rows.map(([k, v]) => (
        <div key={k}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="text-ink">{k}</span>
            <span className="font-medium text-ink">{money(v)}</span>
          </div>
          <div className="mt-1 h-2 bg-linen">
            <div className={`h-full transition-all duration-700 ${tone === "in" ? "bg-sage" : "bg-gold"}`} style={{ width: `${(v / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function TxTable({ list, limit = 300 }: { list: Tx[]; limit?: number }) {
  const shown = list.slice(0, limit);
  if (!list.length) return <Empty text="No entries match these filters." />;
  return (
    <>
      <TableWrap min={900}>
        <thead>
          <tr>
            <th className={th}>Date</th>
            <th className={th}>Type</th>
            <th className={th}>Source</th>
            <th className={th}>Name / particular</th>
            <th className={th}>Number / ref</th>
            <th className={th}>Mode</th>
            <th className={`${th} text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((x) => (
            <tr key={x.id} className="transition hover:bg-cream/50">
              <td className={`${td} whitespace-nowrap`}>{fmtD(x.date)}</td>
              <td className={td}>
                <Badge tone={x.kind === "in" ? "sage" : "clay"}>{x.kind === "in" ? "Collection" : "Expense"}</Badge>
              </td>
              <td className={td}>
                <p>{x.source}</p>
                <p className="text-xs text-muted">{x.category}</p>
              </td>
              <td className={td}>
                <p className="font-medium">{x.name}</p>
                {x.note && <p className="max-w-[260px] truncate text-xs text-muted">{x.note}</p>}
              </td>
              <td className={`${td} text-xs text-muted`}>{x.ref || "—"}</td>
              <td className={`${td} text-xs text-muted`}>{x.mode || "—"}</td>
              <td className={`${td} whitespace-nowrap text-right font-medium ${x.kind === "in" ? "text-sage-deep" : "text-[#9a5a3a]"}`}>
                {x.kind === "in" ? "+" : "−"} {money(x.amount)}
              </td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      {list.length > limit && <p className="border-t border-line px-5 py-3 text-xs text-muted">Showing the latest {limit} of {list.length} entries — narrow the filters or download the CSV for everything.</p>}
    </>
  );
}

export default function Reports({ go }: PageProps) {
  const s = useDb();
  const { staff: support } = useSupportStaff();
  useEffect(() => {
    void loadSupportStaff(); // non-teaching staff salary is an expense too
  }, []);
  const all = useMemo(() => buildTx(s, support), [s, support]);
  const t = todayStr();
  const [preset, setPreset] = useState<Preset>("month");
  const [cf, setCf] = useState(`${t.slice(0, 7)}-01`);
  const [ct, setCt] = useState(t);
  const [tab, setTab] = useState("overview");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [src, setSrc] = useState("all");
  const [year, setYear] = useState(t.slice(0, 4));
  const [colView, setColView] = useState("name");
  const [expView, setExpView] = useState("category");
  const [detail, setDetail] = useState<{ title: string; list: Tx[] } | null>(null);

  const range = useMemo<Range>(() => {
    if (preset === "today") return { from: t, to: t };
    if (preset === "month") return { from: `${t.slice(0, 7)}-01`, to: `${t.slice(0, 7)}-31` };
    if (preset === "lastmonth") {
      const lm = addDays(`${t.slice(0, 7)}-01`, -1).slice(0, 7);
      return { from: `${lm}-01`, to: `${lm}-31` };
    }
    if (preset === "year") return { from: `${t.slice(0, 4)}-01-01`, to: `${t.slice(0, 4)}-12-31` };
    if (preset === "all") return { from: "0000-01-01", to: "9999-12-31" };
    return { from: cf || "0000-01-01", to: ct || "9999-12-31" };
  }, [preset, cf, ct, t]);

  const ql = q.trim().toLowerCase();
  const match = (x: Tx) =>
    (kind === "all" || x.kind === kind) &&
    (src === "all" || x.source === src) &&
    (!ql || `${x.name} ${x.ref} ${x.category} ${x.note} ${x.source}`.toLowerCase().includes(ql));

  const matched = all.filter(match);
  const rows = matched.filter((x) => inRange(x.date, range));
  const ins = rows.filter((x) => x.kind === "in");
  const outs = rows.filter((x) => x.kind === "out");
  const totalIn = sumTx(ins);
  const totalOut = sumTx(outs);
  const overallIn = sumTx(all.filter((x) => x.kind === "in"));
  const overallOut = sumTx(all.filter((x) => x.kind === "out"));
  const pledged = s.donations.filter((d) => d.status === "Awaiting Payment").reduce((a, d) => a + d.amount, 0);
  const filtering = !!ql || kind !== "all" || src !== "all";
  const periodLabel = preset === "all" ? "All time" : `${fmtD(range.from)} – ${fmtD(range.to.endsWith("-31") && preset !== "custom" ? range.to : range.to)}`;
  const monthOf = (ym: string) => matched.filter((x) => x.date.startsWith(ym));

  const bySource = (list: Tx[], names: string[]): [string, number][] =>
    names.map((n): [string, number] => [n, sumTx(list.filter((x) => x.source === n))]).filter((r) => r[1] > 0);

  const trend = monthsBack(6).map((m) => {
    const l = monthOf(m);
    return { m, i: sumTx(l.filter((x) => x.kind === "in")), o: sumTx(l.filter((x) => x.kind === "out")) };
  });
  const tmax = Math.max(1, ...trend.flatMap((x) => [x.i, x.o]));

  const years = Array.from(new Set([...all.map((x) => x.date.slice(0, 4)), t.slice(0, 4)])).sort().reverse();
  const yearRows = MONTHS.map((label, i) => {
    const ym = `${year}-${String(i + 1).padStart(2, "0")}`;
    const l = monthOf(ym);
    return { ym, label, i: sumTx(l.filter((x) => x.kind === "in")), o: sumTx(l.filter((x) => x.kind === "out")), n: l.length };
  });
  const yIn = yearRows.reduce((a, r) => a + r.i, 0);
  const yOut = yearRows.reduce((a, r) => a + r.o, 0);
  const allYears = Array.from(new Set(matched.map((x) => x.date.slice(0, 4)))).sort().reverse().map((y) => {
    const l = matched.filter((x) => x.date.startsWith(y));
    return { y, i: sumTx(l.filter((x) => x.kind === "in")), o: sumTx(l.filter((x) => x.kind === "out")) };
  });

  const jumpToMonth = (ym: string) => {
    setPreset("custom");
    setCf(`${ym}-01`);
    setCt(`${ym}-31`);
    setTab("ledger");
  };

  const nameGroups = groupTx(ins, (x) => `${x.source}|${x.name.trim().toLowerCase()}`);
  const purposeGroups = groupTx(ins, (x) => `${x.source}|${x.category}`);
  const catGroups = groupTx(outs, (x) => `${x.source}|${x.category}`);
  const outNameGroups = groupTx(outs, (x) => `${x.source}|${x.name.trim().toLowerCase()}`);

  const groupTable = (groups: Group[], total: number, first: string, open: (g: Group) => void) =>
    groups.length === 0 ? (
      <Empty text="No entries in this period." />
    ) : (
      <TableWrap min={720}>
        <thead>
          <tr>
            <th className={th}>{first}</th>
            <th className={th}>Type</th>
            <th className={th}>Entries</th>
            <th className={th}>Last entry</th>
            <th className={`${th} text-right`}>Total</th>
            <th className={th}>Share</th>
            <th className={th} />
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => {
            const x = g.list[0];
            const pct = total ? Math.round((g.total / total) * 100) : 0;
            return (
              <tr key={g.key} className="transition hover:bg-cream/50">
                <td className={`${td} font-medium`}>
                  {first === "Purpose / category" ? x.category : x.name}
                  {first !== "Purpose / category" && <p className="text-xs font-normal text-muted">{x.ref}</p>}
                </td>
                <td className={td}>
                  <Badge tone={x.kind === "in" ? "sage" : "gold"}>{x.source}</Badge>
                </td>
                <td className={td}>{g.count}</td>
                <td className={`${td} text-muted`}>{fmtD(g.last)}</td>
                <td className={`${td} text-right font-display text-xl ${x.kind === "in" ? "text-sage-deep" : "text-[#9a5a3a]"}`}>{money(g.total)}</td>
                <td className={td}>
                  <div className="flex items-center gap-2">
                    <span className="block h-1.5 w-16 bg-linen">
                      <span className={`block h-full ${x.kind === "in" ? "bg-sage" : "bg-gold"}`} style={{ width: `${pct}%` }} />
                    </span>
                    <span className="text-xs text-muted">{pct}%</span>
                  </div>
                </td>
                <td className={`${td} text-right`}>
                  <Btn size="sm" variant="line" onClick={() => open(g)}>
                    Entries
                  </Btn>
                </td>
              </tr>
            );
          })}
        </tbody>
      </TableWrap>
    );

  const exportCsv = () =>
    downloadCsv(`ledger-${t}.csv`, [
      ["Date", "Type", "Source", "Category", "Name / particular", "Number / ref", "Mode", "Amount", "Note"],
      ...rows.map((x) => [x.date, x.kind === "in" ? "Collection" : "Expense", x.source, x.category, x.name, x.ref, x.mode, x.amount, x.note]),
    ]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Overall collection" value={money(overallIn)} sub="donations + Sadqa boxes, all time" />
        <Stat label="Overall expenses" value={money(overallOut)} sub="salary, bills, repairs, mess, other" tone="gold" />
        <Stat label={overallIn >= overallOut ? "Balance in hand" : "Shortfall"} value={money(Math.abs(overallIn - overallOut))} sub="collection − expenses, all time" tone={overallIn >= overallOut ? "sage" : "clay"} />
        <Stat label="Pledges not yet received" value={money(pledged)} sub="donations awaiting payment" tone={pledged ? "gold" : "sage"} onClick={() => go("donations")} />
      </div>

      <Panel title="Find & filter" sub="Choose a period, then search by name, number or reference. Every figure below follows these filters.">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Seg
              value={preset}
              onChange={(v) => setPreset(v as Preset)}
              items={[
                { id: "today", label: "Today" },
                { id: "month", label: "This month" },
                { id: "lastmonth", label: "Last month" },
                { id: "year", label: "This year" },
                { id: "all", label: "All time" },
                { id: "custom", label: "Custom dates" },
              ]}
            />
            {preset === "custom" && (
              <div className="flex flex-wrap items-center gap-2">
                <DateInput className="field !w-auto" value={cf} onChange={(e) => setCf(e.target.value)} />
                <span className="text-muted">to</span>
                <DateInput className="field !w-auto" value={ct} min={cf} onChange={(e) => setCt(e.target.value)} />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input className="field !w-full sm:!w-80" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, donor, teacher, receipt / serial / reference no…" />
            <select className="field !w-auto" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">Collection &amp; expenses</option>
              <option value="in">Collection only</option>
              <option value="out">Expenses only</option>
            </select>
            <select className="field !w-auto" value={src} onChange={(e) => setSrc(e.target.value)}>
              <option value="all">All sources</option>
              <optgroup label="Collection">
                {IN_SOURCES.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </optgroup>
              <optgroup label="Expenses">
                {OUT_SOURCES.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </optgroup>
            </select>
            {filtering && (
              <Btn
                variant="line"
                onClick={() => {
                  setQ("");
                  setKind("all");
                  setSrc("all");
                }}
              >
                Clear filters
              </Btn>
            )}
          </div>
          <p className="text-xs text-muted">
            Period: <span className="font-medium text-ink">{periodLabel}</span> · {rows.length} entr{rows.length === 1 ? "y" : "ies"}
            {q && <> · matching “{q}”</>}
          </p>
        </div>
      </Panel>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={filtering ? "Collection (filtered)" : "Collection in period"} value={money(totalIn)} sub={`${ins.length} entries`} />
        <Stat label={filtering ? "Expenses (filtered)" : "Expenses in period"} value={money(totalOut)} sub={`${outs.length} entries`} tone="gold" />
        <Stat label={totalIn >= totalOut ? "Surplus in period" : "Deficit in period"} value={money(Math.abs(totalIn - totalOut))} tone={totalIn >= totalOut ? "sage" : "clay"} />
        <Stat label="Entries" value={rows.length} sub={`${ins.length} in · ${outs.length} out`} />
      </div>

      <Panel flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Seg
            value={tab}
            onChange={setTab}
            items={[
              { id: "overview", label: "Overview" },
              { id: "collection", label: "Collection", count: ins.length },
              { id: "expenses", label: "Expenses", count: outs.length },
              { id: "ledger", label: "All entries", count: rows.length },
              { id: "year", label: "Year & month wise" },
            ]}
          />
          {tab === "ledger" && (
            <Btn variant="line" onClick={exportCsv} disabled={!rows.length}>
              Download CSV
            </Btn>
          )}
        </div>

        {tab === "overview" && (
          <div className="space-y-8 p-5">
            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <p className="eyebrow mb-3">Collection by source</p>
                <Bars rows={bySource(ins, IN_SOURCES)} tone="in" />
              </div>
              <div>
                <p className="eyebrow mb-3">Expenses by source</p>
                <Bars rows={bySource(outs, OUT_SOURCES)} tone="out" />
              </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-2">
              <div>
                <p className="eyebrow mb-3">Top contributors</p>
                {nameGroups.length === 0 ? (
                  <p className="text-sm text-muted">No collection in this period.</p>
                ) : (
                  <ul className="divide-y divide-line border border-line">
                    {nameGroups.slice(0, 5).map((g) => (
                      <li key={g.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span>
                          <span className="font-medium text-ink">{g.list[0].name}</span>
                          <span className="ml-2 text-xs text-muted">{g.list[0].source} · {g.count}×</span>
                        </span>
                        <span className="font-medium text-sage-deep">{money(g.total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <p className="eyebrow mb-3">Biggest expense heads</p>
                {catGroups.length === 0 ? (
                  <p className="text-sm text-muted">No expenses in this period.</p>
                ) : (
                  <ul className="divide-y divide-line border border-line">
                    {catGroups.slice(0, 5).map((g) => (
                      <li key={g.key} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <span>
                          <span className="font-medium text-ink">{g.list[0].category}</span>
                          <span className="ml-2 text-xs text-muted">{g.list[0].source}</span>
                        </span>
                        <span className="font-medium text-[#9a5a3a]">{money(g.total)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div>
              <p className="eyebrow mb-3">Last 6 months</p>
              <div className="space-y-4">
                {trend.map((x) => (
                  <div key={x.m} className="grid items-center gap-2 sm:grid-cols-[130px_1fr_160px]">
                    <p className="text-sm text-ink">{monthLabel(x.m)}</p>
                    <div className="space-y-1">
                      <div className="h-2 bg-linen"><div className="h-full bg-sage transition-all duration-700" style={{ width: `${(x.i / tmax) * 100}%` }} /></div>
                      <div className="h-2 bg-linen"><div className="h-full bg-gold transition-all duration-700" style={{ width: `${(x.o / tmax) * 100}%` }} /></div>
                    </div>
                    <p className="text-xs text-muted">
                      <span className="text-sage-deep">In {money(x.i)}</span> · <span className="text-[#9a5a3a]">Out {money(x.o)}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === "collection" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-3">
              <Seg value={colView} onChange={setColView} items={[{ id: "name", label: "Name-wise (who gave how much)" }, { id: "purpose", label: "Purpose / source-wise" }]} />
              <p className="text-sm text-muted">Total: <span className="font-display text-xl text-sage-deep">{money(totalIn)}</span></p>
            </div>
            {colView === "name"
              ? groupTable(nameGroups, totalIn, "Name", (g) => setDetail({ title: `${g.list[0].name} — collection`, list: g.list }))
              : groupTable(purposeGroups, totalIn, "Purpose / category", (g) => setDetail({ title: `${g.list[0].category} — collection`, list: g.list }))}
          </div>
        )}

        {tab === "expenses" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-3">
              <Seg value={expView} onChange={setExpView} items={[{ id: "category", label: "Head / category-wise" }, { id: "name", label: "Name / particular-wise" }]} />
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-muted">Total: <span className="font-display text-xl text-[#9a5a3a]">{money(totalOut)}</span></p>
                <Btn size="sm" variant="line" onClick={() => go("finance")}>Add expense</Btn>
              </div>
            </div>
            {expView === "category"
              ? groupTable(catGroups, totalOut, "Purpose / category", (g) => setDetail({ title: `${g.list[0].category} — expenses`, list: g.list }))
              : groupTable(outNameGroups, totalOut, "Name / particular", (g) => setDetail({ title: `${g.list[0].name} — expenses`, list: g.list }))}
          </div>
        )}

        {tab === "ledger" && <TxTable list={rows} />}

        {tab === "year" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-3">
              <div className="flex items-center gap-3">
                <span className="text-[11px] uppercase tracking-[0.16em] text-muted">Year</span>
                <select className="field !w-auto" value={year} onChange={(e) => setYear(e.target.value)}>
                  {years.map((y) => (
                    <option key={y}>{y}</option>
                  ))}
                </select>
              </div>
              <p className="text-xs text-muted">Year-wise and month-wise totals follow the name / source filters above (not the period). Click a month to see its entries.</p>
            </div>
            <TableWrap min={640}>
              <thead>
                <tr>
                  <th className={th}>Month</th>
                  <th className={`${th} text-right`}>Collection</th>
                  <th className={`${th} text-right`}>Expenses</th>
                  <th className={`${th} text-right`}>Net</th>
                  <th className={th}>Entries</th>
                </tr>
              </thead>
              <tbody>
                {yearRows.map((r) => (
                  <tr key={r.ym} className={`transition ${r.n ? "cursor-pointer hover:bg-cream/50" : "opacity-50"}`} onClick={() => r.n && jumpToMonth(r.ym)}>
                    <td className={`${td} font-medium`}>{r.label} {year}</td>
                    <td className={`${td} text-right text-sage-deep`}>{r.i ? money(r.i) : "—"}</td>
                    <td className={`${td} text-right text-[#9a5a3a]`}>{r.o ? money(r.o) : "—"}</td>
                    <td className={`${td} text-right font-medium`}>{r.n ? <span className={r.i >= r.o ? "text-sage-deep" : "text-[#9a5a3a]"}>{r.i >= r.o ? "+" : "−"} {money(Math.abs(r.i - r.o))}</span> : "—"}</td>
                    <td className={td}>{r.n || "—"}</td>
                  </tr>
                ))}
                <tr className="bg-[#eef2e8]">
                  <td className={`${td} font-display text-xl text-sage-deep`}>Total {year}</td>
                  <td className={`${td} text-right font-display text-xl text-sage-deep`}>{money(yIn)}</td>
                  <td className={`${td} text-right font-display text-xl text-[#9a5a3a]`}>{money(yOut)}</td>
                  <td className={`${td} text-right font-display text-xl`}>{yIn >= yOut ? "+" : "−"} {money(Math.abs(yIn - yOut))}</td>
                  <td className={td} />
                </tr>
              </tbody>
            </TableWrap>

            <p className="border-t border-line bg-cream/60 px-5 py-3 font-display text-xl text-ink">All years</p>
            {allYears.length === 0 ? (
              <Empty text="No entries yet." />
            ) : (
              <TableWrap min={560}>
                <thead>
                  <tr>
                    <th className={th}>Year</th>
                    <th className={`${th} text-right`}>Collection</th>
                    <th className={`${th} text-right`}>Expenses</th>
                    <th className={`${th} text-right`}>Net</th>
                  </tr>
                </thead>
                <tbody>
                  {allYears.map((r) => (
                    <tr key={r.y} className="cursor-pointer transition hover:bg-cream/50" onClick={() => setYear(r.y)}>
                      <td className={`${td} font-medium`}>{r.y}</td>
                      <td className={`${td} text-right text-sage-deep`}>{money(r.i)}</td>
                      <td className={`${td} text-right text-[#9a5a3a]`}>{money(r.o)}</td>
                      <td className={`${td} text-right font-medium`}>{r.i >= r.o ? "+" : "−"} {money(Math.abs(r.i - r.o))}</td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}
      </Panel>

      {detail && (
        <Modal title={detail.title} wide onClose={() => setDetail(null)} footer={<Btn onClick={() => setDetail(null)}>Close</Btn>}>
          <p className="mb-4 text-sm text-muted">
            {detail.list.length} entr{detail.list.length === 1 ? "y" : "ies"} · total <span className="font-display text-2xl text-sage-deep">{money(sumTx(detail.list))}</span>
          </p>
          <div className="border border-line">
            <TxTable list={[...detail.list].sort((a, b) => b.date.localeCompare(a.date))} />
          </div>
        </Modal>
      )}
    </div>
  );
}
