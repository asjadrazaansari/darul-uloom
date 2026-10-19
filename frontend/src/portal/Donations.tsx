import { useMemo, useState } from "react";
import { DONATE_AMOUNTS, DONATE_PURPOSES } from "../content";
import { onlyDigits, type DonationRecord } from "../forms/store";
import { Check, Field, Toggle } from "../forms/ui";
import { PAY_MODES_OFFICE, addOfflineDonation, fmtD, markDonation, money, todayStr, ymd, useDb, type PageProps } from "./db";
import { Badge, Btn, Empty, Modal, Panel, Seg, Stat, TableWrap, td, th, toast } from "./ui";
import { DateInput } from "../DateInput";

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
          <DateInput className="field" value={f.date} max={todayStr()} onChange={(e) => setF({ ...f, date: e.target.value })} />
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

/** Office entry for a donation that was given in person / offline — same fields as the website donate form. */
function AddDonationForm({ who, onClose }: { who: string; onClose: () => void }) {
  const [f, setF] = useState({
    purpose: "",
    amount: "",
    date: todayStr(),
    mode: PAY_MODES_OFFICE[0],
    name: "",
    mobile: "",
    email: "",
    city: "",
    anonymous: false,
    esaal: "",
    ref: "",
    note: "",
  });
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (k: string, v: string | boolean) => {
    setF((x) => ({ ...x, [k]: v }));
    setErr((x) => ({ ...x, [k]: "" }));
  };
  const amount = Number(f.amount) || 0;

  const save = () => {
    const e: Record<string, string> = {};
    if (!f.purpose) e.purpose = "Select where the donation is for";
    if (!amount || amount < 1) e.amount = "Enter the amount received";
    if (amount > 10000000) e.amount = "Amount is too large";
    if (!f.date) e.date = "Select the date";
    else if (f.date > todayStr()) e.date = "Date cannot be in the future";
    if (!f.name.trim()) e.name = "Enter the donor's name";
    if (f.mobile && onlyDigits(f.mobile).length !== 10) e.mobile = "Enter a 10-digit mobile number (or leave empty)";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email address";
    setErr(e);
    if (Object.keys(e).length) return toast("Please correct the highlighted fields", "warn");
    const p = DONATE_PURPOSES.find((x) => x.title === f.purpose);
    addOfflineDonation(
      {
        date: f.date,
        purpose: f.purpose,
        purposeUrdu: p?.ur ?? "",
        amount,
        mode: f.mode,
        name: f.name.trim(),
        mobile: onlyDigits(f.mobile),
        email: f.email.trim(),
        city: f.city.trim(),
        anonymous: f.anonymous,
        esaal: f.esaal.trim(),
        ref: f.ref.trim(),
        note: f.note.trim(),
      },
      who
    );
    toast(`Donation of ${money(amount)} recorded — added to collection`);
    onClose();
  };

  return (
    <Modal
      wide
      title="Add donation entry"
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn onClick={save}>Save donation{amount ? ` — ${money(amount)}` : ""}</Btn>
        </>
      }
    >
      <p className="mb-5 text-sm text-muted">
        For money received offline — in person, at the office, by cheque or bank. It is saved as <b>received</b> and counted in Finance, Reports and the Dashboard right away.
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Where is it for?" required error={err.purpose} group className="sm:col-span-2">
          <Toggle options={DONATE_PURPOSES.map((p) => p.title)} value={f.purpose} onChange={(v) => set("purpose", v)} />
        </Field>

        <Field label="Amount received (₹)" required error={err.amount} group className="sm:col-span-2">
          <div className="flex flex-wrap items-center gap-2">
            {DONATE_AMOUNTS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => set("amount", String(n))}
                className={`filter-chip text-[11px] tracking-[0.12em] ${amount === n ? "on" : ""}`}
              >
                ₹ {n.toLocaleString("en-IN")}
              </button>
            ))}
            <input
              className="field !w-40"
              inputMode="numeric"
              placeholder="Other amount"
              value={f.amount}
              onChange={(e) => set("amount", onlyDigits(e.target.value).slice(0, 8))}
            />
          </div>
        </Field>

        <Field label="Received on" required error={err.date}>
          <DateInput className="field" value={f.date} max={todayStr()} onChange={(e) => set("date", e.target.value)} />
        </Field>
        <Field label="Receipt / transaction ref. (optional)">
          <input className="field" value={f.ref} onChange={(e) => set("ref", e.target.value)} placeholder="Receipt book no., cheque no., UTR…" />
        </Field>
        <Field label="Payment mode" group className="sm:col-span-2">
          <Toggle options={PAY_MODES_OFFICE} value={f.mode} onChange={(v) => set("mode", v)} />
        </Field>

        <Field label="Donor full name" required error={err.name}>
          <input className="field" value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Mobile number (optional)" error={err.mobile}>
          <input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => set("mobile", onlyDigits(e.target.value))} />
        </Field>
        <Field label="Email (optional)" error={err.email}>
          <input className="field" type="email" value={f.email} onChange={(e) => set("email", e.target.value)} />
        </Field>
        <Field label="City (optional)">
          <input className="field" value={f.city} onChange={(e) => set("city", e.target.value)} />
        </Field>
        <Field label="Esaal-e-Sawab — in the name of (optional)" className="sm:col-span-2">
          <input className="field" value={f.esaal} onChange={(e) => set("esaal", e.target.value)} />
        </Field>
        <Field label="Note (optional)" className="sm:col-span-2">
          <textarea className="field resize-y" rows={2} value={f.note} onChange={(e) => set("note", e.target.value)} />
        </Field>
        <div className="sm:col-span-2">
          <Check checked={f.anonymous} onChange={(v) => set("anonymous", v)}>
            Donor wishes to keep the name private
          </Check>
        </div>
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
  const [adding, setAdding] = useState(false);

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
    <div className="min-w-0 space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Stat label={filtering ? "Received (filtered)" : "Total received"} value={money(received)} sub={`${n("Received")} donations`} />
        <Stat label="Awaiting payment" value={money(awaiting)} sub={`${n("Awaiting Payment")} pledges`} tone="gold" />
        <Stat label="Donors" value={donors.length} sub="distinct names" />
        <Stat label="Pledges" value={scoped.length} sub="in this view" />
      </div>

      <Panel
        title="Find donations"
        sub="Search by donor name, mobile, reference number, purpose — then narrow by date."
        action={<Btn onClick={() => setAdding(true)}>+ Add donation entry</Btn>}
      >
        <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
          <input className="field col-span-2 sm:!w-72" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, mobile, DON-2026-… no." />
          <select className="field sm:!w-auto" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
            <option value="all">All purposes</option>
            {purposes.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select className="field sm:!w-auto" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="all">All modes</option>
            {modes.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <div className="col-span-2 grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:flex">
            <DateInput className="field sm:!w-44" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-muted">to</span>
            <DateInput className="field sm:!w-44" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
          </div>
          {filtering && (
            <Btn
              variant="line"
              className="col-span-2"
              onClick={() => {
                setQ("");
                setPurpose("all");
                setMode("all");
                setFrom("");
                setTo("");
              }}
            >
              Clear filters
            </Btn>
          )}
        </div>
      </Panel>

      <Panel flush>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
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
            <div className="border-b border-line bg-cream/50 px-4 py-3 sm:px-5">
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
              <>
              <div className="divide-y divide-line sm:hidden">
                {list.map((d) => (
                  <div key={d.no} className="space-y-2 px-4 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-all text-sm font-medium">{d.no}</p>
                        <p className="text-xs text-muted">{fmtD(d.createdAt)}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-display text-xl leading-none text-sage-deep">{money(amt(d))}</p>
                        <div className="mt-1.5">
                          <Badge tone={d.status === "Received" ? "sage" : d.status === "Cancelled" ? "muted" : "gold"}>{d.status}</Badge>
                        </div>
                      </div>
                    </div>
                    <div className="text-sm">
                      <p className="font-medium">
                        {d.name}
                        {d.anonymous && <span className="ml-2 text-[10px] uppercase text-muted">(private)</span>}
                      </p>
                      {(d.mobile || d.city) && <p className="text-xs text-muted">{[d.mobile, d.city].filter(Boolean).join(" · ")}</p>}
                    </div>
                    <p className="text-xs text-muted">
                      {d.purpose} · {d.mode}
                      {d.receivedAt ? ` · received ${fmtD(d.receivedAt)}` : ""}
                    </p>
                    {d.esaal && <p className="text-xs text-muted">Esaal-e-Sawab: {d.esaal}</p>}
                    {d.status === "Awaiting Payment" && (
                      <div className="flex gap-2 pt-1">
                        <Btn size="sm" className="flex-1" onClick={() => setRec(d)}>
                          Mark received
                        </Btn>
                        <Btn size="sm" variant="line" className="flex-1" onClick={() => markDonation(d.no, { status: "Cancelled" }, who, `Donation pledge ${d.no} cancelled`)}>
                          Cancel
                        </Btn>
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="hidden sm:block">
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
              </div>
              </>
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

      {adding && <AddDonationForm who={who} onClose={() => setAdding(false)} />}
      {rec && <ReceiveForm d={rec} who={who} onClose={() => setRec(null)} />}
    </div>
  );
}
