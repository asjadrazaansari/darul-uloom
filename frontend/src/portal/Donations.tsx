import { useMemo, useState } from "react";
import type { DonationRecord } from "../forms/store";
import { Field, Toggle } from "../forms/ui";
import { PAY_MODES_OFFICE, fmtD, markDonation, money, todayStr, ymd, useDb, type PageProps } from "./db";
import { Badge, Btn, Empty, Modal, Panel, Seg, Stat, TableWrap, td, th, toast } from "./ui";

const dOf = (d: DonationRecord) => d.receivedAt || ymd(new Date(d.createdAt));
const amt = (d: DonationRecord) => (d.status === "Received" ? (d.receivedAmount ?? d.amount) : d.amount);

function ReceiveForm({ d, who, onClose }: { d: DonationRecord; who: string; onClose: () => void }) {
  const [f, setF] = useState({ date: todayStr(), amount: String(d.amount), mode: d.mode === "UPI" ? "UPI" : PAY_MODES_OFFICE[0], ref: "" });
  return (
    <Modal
      title={`Mark received — ${d.no}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn
            onClick={() => {
              const amount = Number(f.amount.replace(/\D/g, "")) || 0;
              if (!amount) return toast("Enter the received amount", "warn");
              markDonation(d.no, { status: "Received", receivedAt: f.date, receivedAmount: amount, receiptRef: f.ref, mode: f.mode }, who, `Donation ${d.no} received — ${money(amount)}`);
              toast("Donation marked as received");
              onClose();
            }}
          >
            Confirm received
          </Btn>
        </>
      }
    >
      <p className="mb-4 text-sm text-muted">
        {d.anonymous ? `${d.name} (anonymous)` : d.name} · {d.purpose} · pledged {money(d.amount)}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Received on">
          <input type="date" className="field" value={f.date} max={todayStr()} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Amount received (₹)">
          <input className="field" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Receipt / transaction ref.">
          <input className="field" value={f.ref} onChange={(e) => setF({ ...f, ref: e.target.value })} />
        </Field>
        <Field label="Mode" group className="sm:col-span-2">
          <Toggle options={PAY_MODES_OFFICE} value={f.mode} onChange={(v) => setF({ ...f, mode: v })} />
        </Field>
      </div>
    </Modal>
  );
}

export default function Donations({ who }: PageProps) {
  const s = useDb();
  const [status, setStatus] = useState("Awaiting Payment");
  const [view, setView] = useState("list");
  const [q, setQ] = useState("");
  const [purpose, setPurpose] = useState("all");
  const [mode, setMode] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [rec, setRec] = useState<DonationRecord | null>(null);

  const purposes = Array.from(new Set(s.donations.map((d) => d.purpose)));
  const modes = Array.from(new Set(s.donations.map((d) => d.mode)));
  const ql = q.trim().toLowerCase();

  const scoped = useMemo(
    () =>
      s.donations.filter(
        (d) =>
          (purpose === "all" || d.purpose === purpose) &&
          (mode === "all" || d.mode === mode) &&
          (!from || dOf(d) >= from) &&
          (!to || dOf(d) <= to) &&
          (!ql || `${d.no} ${d.name} ${d.mobile} ${d.city} ${d.purpose} ${d.esaal} ${d.receiptRef ?? ""}`.toLowerCase().includes(ql))
      ),
    [s.donations, purpose, mode, from, to, ql]
  );
  const list = scoped.filter((d) => status === "All" || d.status === status);
  const n = (st: string) => scoped.filter((d) => d.status === st).length;
  const received = scoped.filter((d) => d.status === "Received").reduce((a, d) => a + amt(d), 0);
  const awaiting = scoped.filter((d) => d.status === "Awaiting Payment").reduce((a, d) => a + d.amount, 0);
  const filtering = !!ql || purpose !== "all" || mode !== "all" || !!from || !!to;

  const donors = useMemo(() => {
    const m = new Map<string, { name: string; mobile: string; city: string; count: number; got: number; wait: number; last: string }>();
    scoped.forEach((d) => {
      const k = `${d.name.trim().toLowerCase()}|${d.mobile}`;
      const g = m.get(k) ?? { name: d.name, mobile: d.mobile, city: d.city, count: 0, got: 0, wait: 0, last: "" };
      g.count += 1;
      if (d.status === "Received") g.got += amt(d);
      if (d.status === "Awaiting Payment") g.wait += d.amount;
      if (dOf(d) > g.last) g.last = dOf(d);
      m.set(k, g);
    });
    return Array.from(m.values()).sort((a, b) => b.got - a.got || b.wait - a.wait);
  }, [scoped]);

  const byPurpose = useMemo(() => {
    const m = new Map<string, { purpose: string; count: number; got: number; wait: number }>();
    scoped.forEach((d) => {
      const g = m.get(d.purpose) ?? { purpose: d.purpose, count: 0, got: 0, wait: 0 };
      g.count += 1;
      if (d.status === "Received") g.got += amt(d);
      if (d.status === "Awaiting Payment") g.wait += d.amount;
      m.set(d.purpose, g);
    });
    return Array.from(m.values()).sort((a, b) => b.got - a.got);
  }, [scoped]);

  const yearRows = useMemo(() => {
    const m = new Map<string, { y: string; got: number; count: number }>();
    scoped
      .filter((d) => d.status === "Received")
      .forEach((d) => {
        const y = dOf(d).slice(0, 4);
        const g = m.get(y) ?? { y, got: 0, count: 0 };
        g.got += amt(d);
        g.count += 1;
        m.set(y, g);
      });
    return Array.from(m.values()).sort((a, b) => b.y.localeCompare(a.y));
  }, [scoped]);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={filtering ? "Received (filtered)" : "Total received"} value={money(received)} sub={`${n("Received")} donations`} />
        <Stat label="Awaiting payment" value={money(awaiting)} sub={`${n("Awaiting Payment")} pledges`} tone="gold" />
        <Stat label="Donors" value={donors.length} sub="distinct names" />
        <Stat label="Pledges" value={scoped.length} sub="in this view" />
      </div>

      <Panel title="Find donations" sub="Search by donor name, mobile, reference number, purpose — then narrow by date.">
        <div className="flex flex-wrap items-center gap-3">
          <input className="field !w-full sm:!w-72" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, mobile, DON-2026-… no." />
          <select className="field !w-auto" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
            <option value="all">All purposes</option>
            {purposes.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select className="field !w-auto" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="all">All modes</option>
            {modes.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <div className="flex items-center gap-2">
            <input type="date" className="field !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-muted">to</span>
            <input type="date" className="field !w-auto" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
          {filtering && (
            <Btn
              variant="line"
              onClick={() => {
                setQ("");
                setPurpose("all");
                setMode("all");
                setFrom("");
                setTo("");
              }}
            >
              Clear
            </Btn>
          )}
        </div>
      </Panel>

      <Panel flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Seg
            value={view}
            onChange={setView}
            items={[
              { id: "list", label: "Pledges" },
              { id: "donor", label: "Donor-wise total", count: donors.length },
              { id: "purpose", label: "Purpose-wise" },
              { id: "year", label: "Year-wise" },
            ]}
          />
        </div>

        {view === "list" && (
          <div>
            <div className="border-b border-line bg-cream/50 px-5 py-3">
              <Seg
                value={status}
                onChange={setStatus}
                items={[
                  { id: "Awaiting Payment", label: "Awaiting payment", count: n("Awaiting Payment") },
                  { id: "Received", label: "Received", count: n("Received") },
                  { id: "Cancelled", label: "Cancelled", count: n("Cancelled") },
                  { id: "All", label: "All", count: scoped.length },
                ]}
              />
            </div>
            {list.length === 0 ? (
              <Empty text="No donations in this list." />
            ) : (
              <TableWrap min={820}>
                <thead>
                  <tr>
                    <th className={th}>Reference</th>
                    <th className={th}>Donor</th>
                    <th className={th}>Purpose</th>
                    <th className={th}>Amount</th>
                    <th className={th}>Mode</th>
                    <th className={th}>Status</th>
                    <th className={th} />
                  </tr>
                </thead>
                <tbody>
                  {list.map((d) => (
                    <tr key={d.no} className="transition hover:bg-cream/50">
                      <td className={td}>
                        <p className="font-medium">{d.no}</p>
                        <p className="text-xs text-muted">{fmtD(d.createdAt)}</p>
                      </td>
                      <td className={td}>
                        <p className="font-medium">
                          {d.name}
                          {d.anonymous && <span className="ml-2 text-[10px] uppercase text-muted">(private)</span>}
                        </p>
                        <p className="text-xs text-muted">
                          {d.mobile} · {d.city}
                        </p>
                      </td>
                      <td className={td}>
                        {d.purpose}
                        {d.esaal && <p className="text-xs text-muted">Esaal-e-Sawab: {d.esaal}</p>}
                      </td>
                      <td className={`${td} font-medium`}>{money(amt(d))}</td>
                      <td className={td}>{d.mode}</td>
                      <td className={td}>
                        <Badge tone={d.status === "Received" ? "sage" : d.status === "Cancelled" ? "muted" : "gold"}>{d.status}</Badge>
                        {d.receivedAt && <p className="mt-1 text-xs text-muted">{fmtD(d.receivedAt)}</p>}
                      </td>
                      <td className={`${td} text-right`}>
                        {d.status === "Awaiting Payment" && (
                          <div className="flex justify-end gap-2">
                            <Btn size="sm" onClick={() => setRec(d)}>
                              Mark received
                            </Btn>
                            <Btn size="sm" variant="ghost" onClick={() => markDonation(d.no, { status: "Cancelled" }, who, `Donation pledge ${d.no} cancelled`)}>
                              Cancel
                            </Btn>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}

        {view === "donor" &&
          (donors.length === 0 ? (
            <Empty text="No donors match these filters." />
          ) : (
            <TableWrap min={760}>
              <thead>
                <tr>
                  <th className={th}>Donor</th>
                  <th className={th}>Pledges</th>
                  <th className={th}>Last</th>
                  <th className={`${th} text-right`}>Received</th>
                  <th className={`${th} text-right`}>Awaiting</th>
                  <th className={th} />
                </tr>
              </thead>
              <tbody>
                {donors.map((g) => (
                  <tr key={`${g.name}${g.mobile}`} className="transition hover:bg-cream/50">
                    <td className={td}>
                      <p className="font-medium">{g.name}</p>
                      <p className="text-xs text-muted">
                        {g.mobile} · {g.city}
                      </p>
                    </td>
                    <td className={td}>{g.count}</td>
                    <td className={`${td} text-muted`}>{fmtD(g.last)}</td>
                    <td className={`${td} text-right font-display text-xl text-sage-deep`}>{money(g.got)}</td>
                    <td className={`${td} text-right text-[#8a6a3b]`}>{g.wait ? money(g.wait) : "—"}</td>
                    <td className={`${td} text-right`}>
                      <Btn
                        size="sm"
                        variant="line"
                        onClick={() => {
                          setQ(g.name);
                          setStatus("All");
                          setView("list");
                        }}
                      >
                        Show pledges
                      </Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ))}

        {view === "purpose" &&
          (byPurpose.length === 0 ? (
            <Empty text="Nothing to show." />
          ) : (
            <TableWrap min={560}>
              <thead>
                <tr>
                  <th className={th}>Purpose</th>
                  <th className={th}>Pledges</th>
                  <th className={`${th} text-right`}>Received</th>
                  <th className={`${th} text-right`}>Awaiting</th>
                </tr>
              </thead>
              <tbody>
                {byPurpose.map((g) => (
                  <tr key={g.purpose}>
                    <td className={`${td} font-medium`}>{g.purpose}</td>
                    <td className={td}>{g.count}</td>
                    <td className={`${td} text-right font-display text-xl text-sage-deep`}>{money(g.got)}</td>
                    <td className={`${td} text-right text-[#8a6a3b]`}>{g.wait ? money(g.wait) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ))}

        {view === "year" &&
          (yearRows.length === 0 ? (
            <Empty text="No donations have been received yet." />
          ) : (
            <TableWrap min={480}>
              <thead>
                <tr>
                  <th className={th}>Year</th>
                  <th className={th}>Donations received</th>
                  <th className={`${th} text-right`}>Amount</th>
                </tr>
              </thead>
              <tbody>
                {yearRows.map((g) => (
                  <tr key={g.y}>
                    <td className={`${td} font-medium`}>{g.y}</td>
                    <td className={td}>{g.count}</td>
                    <td className={`${td} text-right font-display text-xl text-sage-deep`}>{money(g.got)}</td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          ))}
      </Panel>

      {rec && <ReceiveForm d={rec} who={who} onClose={() => setRec(null)} />}
    </div>
  );
}
