import { useEffect } from "react";
import {
  activeStudents,
  buildAlerts,
  fmtDT,
  hostelStudents,
  leaveCovers,
  loadDemoData,
  money,
  monthLabel,
  monthTotals,
  payable,
  salaryRec,
  teacherOnLeave,
  todayStr,
  useDb,
  type PageProps,
} from "./db";
import { Badge, Btn, Empty, Panel, Stat, toast } from "./ui";
import { buildTx, sumTx } from "./ledger";
import { loadSupportStaff, supportPaidIn, useSupportStaff } from "./supportStore";
import { SERVER } from "../api/client";
import { dayCounts } from "./attendanceStore";

const LEVEL = { high: "clay", medium: "gold", info: "muted" } as const;
const LABEL = { high: "Urgent", medium: "Attention", info: "Info" } as const;

export default function Dashboard({ who, go }: PageProps) {
  const s = useDb();
  const { staff: support } = useSupportStaff();
  useEffect(() => {
    void loadSupportStaff(); // non-teaching staff salary is part of the expenses
  }, []);
  const t = todayStr();
  const ym = t.slice(0, 7);
  const act = activeStudents(s);
  const hostel = hostelStudents(s);
  const cap = s.rooms.reduce((a, r) => a + r.capacity, 0);
  const pendApps = s.apps.filter((a) => a.status === "Under Review").length;
  const pendReq = s.requests.filter((r) => r.status === "Request Received").length;
  const activeBoxes = s.boxes.filter((b) => b.status === "Active").length;
  const pendBills = s.bills.filter((b) => b.status === "Pending");
  const openMaint = s.maint.filter((m) => m.status !== "Done").length;
  const alerts = buildAlerts(s);
  const totals = monthTotals(s, ym, supportPaidIn(support, ym));
  const todayMess = s.mess.filter((m) => m.date === t);
  const messEst = todayMess.reduce((a, m) => a + (m.actualCost || m.estCost), 0);

  const att = dayCounts(s.attendance, t, act.map((x) => x.id));
  const marked = att.P + att.A + att.L;

  // the "load sample data" offer only makes sense in demo mode — never push sample rows into a real server
  const empty = !SERVER && !s.students.length && !s.teachers.length && !s.rooms.length;

  const tx = buildTx(s, support);
  const inAll = sumTx(tx.filter((x) => x.kind === "in"));
  const outAll = sumTx(tx.filter((x) => x.kind === "out"));
  const inMonth = sumTx(tx.filter((x) => x.kind === "in" && x.date.startsWith(ym)));
  const outMonth = sumTx(tx.filter((x) => x.kind === "out" && x.date.startsWith(ym)));
  const inYear = sumTx(tx.filter((x) => x.kind === "in" && x.date.startsWith(t.slice(0, 4))));
  const outYear = sumTx(tx.filter((x) => x.kind === "out" && x.date.startsWith(t.slice(0, 4))));

  const pendLeave = s.teacherLeaves.filter((l) => l.status === "Pending").length;
  const studOnLeave = act.filter((st) => leaveCovers(s.leaves, st.id, t)).length;
  const tOnLeave = s.teachers.filter((tc) => tc.status === "Active" && teacherOnLeave(s, tc.id, t)).length;
  const salDue = s.teachers.filter((tc) => tc.status === "Active" && (tc.salary || 0) > 0 && !salaryRec(s, tc.id, ym));
  const staffDue = support.filter((x) => x.active && !x.temporary && x.salary > 0 && !x.payments.some((p) => p.forMonth === ym));
  const salDueAmt = salDue.reduce((a, tc) => a + payable(s, tc, ym).net, 0) + staffDue.reduce((a, x) => a + x.salary, 0);

  return (
    <div className="space-y-4 sm:space-y-6">
      {empty && (
        <Panel title="Welcome to your portal">
          <Empty
            text="Nothing has been added yet. Approve an admission application to create students, add teachers and rooms — or load sample data to explore how everything works."
            action={
              <div className="flex flex-wrap justify-center gap-3">
                <Btn onClick={() => go("teachers", { add: true })}>Add a teacher</Btn>
                <Btn variant="line" onClick={() => go("hostel")}>Add hostel rooms</Btn>
                <Btn
                  variant="gold"
                  onClick={async () => {
                    await loadDemoData(who);
                    toast("Sample data loaded");
                  }}
                >
                  Load sample data
                </Btn>
              </div>
            }
          />
        </Panel>
      )}

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        <Stat label="Applications to review" value={pendApps} sub={`${s.apps.length} total received`} tone={pendApps ? "gold" : "sage"} onClick={() => go("applications")} />
        <Stat label="Active students" value={act.length} sub={`${s.students.length - act.length} released`} onClick={() => go("students")} />
        <Stat label="Hostel residents" value={hostel.length} sub={`${cap} beds · ${Math.max(0, cap - hostel.filter((x) => x.roomId).length)} vacant`} onClick={() => go("hostel")} />
        <Stat label="Teachers" value={s.teachers.filter((x) => x.status === "Active").length} sub={`${act.filter((x) => !x.teacherId).length} students unassigned`} onClick={() => go("teachers")} />
        <Stat label="Sadqa requests" value={pendReq} sub={`${activeBoxes} boxes active`} tone={pendReq ? "gold" : "sage"} onClick={() => go("boxes")} />
        <Stat label="Bills pending" value={pendBills.length} sub={money(pendBills.reduce((a, b) => a + b.amount, 0))} tone={pendBills.length ? "clay" : "sage"} onClick={() => go("finance")} />
        <Stat label="Open maintenance" value={openMaint} sub="repairs & tasks" tone={openMaint ? "gold" : "sage"} onClick={() => go("finance")} />
        <Stat label={`Spent · ${monthLabel(ym)}`} value={money(totals.total)} sub="bills + repairs + mess + salaries + other" tone="gold" onClick={() => go("finance")} />
        <Stat label="Teacher leave requests" value={pendLeave} sub={`${tOnLeave} teacher${tOnLeave === 1 ? "" : "s"} on leave today`} tone={pendLeave ? "gold" : "sage"} onClick={() => go("leaves")} />
        <Stat label="Students on leave today" value={studOnLeave} sub="given by teachers / admin" tone="gold" onClick={() => go("studentLeaves")} />
        <Stat label={`Salary due · ${monthLabel(ym)}`} value={money(salDueAmt)} sub={`teachers ${salDue.length} · staff ${staffDue.length} unpaid`} tone={salDue.length + staffDue.length ? "clay" : "sage"} onClick={() => go("payroll")} />
        <Stat label="Salary paid this month" value={money(totals.salary + totals.staffSalary)} sub={`teachers ${money(totals.salary)} · staff ${money(totals.staffSalary)}`} onClick={() => go("payroll")} />
      </div>

      <Panel
        title="Collection & expenses"
        sub="Donations and Sadqa box money coming in — salary, bills, repairs and mess going out"
        action={<Btn size="sm" variant="line" onClick={() => go("reports")}>Open full report</Btn>}
        flush
      >
        <div className="grid gap-px bg-line sm:grid-cols-3">
          {(
            [
              ["This month", inMonth, outMonth],
              [`Year ${t.slice(0, 4)}`, inYear, outYear],
              ["Overall (all time)", inAll, outAll],
            ] as [string, number, number][]
          ).map(([label, i, o]) => (
            <div key={label} className="bg-paper p-4 sm:p-5">
              <p className="text-[10.5px] uppercase tracking-[0.18em] text-muted">{label}</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-sage">Collection</p>
                  <p className="font-display text-xl text-sage-deep sm:text-2xl">{money(i)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-[0.14em] text-[#9a5a3a]">Expenses</p>
                  <p className="font-display text-xl text-[#9a5a3a] sm:text-2xl">{money(o)}</p>
                </div>
              </div>
              <p className="mt-3 border-t border-line pt-2 text-xs text-muted">
                {i >= o ? "Surplus" : "Deficit"}: <span className={`font-semibold ${i >= o ? "text-sage-deep" : "text-[#9a5a3a]"}`}>{money(Math.abs(i - o))}</span>
              </p>
            </div>
          ))}
        </div>
      </Panel>

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-[1.25fr_1fr]">
        <Panel title="Alerts & reminders" sub="Things that need your attention" flush>
          {alerts.length === 0 ? (
            <Empty text="All clear — nothing needs attention right now." />
          ) : (
            <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
              {alerts.map((a, i) => (
                <li key={i}>
                  <button onClick={() => go(a.page)} className="flex w-full items-start gap-2.5 px-4 py-3 text-left sm:gap-3 sm:px-5 transition hover:bg-cream/70">
                    <Badge tone={LEVEL[a.level]}>{LABEL[a.level]}</Badge>
                    <span className="flex-1 text-sm leading-6 text-ink">{a.text}</span>
                    <span className="hidden text-xs text-sage-deep sm:inline">Open →</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-4 sm:space-y-6">
          <Panel
            title="Today's mess menu"
            sub={`${hostel.length} hostel students`}
            action={<Btn size="sm" variant="line" onClick={() => go("mess")}>Manage</Btn>}
            flush
          >
            {todayMess.length === 0 ? (
              <Empty text="No menu has been set for today." action={<Btn size="sm" onClick={() => go("mess")}>Set today's menu</Btn>} />
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {todayMess.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                      <div>
                        <p className="text-[10px] uppercase tracking-[0.16em] text-gold">{m.meal}</p>
                        <p className="text-sm text-ink">{m.dish}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-xl text-ink">{money(m.actualCost || m.estCost)}</p>
                        <Badge tone={m.status === "Cooked" ? "sage" : "muted"}>{m.status}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex items-center justify-between border-t border-line bg-cream px-4 py-3 text-sm sm:px-5">
                  <span className="text-muted">Total for today</span>
                  <span className="font-display text-2xl text-sage-deep">{money(messEst)}</span>
                </div>
              </>
            )}
          </Panel>

          <Panel title="Today's attendance" sub="Across all teachers" action={<Btn size="sm" variant="line" onClick={() => go("attendance")}>Details</Btn>}>
            <div className="grid grid-cols-4 gap-px bg-line text-center">
              {[
                ["Present", att.P, "text-sage-deep"],
                ["Absent", att.A, "text-[#9a5a3a]"],
                ["Leave", att.L, "text-[#8a6a3b]"],
                ["Not marked", Math.max(0, act.length - marked), "text-muted"],
              ].map(([k, v, c]) => (
                <div key={String(k)} className="bg-paper px-2 py-3">
                  <p className={`font-display text-2xl sm:text-3xl ${c}`}>{v}</p>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-muted">{k}</p>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>

      <Panel title="Recent activity" sub="Everything done by admin and teachers" flush>
        {s.log.length === 0 ? (
          <Empty text="Activity will appear here as you and the teachers use the portal." />
        ) : (
          <ul className="max-h-72 divide-y divide-line overflow-y-auto">
            {s.log.slice(0, 15).map((l, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-2.5 text-sm sm:px-5">
                <span className="w-full shrink-0 text-xs text-muted sm:w-36">{fmtDT(l.at)}</span>
                <Badge tone={l.who === "Admin" ? "sage" : "gold"}>{l.who}</Badge>
                <span className="text-ink">{l.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
