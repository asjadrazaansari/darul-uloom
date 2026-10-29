import { useCallback, useEffect, useMemo, useState } from "react";
import { SERVER, api, errorText } from "../api/client";
import { Field } from "../forms/ui";
import { buildCsv, downloadText } from "./boxIO";
import { fmtD, money, todayStr, useDb, type PageProps } from "./db";
import { Badge, Btn, Empty, Modal, Panel, SearchBox, Seg, Stat, TableWrap, td, th, toast } from "./ui";

type Manual = { id: string; name: string; mobile: string };
type Gift = { date: string; amount: number };
type Donor = { name: string; mobile: string; count: number; total: number; gifts: Gift[] };
type Row = { key: string; name: string; mobile: string; source: "Donor" | "Manual" | "Both"; count: number; total: number; manualId: string; gifts: Gift[] };

const KEY = "drlm_contacts";
const localManual = (): Manual[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]") as Manual[];
  } catch {
    return [];
  }
};

/** same person = same last 10 digits (a donor may have typed +91 / 0 in front) */
const keyOf = (mobile: string, name: string) => {
  const d = mobile.replace(/\D/g, "");
  return d.length >= 10 ? d.slice(-10) : d || `n:${name.trim().toLowerCase()}`;
};

/** Contact list: donors (taken from received donations, automatically) + people added by hand. Export to CSV. */
export default function Contacts({ autoAdd }: PageProps) {
  const s = useDb();
  const [manual, setManual] = useState<Manual[]>([]);
  const [serverDonors, setServerDonors] = useState<Donor[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("all");
  const [sel, setSel] = useState<string[]>([]);
  const [editing, setEditing] = useState<Manual | "new" | null>(null);
  const [f, setF] = useState({ name: "", mobile: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [dup, setDup] = useState<Row | null>(null); // number already in the list -> shown instead of saving
  const [history, setHistory] = useState<Row | null>(null);

  const load = useCallback(async () => {
    if (!SERVER) {
      setManual(localManual());
      setLoading(false);
      return;
    }
    try {
      const [m, d] = await Promise.all([
        api<{ id: number; name: string; mobile: string }[]>("GET", "/api/admin/contacts"),
        api<{ name: string; mobile: string; count: number; total: number; gifts?: { date: string; amount: number }[] }[]>("GET", "/api/admin/contacts/donors"),
      ]);
      setManual(m.map((x) => ({ id: String(x.id), name: x.name, mobile: x.mobile })));
      setServerDonors(d.map((x) => ({ name: x.name, mobile: x.mobile, count: x.count, total: Number(x.total), gifts: (x.gifts ?? []).map((g) => ({ date: g.date, amount: Number(g.amount) })) })));
    } catch (e) {
      toast(errorText(e), "warn");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = useCallback(() => {
    setF({ name: "", mobile: "" });
    setErr("");
    setDup(null);
    setEditing("new");
  }, []);

  useEffect(() => {
    if (autoAdd) openNew();
  }, [autoAdd, openNew]);

  // donors: the server sends them grouped; in demo mode they are grouped here from the received donations
  const donors: Donor[] = useMemo(() => {
    if (SERVER) return serverDonors;
    const by = new Map<string, Donor>();
    [...s.donations]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .filter((d) => d.status === "Received" && d.mobile)
      .forEach((d) => {
        const k = keyOf(d.mobile, d.name);
        const amt = d.receivedAmount ?? d.amount;
        const gift: Gift = { date: (d.receivedAt ?? d.createdAt).slice(0, 10), amount: amt };
        const cur = by.get(k);
        if (cur) by.set(k, { ...cur, count: cur.count + 1, total: cur.total + amt, gifts: [...cur.gifts, gift] });
        else by.set(k, { name: d.name, mobile: d.mobile, count: 1, total: amt, gifts: [gift] });
      });
    return Array.from(by.values()).map((d) => ({ ...d, gifts: [...d.gifts].sort((a, b) => b.date.localeCompare(a.date)) }));
  }, [serverDonors, s.donations]);

  const rows: Row[] = useMemo(() => {
    const by = new Map<string, Row>();
    donors.forEach((d) => by.set(keyOf(d.mobile, d.name), { key: keyOf(d.mobile, d.name), name: d.name, mobile: d.mobile, source: "Donor", count: d.count, total: d.total, manualId: "", gifts: d.gifts }));
    manual.forEach((m) => {
      const k = keyOf(m.mobile, m.name);
      const d = by.get(k);
      // a number that is both a donor and added by hand shows once, with the name the office typed
      by.set(k, { key: k, name: m.name, mobile: m.mobile, source: d ? "Both" : "Manual", count: d?.count ?? 0, total: d?.total ?? 0, manualId: m.id, gifts: d?.gifts ?? [] });
    });
    return Array.from(by.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [donors, manual]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (tab === "donors" && r.source === "Manual") return false;
      if (tab === "manual" && r.source === "Donor") return false;
      return !t || r.name.toLowerCase().includes(t) || r.mobile.includes(t);
    });
  }, [rows, q, tab]);

  const nDonors = rows.filter((r) => r.source !== "Manual").length;
  const nManual = rows.filter((r) => r.source !== "Donor").length;
  const allSelected = shown.length > 0 && shown.every((r) => sel.includes(r.key));
  const toggle = (k: string) => setSel((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const selectedRows = rows.filter((r) => sel.includes(r.key));

  const exportCsv = (list: Row[], label: string) => {
    downloadText(
      `contacts-${label}-${todayStr()}.csv`,
      buildCsv([
        ["#", "Name", "Mobile", "Source", "Donations (times)", "Total donated (Rs)", "Donation dates & amounts"],
        ...list.map((r, i) => [i + 1, r.name, r.mobile, r.source === "Both" ? "Donor + Manual" : r.source, r.count || "", r.total || "", r.gifts.map((g) => `${fmtD(g.date)}: Rs ${Math.round(g.amount)}`).join(" | ")]),
      ])
    );
    toast(`${list.length} contact${list.length === 1 ? "" : "s"} exported`);
  };

  const save = async () => {
    const name = f.name.trim();
    if (!name) return setErr("Name is required");
    if (!/^\d{10}$/.test(f.mobile)) return setErr("Mobile number must be 10 digits");
    // same number already in the list (donor or manual)? show who it is instead of saving / overriding
    const exists = rows.find((r) => r.key === keyOf(f.mobile, name) && (editing === "new" || r.manualId !== (editing as Manual).id));
    if (exists) {
      setErr("");
      return setDup(exists);
    }
    setBusy(true);
    try {
      const isNew = editing === "new";
      if (SERVER) {
        if (isNew) await api("POST", "/api/admin/contacts", { name, mobile: f.mobile });
        else await api("PUT", `/api/admin/contacts/${(editing as Manual).id}`, { name, mobile: f.mobile });
      } else {
        const all = localManual();
        const rec: Manual = { id: isNew ? `ct-${Date.now()}` : (editing as Manual).id, name, mobile: f.mobile };
        localStorage.setItem(KEY, JSON.stringify(isNew ? [rec, ...all] : all.map((x) => (x.id === rec.id ? rec : x))));
      }
      toast(isNew ? "Contact added" : "Contact updated");
      setEditing(null);
      await load();
    } catch (e) {
      setErr(errorText(e));
    }
    setBusy(false);
  };

  const remove = async (r: Row) => {
    if (!window.confirm(`Delete the contact ${r.name}?`)) return;
    try {
      if (SERVER) await api("DELETE", `/api/admin/contacts/${r.manualId}`);
      else localStorage.setItem(KEY, JSON.stringify(localManual().filter((x) => x.id !== r.manualId)));
      setSel((p) => p.filter((x) => x !== r.key));
      toast("Contact deleted");
      await load();
    } catch (e) {
      toast(errorText(e), "warn");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <Stat label="All contacts" value={String(rows.length)} tone="sage" onClick={() => setTab("all")} />
        <Stat label="Donors" value={String(nDonors)} tone="gold" onClick={() => setTab("donors")} />
        <Stat label="Added manually" value={String(nManual)} tone="clay" onClick={() => setTab("manual")} />
      </div>

      <Panel
        title="Contact list"
        sub="Everyone whose donation was received appears here by itself. You can also add a name and number by hand."
        flush
        action={
          <div className="flex flex-wrap gap-2">
            <Btn variant="line" disabled={!selectedRows.length} onClick={() => exportCsv(selectedRows, "selected")}>Export selected ({selectedRows.length})</Btn>
            <Btn variant="line" disabled={!shown.length} onClick={() => exportCsv(shown, "all")}>Export all ({shown.length})</Btn>
            <Btn onClick={openNew}>+ Add contact</Btn>
          </div>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Seg
            value={tab}
            onChange={setTab}
            items={[
              { id: "all", label: "All", count: rows.length },
              { id: "donors", label: "Donors", count: nDonors },
              { id: "manual", label: "Manual", count: nManual },
            ]}
          />
          <SearchBox value={q} onChange={setQ} placeholder="Name or mobile…" />
        </div>

        {loading ? (
          <p className="px-5 py-10 text-center text-sm text-muted">Loading…</p>
        ) : rows.length === 0 ? (
          <Empty text="No contacts yet. Donors appear here once their donation is received." action={<Btn onClick={openNew}>+ Add contact</Btn>} />
        ) : shown.length === 0 ? (
          <Empty text="No contacts match this filter." />
        ) : (
          <TableWrap min={720}>
            <thead>
              <tr>
                <th className={`${th} w-10`}>
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-sage"
                    checked={allSelected}
                    aria-label="Select all"
                    onChange={() => setSel(allSelected ? sel.filter((k) => !shown.some((r) => r.key === k)) : Array.from(new Set([...sel, ...shown.map((r) => r.key)])))}
                  />
                </th>
                <th className={th}>Name</th>
                <th className={th}>Mobile</th>
                <th className={th}>Source</th>
                <th className={th}>Donated</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.key} className="transition hover:bg-cream/50">
                  <td className={td}>
                    <input type="checkbox" className="h-4 w-4 accent-sage" checked={sel.includes(r.key)} onChange={() => toggle(r.key)} aria-label={`Select ${r.name}`} />
                  </td>
                  <td className={`${td} font-medium`}>{r.name}</td>
                  <td className={td}>{r.mobile ? <a href={`tel:${r.mobile}`} className="text-sage-deep hover:underline">{r.mobile}</a> : "—"}</td>
                  <td className={td}>
                    <Badge tone={r.source === "Manual" ? "clay" : r.source === "Donor" ? "gold" : "sage"}>{r.source === "Both" ? "Donor + Manual" : r.source}</Badge>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>
                    {r.count ? (
                      <>
                        {money(r.total)}
                        <p className="text-xs text-muted">{r.count} time{r.count === 1 ? "" : "s"}{r.gifts[0] ? ` · last ${fmtD(r.gifts[0].date)}` : ""}</p>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className={`${td} whitespace-nowrap text-right`}>
                    {r.count > 0 && (
                      <>
                        <Btn size="sm" variant="line" onClick={() => setHistory(r)}>History</Btn>{" "}
                      </>
                    )}
                    {r.manualId && (
                      <>
                        <Btn size="sm" variant="line" onClick={() => { setF({ name: r.name, mobile: r.mobile }); setErr(""); setDup(null); setEditing({ id: r.manualId, name: r.name, mobile: r.mobile }); }}>Edit</Btn>{" "}
                        <Btn size="sm" variant="line" onClick={() => void remove(r)}>Delete</Btn>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      {history && (
        <Modal title={`Donations — ${history.name}`} onClose={() => setHistory(null)} footer={<Btn variant="line" onClick={() => setHistory(null)}>Close</Btn>}>
          <p className="mb-3 text-sm text-muted">
            {history.mobile} · donated {history.count} time{history.count === 1 ? "" : "s"} · total {money(history.total)}
          </p>
          <TableWrap min={320}>
            <thead>
              <tr>
                <th className={th}>#</th>
                <th className={th}>Date</th>
                <th className={th}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {history.gifts.map((g, i) => (
                <tr key={i}>
                  <td className={td}>{i + 1}</td>
                  <td className={td}>{fmtD(g.date)}</td>
                  <td className={`${td} font-medium`}>{money(g.amount)}</td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Modal>
      )}

      {editing && (
        <Modal
          title={editing === "new" ? "Add contact" : "Edit contact"}
          onClose={() => setEditing(null)}
          footer={
            <>
              <Btn variant="line" onClick={() => setEditing(null)}>Cancel</Btn>
              <Btn disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save contact"}</Btn>
            </>
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" required>
              <input className="field" maxLength={120} value={f.name} onChange={(e) => setF((p) => ({ ...p, name: e.target.value }))} />
            </Field>
            <Field label="Mobile number" required>
              <input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => { setDup(null); setF((p) => ({ ...p, mobile: e.target.value.replace(/\D/g, "") })); }} placeholder="10 digits" />
            </Field>
          </div>
          {dup && (
            <div className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-3 text-sm text-[#9a5a3a]">
              <p className="font-semibold">This number already exists — nothing was changed.</p>
              <p className="mt-1">
                {dup.name} · {dup.mobile} · {dup.source === "Both" ? "Donor + Manual" : dup.source}
              </p>
              {dup.count > 0 ? (
                <>
                  <p className="mt-1">
                    Donated {dup.count} time{dup.count === 1 ? "" : "s"} · total {money(dup.total)}
                  </p>
                  <ul className="mt-2 max-h-40 space-y-0.5 overflow-auto text-ink">
                    {dup.gifts.map((g, i) => (
                      <li key={i} className="flex justify-between gap-4">
                        <span>{fmtD(g.date)}</span>
                        <span className="font-medium">{money(g.amount)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="mt-1">Added by hand, no donation yet.</p>
              )}
            </div>
          )}
          {err && <p className="mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
        </Modal>
      )}
    </div>
  );
}
