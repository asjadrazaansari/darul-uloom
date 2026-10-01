import { useState } from "react";
import type { SadqaRequest } from "../forms/store";
import { Field, Toggle } from "../forms/ui";
import {
  decideRequest,
  fmtD,
  fmtDT,
  money,
  saveBox,
  todayStr,
  uid,
  update,
  useDb,
  type PageProps,
  type SadqaBox,
} from "./db";
import { Badge, Btn, Empty, KV, Modal, Panel, Seg, Stat, TableWrap, td, th, toast, type Tone } from "./ui";

const tone = (s: string): Tone => (s === "Approved" ? "sage" : s === "Declined" ? "clay" : "gold");

function RequestDetail({ r, who, onClose }: { r: SadqaRequest; who: string; onClose: () => void }) {
  const [remarks, setRemarks] = useState(r.remarks ?? "");
  const decide = (status: string) => {
    if (status === "Declined" && !remarks.trim()) return toast("Please write a reason in remarks before declining", "warn");
    decideRequest(r.no, status, remarks.trim(), who);
    toast(status === "Approved" ? `Approved — ${r.boxes} box(es) added to the register` : `Request marked as ${status}`);
    onClose();
  };
  return (
    <Modal
      wide
      title={`${r.no} · ${r.name}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Close</Btn>
          {r.status !== "Request Received" && <Btn variant="line" onClick={() => decide("Request Received")}>Move back to review</Btn>}
          {r.status !== "Declined" && <Btn variant="danger" onClick={() => decide("Declined")}>Decline</Btn>}
          {r.status !== "Approved" && <Btn onClick={() => decide("Approved")}>Approve &amp; allot {r.boxes} box{r.boxes > 1 ? "es" : ""}</Btn>}
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <Badge tone={tone(r.status)}>{r.status}</Badge>
          <span className="text-sm text-muted">Submitted {fmtDT(r.createdAt)}</span>
        </div>
        <KV rows={[["Name", r.name], ["Mobile", r.mobile], ["Email", r.email], ["Best time to call", r.contactTime], ["Location type", r.locationType], ["Place name", r.placeName], ["Address", `${r.address}${r.area ? `, ${r.area}` : ""}`], ["City / PIN", `${r.city} – ${r.pin}`], ["Boxes requested", String(r.boxes)], ["Collection", r.frequency], ["Applicant's remarks", r.note]]} />
        <label className="block text-[11px] uppercase tracking-[0.16em] text-muted">
          Office remarks (visible on the request status page)
          <textarea className="field mt-2 resize-y" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Representative will visit on Friday. / Reason for decline…" />
        </label>
      </div>
    </Modal>
  );
}

function BoxForm({ init, who, onClose }: { init: SadqaBox | null; who: string; onClose: () => void }) {
  const [f, setF] = useState({
    holderName: init?.holderName ?? "", mobile: init?.mobile ?? "", place: init?.place ?? "Home", address: init?.address ?? "", issuedOn: init?.issuedOn ?? todayStr(),
    frequency: init?.frequency ?? "Every month", status: init?.status ?? "Active", notes: init?.notes ?? "", serial: init?.serial ?? "",
  });
  const save = () => {
    if (!f.holderName.trim()) return toast("Enter the holder's name", "warn");
    saveBox({ id: init?.id, serial: f.serial.trim() || undefined, requestNo: init?.requestNo ?? "", holderName: f.holderName.trim(), mobile: f.mobile, place: f.place, address: f.address.trim(), issuedOn: f.issuedOn, frequency: f.frequency, status: f.status as SadqaBox["status"], notes: f.notes.trim() }, who);
    toast("Box saved");
    onClose();
  };
  return (
    <Modal title={init ? `Edit ${init.serial}` : "Add box to register"} wide onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save box</Btn></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Holder name" required><input className="field" value={f.holderName} onChange={(e) => setF({ ...f, holderName: e.target.value })} /></Field>
        <Field label="Mobile"><input className="field" inputMode="numeric" maxLength={10} value={f.mobile} onChange={(e) => setF({ ...f, mobile: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Place (home / shop / masjid)"><input className="field" value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} /></Field>
        <Field label="Serial no. (auto if empty)"><input className="field" value={f.serial} onChange={(e) => setF({ ...f, serial: e.target.value })} placeholder="SB-001" /></Field>
        <Field label="Address" className="sm:col-span-2"><input className="field" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="Issued on"><input type="date" className="field" value={f.issuedOn} onChange={(e) => setF({ ...f, issuedOn: e.target.value })} /></Field>
        <Field label="Collection schedule"><input className="field" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })} /></Field>
        <Field label="Status" group className="sm:col-span-2"><Toggle options={["Active", "Returned", "Lost"]} value={f.status} onChange={(v) => setF({ ...f, status: v as SadqaBox["status"] })} /></Field>
        <Field label="Notes" className="sm:col-span-2"><input className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

function CollectForm({ box, who, onClose }: { box: SadqaBox; who: string; onClose: () => void }) {
  const [f, setF] = useState({ date: todayStr(), amount: "", collectedBy: who, notes: "" });
  const save = () => {
    const amount = Number(f.amount.replace(/\D/g, "")) || 0;
    if (!amount) return toast("Enter the amount found in the box", "warn");
    update((c) => { c.collections.push({ id: uid("cl"), boxId: box.id, date: f.date, amount, collectedBy: f.collectedBy.trim() || who, notes: f.notes.trim() }); }, who, `Collected ${money(amount)} from ${box.serial} (${box.holderName})`);
    toast(`${money(amount)} recorded for ${box.serial}`);
    onClose();
  };
  return (
    <Modal title={`Record collection — ${box.serial}`} onClose={onClose} footer={<><Btn variant="line" onClick={onClose}>Cancel</Btn><Btn onClick={save}>Save collection</Btn></>}>
      <p className="mb-4 text-sm text-muted">{box.holderName} · {box.place} · {box.address || "—"}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date"><input type="date" className="field" value={f.date} max={todayStr()} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
        <Field label="Amount (₹)" required><input className="field" inputMode="numeric" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/\D/g, "") })} /></Field>
        <Field label="Collected by"><input className="field" value={f.collectedBy} onChange={(e) => setF({ ...f, collectedBy: e.target.value })} /></Field>
        <Field label="Notes"><input className="field" value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
      </div>
    </Modal>
  );
}

export default function Boxes({ who }: PageProps) {
  const s = useDb();
  const [tab, setTab] = useState("requests");
  const [rf, setRf] = useState("Request Received");
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<SadqaBox | null | "new">(null);
  const [collect, setCollect] = useState<SadqaBox | null>(null);
  const [boxFilter, setBoxFilter] = useState("all");
  const [cq, setCq] = useState("");
  const [cf, setCf] = useState("");
  const [ct, setCt] = useState("");
  const [rq, setRq] = useState("");

  const cnt = (st: string) => s.requests.filter((r) => r.status === st).length;
  const reqs = s.requests.filter((r) => rf === "All" || r.status === rf);
  const total = (id: string) => s.collections.filter((c) => c.boxId === id).reduce((a, c) => a + c.amount, 0);
  const grand = s.collections.reduce((a, c) => a + c.amount, 0);
  const ym = todayStr().slice(0, 7);
  const month = s.collections.filter((c) => c.date.startsWith(ym)).reduce((a, c) => a + c.amount, 0);
  const cql = cq.trim().toLowerCase();
  const cols = s.collections
    .filter((c) => {
      const b = s.boxes.find((x) => x.id === c.boxId);
      return (
        (boxFilter === "all" || c.boxId === boxFilter) &&
        (!cf || c.date >= cf) &&
        (!ct || c.date <= ct) &&
        (!cql || `${b?.holderName ?? ""} ${b?.serial ?? ""} ${b?.mobile ?? ""} ${c.collectedBy} ${c.notes}`.toLowerCase().includes(cql))
      );
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const holderMap = new Map<string, { name: string; serial: string; n: number; total: number }>();
  cols.forEach((c) => {
    const b = s.boxes.find((x) => x.id === c.boxId);
    const k = b ? `${b.holderName}|${b.serial}` : "unknown";
    const g = holderMap.get(k) ?? { name: b?.holderName ?? "Unknown", serial: b?.serial ?? "—", n: 0, total: 0 };
    g.n += 1;
    g.total += c.amount;
    holderMap.set(k, g);
  });
  const holderTotals = Array.from(holderMap.values()).sort((a, b) => b.total - a.total);
  const rql = rq.trim().toLowerCase();
  const boxesShown = s.boxes.filter((b) => !rql || `${b.serial} ${b.holderName} ${b.mobile} ${b.place} ${b.address}`.toLowerCase().includes(rql));
  const cur = s.requests.find((r) => r.no === open) ?? null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Requests to review" value={cnt("Request Received")} tone={cnt("Request Received") ? "gold" : "sage"} />
        <Stat label="Active boxes" value={s.boxes.filter((b) => b.status === "Active").length} sub={`${s.boxes.length} in register`} />
        <Stat label="Total collected" value={money(grand)} sub={`${s.collections.length} collections`} tone="gold" />
        <Stat label="Collected this month" value={money(month)} />
      </div>

      <Panel title="Sadqa Boxes" sub="Review requests, keep the box register and record every collection." flush>
        <div className="border-b border-line px-5 py-3">
          <Seg value={tab} onChange={setTab} items={[{ id: "requests", label: "Requests", count: cnt("Request Received") }, { id: "register", label: "Box register", count: s.boxes.length }, { id: "collections", label: "Collections", count: s.collections.length }]} />
        </div>

        {tab === "requests" && (
          <div>
            <div className="border-b border-line bg-cream/50 px-5 py-3">
              <Seg value={rf} onChange={setRf} items={[{ id: "Request Received", label: "To review", count: cnt("Request Received") }, { id: "Approved", label: "Approved", count: cnt("Approved") }, { id: "Declined", label: "Declined", count: cnt("Declined") }, { id: "All", label: "All", count: s.requests.length }]} />
            </div>
            {reqs.length === 0 ? <Empty text={s.requests.length ? "No requests in this list." : "No requests yet. They appear here when someone submits the Sadqa Box form on the website."} /> : (
              <TableWrap min={760}>
                <thead><tr><th className={th}>Request</th><th className={th}>Requester</th><th className={th}>Place</th><th className={th}>Boxes</th><th className={th}>Submitted</th><th className={th}>Status</th><th className={th} /></tr></thead>
                <tbody>
                  {reqs.map((r) => (
                    <tr key={r.no} className="transition hover:bg-cream/50">
                      <td className={`${td} font-medium`}>{r.no}</td>
                      <td className={td}><p className="font-medium">{r.name}</p><p className="text-xs text-muted">{r.mobile}</p></td>
                      <td className={td}>{r.locationType} · {r.city}</td><td className={td}>{r.boxes}</td><td className={`${td} text-muted`}>{fmtD(r.createdAt)}</td>
                      <td className={td}><Badge tone={tone(r.status)}>{r.status}</Badge></td>
                      <td className={`${td} text-right`}><Btn size="sm" variant={r.status === "Request Received" ? "solid" : "line"} onClick={() => setOpen(r.no)}>{r.status === "Request Received" ? "Review" : "View"}</Btn></td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}

        {tab === "register" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/50 px-5 py-3">
              <input className="field !w-full sm:!w-72" value={rq} onChange={(e) => setRq(e.target.value)} placeholder="Find by holder name, serial, mobile, place…" />
              <Btn onClick={() => setForm("new")}>+ Add box</Btn>
            </div>
            {s.boxes.length === 0 ? <Empty text="The register is empty. Approving a request adds its boxes here automatically." /> : (
              <TableWrap min={880}>
                <thead><tr><th className={th}>Serial</th><th className={th}>Holder</th><th className={th}>Place</th><th className={th}>Issued</th><th className={th}>Collected</th><th className={th}>Last</th><th className={th}>Status</th><th className={th} /></tr></thead>
                <tbody>
                  {boxesShown.map((b) => {
                    const last = s.collections.filter((c) => c.boxId === b.id).sort((x, y) => y.date.localeCompare(x.date))[0];
                    return (
                      <tr key={b.id} className="transition hover:bg-cream/50">
                        <td className={`${td} font-medium`}>{b.serial}</td>
                        <td className={td}><p className="font-medium">{b.holderName}</p><p className="text-xs text-muted">{b.mobile}</p></td>
                        <td className={td}>{b.place}<p className="max-w-[200px] truncate text-xs text-muted">{b.address}</p></td>
                        <td className={td}>{fmtD(b.issuedOn)}</td><td className={`${td} font-medium`}>{money(total(b.id))}</td>
                        <td className={`${td} text-muted`}>{last ? fmtD(last.date) : "—"}</td>
                        <td className={td}><Badge tone={b.status === "Active" ? "sage" : b.status === "Lost" ? "clay" : "muted"}>{b.status}</Badge></td>
                        <td className={`${td} text-right`}><div className="flex justify-end gap-2">
                          {b.status === "Active" && <Btn size="sm" onClick={() => setCollect(b)}>Collect</Btn>}
                          <Btn size="sm" variant="line" onClick={() => setForm(b)}>Edit</Btn>
                        </div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}

        {tab === "collections" && (
          <div>
            <div className="flex flex-wrap items-center gap-2 border-b border-line bg-cream/50 px-5 py-3">
              <input className="field !w-full sm:!w-56" value={cq} onChange={(e) => setCq(e.target.value)} placeholder="Holder name, serial…" />
              <select className="field !w-auto" value={boxFilter} onChange={(e) => setBoxFilter(e.target.value)}>
                <option value="all">All boxes</option>
                {s.boxes.map((b) => <option key={b.id} value={b.id}>{b.serial} — {b.holderName}</option>)}
              </select>
              <input type="date" className="field !w-auto" value={cf} onChange={(e) => setCf(e.target.value)} />
              <span className="text-muted">to</span>
              <input type="date" className="field !w-auto" value={ct} min={cf} onChange={(e) => setCt(e.target.value)} />
              {(cq || cf || ct || boxFilter !== "all") && (
                <Btn size="sm" variant="line" onClick={() => { setCq(""); setCf(""); setCt(""); setBoxFilter("all"); }}>Clear</Btn>
              )}
              <p className="ml-auto text-sm text-muted">Total shown: <span className="font-display text-xl text-sage-deep">{money(cols.reduce((a, c) => a + c.amount, 0))}</span></p>
            </div>
            {holderTotals.length > 0 && (
              <div className="border-b border-line">
                <p className="px-5 pt-4 eyebrow">Holder-wise total (for the filter above)</p>
                <div className="flex flex-wrap gap-2 px-5 pb-4 pt-3">
                  {holderTotals.map((h) => (
                    <div key={h.name + h.serial} className="border border-line bg-paper px-3 py-2 text-sm">
                      <p className="font-medium text-ink">{h.name} <span className="text-xs text-muted">{h.serial}</span></p>
                      <p className="text-xs text-muted">{h.n} collection{h.n > 1 ? "s" : ""} · <span className="font-semibold text-sage-deep">{money(h.total)}</span></p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {cols.length === 0 ? <Empty text="No collections recorded yet. Use “Collect” in the Box register after opening a box." /> : (
              <TableWrap min={640}>
                <thead><tr><th className={th}>Date</th><th className={th}>Box</th><th className={th}>Holder</th><th className={th}>Amount</th><th className={th}>Collected by</th><th className={th}>Notes</th><th className={th} /></tr></thead>
                <tbody>
                  {cols.map((c) => { const b = s.boxes.find((x) => x.id === c.boxId); return (
                    <tr key={c.id}>
                      <td className={td}>{fmtD(c.date)}</td><td className={`${td} font-medium`}>{b?.serial ?? "—"}</td><td className={td}>{b?.holderName ?? "—"}</td>
                      <td className={`${td} font-medium`}>{money(c.amount)}</td><td className={td}>{c.collectedBy}</td><td className={`${td} text-muted`}>{c.notes || "—"}</td>
                      <td className={`${td} text-right`}><Btn size="sm" variant="ghost" onClick={() => window.confirm("Delete this collection entry?") && update((x) => { x.collections = x.collections.filter((y) => y.id !== c.id); }, who, "Deleted a collection entry")}>Delete</Btn></td>
                    </tr>); })}
                </tbody>
              </TableWrap>
            )}
          </div>
        )}
      </Panel>

      {cur && <RequestDetail key={cur.no} r={cur} who={who} onClose={() => setOpen(null)} />}
      {form && <BoxForm key={form === "new" ? "n" : form.id} init={form === "new" ? null : form} who={who} onClose={() => setForm(null)} />}
      {collect && <CollectForm box={collect} who={who} onClose={() => setCollect(null)} />}
    </div>
  );
}
