import { useMemo, useState } from "react";
import { fmtD, money, ymd, useDb, type AdminPage, type PageProps } from "./db";
import { Badge, Btn, Empty, Panel, Seg, Stat, TableWrap, td, th, type Tone } from "./ui";
import { DateInput } from "../DateInput";

type Hit = {
  key: string;
  type: string;
  title: string;
  sub: string;
  ref: string;
  date: string;
  status: string;
  tone: Tone;
  amount?: number;
  page: AdminPage;
};

const TYPES = [
  { id: "all", label: "Everything" },
  { id: "Student", label: "Students" },
  { id: "Application", label: "Applications" },
  { id: "Teacher", label: "Staff" },
  { id: "Donation", label: "Donations" },
  { id: "Box request", label: "Sadqa requests" },
  { id: "Sadqa box", label: "Sadqa boxes" },
];

const lc = (...p: (string | number | undefined)[]) => p.filter((x) => x !== undefined && x !== "").join(" ").toLowerCase();
const toneOf = (st: string): Tone =>
  ["Active", "Approved", "Received"].includes(st) ? "sage" : ["Declined", "Lost", "Cancelled", "Released", "Returned", "Inactive"].includes(st) ? "clay" : "gold";

export default function Find({ go, query }: PageProps) {
  const s = useDb();
  const [q, setQ] = useState(query ?? "");
  const [type, setType] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const ql = q.trim().toLowerCase();
  const active = !!ql || type !== "all" || !!from || !!to;

  const { hits, donations, boxSum, counts } = useMemo(() => {
    const ok = (hay: string) => !ql || hay.includes(ql);
    const inDate = (d: string) => (!from || d >= from) && (!to || d <= to);
    const all: Hit[] = [];

    s.students.forEach((x) => {
      if (ok(lc(x.id, x.name, x.fatherName, x.mobile, x.program, x.appNo)) && inDate(x.joinedAt))
        all.push({ key: `st-${x.id}`, type: "Student", title: x.name, sub: `${x.program} · father ${x.fatherName || "—"} · ${x.mobile || "no mobile"}`, ref: x.id, date: x.joinedAt, status: x.status, tone: toneOf(x.status), page: "students" });
    });
    s.apps.forEach((a) => {
      const d = ymd(new Date(a.submittedAt));
      if (ok(lc(a.appNo, a.student.fullName, a.father.fullName, a.mother.fullName, a.student.contact, a.father.mobile, a.program)) && inDate(d))
        all.push({ key: `ap-${a.appNo}`, type: "Application", title: a.student.fullName, sub: `${a.program} · father ${a.father.fullName} · ${a.student.contact}`, ref: a.appNo, date: d, status: a.status, tone: toneOf(a.status === "Under Review" ? "x" : a.status), page: "applications" });
    });
    s.teachers.forEach((x) => {
      if (ok(lc(x.name, x.username, x.mobile, x.subject, x.qualification)) && inDate(x.joinedAt))
        all.push({ key: `tc-${x.id}`, type: "Teacher", title: x.name, sub: `${x.subject || "—"} · ${x.mobile || "no mobile"}`, ref: x.username, date: x.joinedAt, status: x.status, tone: toneOf(x.status), page: "teachers" });
    });

    const dons = s.donations.filter((d) => ok(lc(d.no, d.name, d.mobile, d.city, d.purpose, d.esaal)) && inDate(d.receivedAt || ymd(new Date(d.createdAt))));
    dons.forEach((d) =>
      all.push({ key: `dn-${d.no}`, type: "Donation", title: d.name, sub: `${d.purpose} · ${d.mode} · ${d.mobile}`, ref: d.no, date: d.receivedAt || ymd(new Date(d.createdAt)), status: d.status, tone: d.status === "Received" ? "sage" : d.status === "Cancelled" ? "clay" : "gold", amount: d.receivedAmount ?? d.amount, page: "donations" })
    );

    s.requests.forEach((r) => {
      const d = ymd(new Date(r.createdAt));
      if (ok(lc(r.no, r.name, r.mobile, r.city, r.placeName, r.address)) && inDate(d))
        all.push({ key: `rq-${r.no}`, type: "Box request", title: r.name, sub: `${r.locationType} · ${r.city} · ${r.boxes} box(es) · ${r.mobile}`, ref: r.no, date: d, status: r.status === "Request Received" ? "To review" : r.status, tone: toneOf(r.status === "Request Received" ? "x" : r.status), page: "boxes" });
    });

    const boxHits = s.boxes.filter((b) => ok(lc(b.serial, b.holderName, b.mobile, b.place, b.area, b.address, b.requestNo)) && inDate(b.issuedOn));
    boxHits.forEach((b) => {
      const tot = s.collections.filter((c) => c.boxId === b.id).reduce((a, c) => a + c.amount, 0);
      all.push({ key: `bx-${b.id}`, type: "Sadqa box", title: b.holderName, sub: `${b.place} · ${b.address || "—"} · ${b.mobile}`, ref: b.serial, date: b.issuedOn, status: b.status, tone: toneOf(b.status), amount: tot, page: "boxes" });
    });

    const filtered = all.filter((h) => type === "all" || h.type === type).sort((a, b) => b.date.localeCompare(a.date));
    const counts: Record<string, number> = {};
    all.forEach((h) => (counts[h.type] = (counts[h.type] ?? 0) + 1));
    const boxSum = boxHits.reduce((a, b) => a + s.collections.filter((c) => c.boxId === b.id).reduce((x, c) => x + c.amount, 0), 0);
    return { hits: filtered, donations: dons, boxSum, counts };
  }, [s, ql, type, from, to]);

  const receivedSum = donations.filter((d) => d.status === "Received").reduce((a, d) => a + (d.receivedAmount ?? d.amount), 0);
  const pendingSum = donations.filter((d) => d.status === "Awaiting Payment").reduce((a, d) => a + d.amount, 0);
  const showMoney = type === "all" || type === "Donation" || type === "Sadqa box";

  return (
    <div className="space-y-6">
      <Panel title="Find anything" sub="Search by name, mobile, application / student / receipt / serial number — across students, staff, donations and Sadqa boxes.">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              autoFocus
              className="field !w-full sm:!flex-1"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="e.g. Ahmed · 9876543210 · DRLM-2026-000123 · DON-2026-000001 · BX-001 · STU-2026-003"
            />
            {active && (
              <Btn
                variant="line"
                onClick={() => {
                  setQ("");
                  setType("all");
                  setFrom("");
                  setTo("");
                }}
              >
                Clear
              </Btn>
            )}
          </div>
          <Seg value={type} onChange={setType} items={TYPES.map((x) => ({ ...x, count: x.id !== "all" && active ? counts[x.id] : undefined }))} />
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="text-[11px] uppercase tracking-[0.16em]">Date</span>
            <DateInput className="field !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span>to</span>
            <DateInput className="field !w-auto" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
            <span className="text-xs">(joined / submitted / pledged / issued date)</span>
          </div>
        </div>
      </Panel>

      {active && showMoney && (donations.length > 0 || boxSum > 0) && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Donations received" value={money(receivedSum)} sub={`${donations.filter((d) => d.status === "Received").length} matching`} />
          <Stat label="Pledged, not received" value={money(pendingSum)} tone="gold" />
          <Stat label="Sadqa box collections" value={money(boxSum)} sub="for the matching boxes" />
          <Stat label="Total collection" value={money(receivedSum + boxSum)} sub="for this search" tone="gold" />
        </div>
      )}

      <Panel title={active ? `${hits.length} result${hits.length === 1 ? "" : "s"}` : "Results"} flush>
        {!active ? (
          <div className="p-6">
            <p className="text-sm leading-7 text-muted">Type a name or number above to search. Quick counts of what is in the portal:</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Stat label="Students" value={s.students.length} onClick={() => setType("Student")} />
              <Stat label="Applications" value={s.apps.length} onClick={() => setType("Application")} />
              <Stat label="Staff" value={s.teachers.length} onClick={() => setType("Teacher")} />
              <Stat label="Donations" value={s.donations.length} onClick={() => setType("Donation")} />
              <Stat label="Sadqa requests" value={s.requests.length} onClick={() => setType("Box request")} />
              <Stat label="Sadqa boxes" value={s.boxes.length} onClick={() => setType("Sadqa box")} />
            </div>
          </div>
        ) : hits.length === 0 ? (
          <Empty text="Nothing matches this search. Try a shorter name, a mobile number, or clear the date filter." />
        ) : (
          <TableWrap min={900}>
            <thead>
              <tr>
                <th className={th}>Type</th>
                <th className={th}>Name</th>
                <th className={th}>Number</th>
                <th className={th}>Date</th>
                <th className={th}>Status</th>
                <th className={`${th} text-right`}>Amount</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {hits.slice(0, 200).map((h) => (
                <tr key={h.key} className="transition hover:bg-cream/50">
                  <td className={td}>
                    <Badge tone="muted">{h.type}</Badge>
                  </td>
                  <td className={td}>
                    <p className="font-medium">{h.title}</p>
                    <p className="max-w-[340px] truncate text-xs text-muted">{h.sub}</p>
                  </td>
                  <td className={`${td} text-xs`}>{h.ref}</td>
                  <td className={`${td} whitespace-nowrap text-muted`}>{fmtD(h.date)}</td>
                  <td className={td}>
                    <Badge tone={h.tone}>{h.status}</Badge>
                  </td>
                  <td className={`${td} text-right font-medium`}>{h.amount !== undefined ? money(h.amount) : "—"}</td>
                  <td className={`${td} text-right`}>
                    <Btn size="sm" variant="line" onClick={() => go(h.page)}>
                      Open
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
        {hits.length > 200 && <p className="border-t border-line px-5 py-3 text-xs text-muted">Showing the first 200 results — refine your search to narrow down.</p>}
      </Panel>
    </div>
  );
}
