import { useEffect, useState } from "react";
import { Logo } from "../logos";
import { ORG } from "../content";
import Login from "./Login";
import TeacherApp from "./TeacherApp";
import Dashboard from "./Dashboard";
import Applications from "./Applications";
import Students from "./Students";
import Hostel from "./Hostel";
import Teachers from "./Teachers";
import AdminAttendance from "./Attendance";
import Mess from "./Mess";
import Finance from "./Finance";
import Boxes from "./Boxes";
import Donations from "./Donations";
import Settings from "./Settings";
import Assign from "./Assign";
import { StudentLeavePage, TeacherLeavePage } from "./Leaves";
import Payroll from "./Payroll";
import Reports from "./Reports";
import Find from "./Find";
import { Icon } from "./icons";
import { getSession, setSession, useDb, type AdminPage, type Session } from "./db";
import ServerGate from "./ServerGate";

const NAVS: { id: AdminPage; label: string; group: string }[] = [
  { id: "dashboard", label: "Dashboard", group: "Overview" },
  { id: "search", label: "Find anything", group: "Overview" },
  { id: "reports", label: "Collection & Expenses", group: "Overview" },

  { id: "applications", label: "Applications", group: "Admissions" },
  { id: "students", label: "Students", group: "Admissions" },

  { id: "hostel", label: "Hostel Rooms", group: "Campus" },
  { id: "mess", label: "Mess / Kitchen", group: "Campus" },

  { id: "teachers", label: "Staff / Teachers", group: "Staff" },
  { id: "assign", label: "Student Assignment", group: "Staff" },
  { id: "attendance", label: "Attendance", group: "Staff" },

  { id: "leaves", label: "Teacher Leave", group: "Leave" },
  { id: "studentLeaves", label: "Student Leave", group: "Leave" },

  { id: "donations", label: "Donations", group: "Collection" },
  { id: "boxes", label: "Sadqa Boxes", group: "Collection" },

  { id: "payroll", label: "Teacher Salary", group: "Expenses" },
  { id: "finance", label: "Bills & Maintenance", group: "Expenses" },

  { id: "settings", label: "Settings", group: "System" },
];

function AdminShell({ onLogout }: { onLogout: () => void }) {
  const s = useDb();
  const [page, setPage] = useState<AdminPage>("dashboard");
  const [expanded, setExpanded] = useState(() => window.innerWidth >= 1024);
  const [autoAdd, setAutoAdd] = useState(false);
  const [qry, setQry] = useState("");
  const [hq, setHq] = useState("");
  const [searchKey, setSearchKey] = useState(0);
  const [addTick, setAddTick] = useState(0);

  const badge: Partial<Record<AdminPage, number>> = {
    applications: s.apps.filter((a) => a.status === "Under Review").length,
    boxes: s.requests.filter((r) => r.status === "Request Received").length,
    donations: s.donations.filter((d) => d.status === "Awaiting Payment").length,
    leaves: s.teacherLeaves.filter((l) => l.status === "Pending").length,
    assign: s.students.filter((x) => x.status === "Active" && !x.teacherId).length,
  };

  const go = (p: AdminPage, opts?: { add?: boolean }) => {
    setPage(p);
    setAutoAdd(!!opts?.add);
    if (opts?.add) setAddTick((k) => k + 1);
    if (window.innerWidth < 1024) setExpanded(false);
    window.scrollTo({ top: 0 });
  };

  const runSearch = () => {
    setQry(hq.trim());
    setSearchKey((k) => k + 1);
    go("search");
  };

  const pp = { who: "Admin", go, autoAdd, query: qry };
  const current = NAVS.find((n) => n.id === page);
  const groups = Array.from(new Set(NAVS.map((n) => n.group)));

  return (
    <div className="flex min-h-screen bg-cream">
      {/* keeps the layout steady while the menu opens over the page on small screens */}
      {expanded && <div className="w-[64px] shrink-0 lg:hidden" />}
      {expanded && <div className="fixed inset-0 z-[65] bg-cream/70 backdrop-blur-[2px] lg:hidden" onClick={() => setExpanded(false)} />}

      <aside
        className={`sticky top-0 h-screen shrink-0 overflow-y-auto overflow-x-hidden border-r border-line bg-paper transition-[width] duration-300 ${
          expanded ? "w-64 max-lg:fixed max-lg:left-0 max-lg:top-0 max-lg:z-[70] max-lg:shadow-[12px_0_40px_rgba(74,69,60,0.12)]" : "w-[64px]"
        }`}
      >
        <div className={`flex items-center border-b border-line py-3 ${expanded ? "gap-3 px-4" : "justify-center px-2"}`}>
          <Logo kind="darul" className={expanded ? "h-11 w-11 shrink-0" : "h-9 w-9 shrink-0"} />
          {expanded && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate font-display text-lg text-ink">Staff Portal</p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-sage">Admin</p>
            </div>
          )}
        </div>

        {/* quick add */}
        <div className={`border-b border-line ${expanded ? "grid grid-cols-2 gap-2 p-3" : "flex flex-col items-center gap-2 py-3"}`}>
          <button
            onClick={() => go("students", { add: true })}
            title="Add student"
            className={`inline-flex items-center justify-center gap-1.5 bg-sage text-paper transition hover:bg-sage-deep ${expanded ? "px-2 py-2 text-[10px] uppercase tracking-[0.12em]" : "h-9 w-9"}`}
          >
            <Icon name="plus" className="h-4 w-4" />
            {expanded && "Student"}
          </button>
          <button
            onClick={() => go("teachers", { add: true })}
            title="Add staff / teacher"
            className={`inline-flex items-center justify-center gap-1.5 bg-gold text-paper transition hover:bg-[#b39264] ${expanded ? "px-2 py-2 text-[10px] uppercase tracking-[0.12em]" : "h-9 w-9"}`}
          >
            <Icon name="plus" className="h-4 w-4" />
            {expanded && "Staff"}
          </button>
        </div>

        <nav className="py-3">
          {groups.map((g, gi) => (
            <div key={g} className="mb-3">
              {expanded ? (
                <p className="px-4 pb-1.5 pt-1 text-[10px] uppercase tracking-[0.24em] text-muted">{g}</p>
              ) : (
                gi > 0 && <div className="mx-4 mb-2 h-px bg-line" />
              )}
              {NAVS.filter((n) => n.group === g).map((n) => {
                const active = page === n.id;
                const b = badge[n.id];
                return (
                  <button
                    key={n.id}
                    onClick={() => go(n.id)}
                    title={n.label}
                    className={`relative flex w-full items-center py-2.5 text-left text-sm transition ${
                      expanded ? "gap-3 px-4" : "justify-center px-0"
                    } ${active ? "bg-sage text-paper" : "text-ink hover:bg-cream"}`}
                  >
                    <Icon name={n.id} className="h-[18px] w-[18px] shrink-0" />
                    {expanded && <span className="flex-1 truncate">{n.label}</span>}
                    {!!b &&
                      (expanded ? (
                        <span className={`px-1.5 py-0.5 text-[10px] font-semibold ${active ? "bg-paper/25 text-paper" : "bg-gold text-paper"}`}>{b}</span>
                      ) : (
                        <span className="absolute right-1 top-1 min-w-[15px] bg-gold px-1 text-center text-[9px] font-semibold leading-[15px] text-paper">{b}</span>
                      ))}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <button
          onClick={() => setExpanded((v) => !v)}
          className={`sticky bottom-0 flex w-full items-center gap-3 border-t border-line bg-paper py-3 text-[11px] uppercase tracking-[0.18em] text-muted transition hover:text-ink ${
            expanded ? "px-4" : "justify-center"
          }`}
          title={expanded ? "Collapse menu" : "Expand menu"}
        >
          <Icon name={expanded ? "chevL" : "chevR"} className="h-[18px] w-[18px]" />
          {expanded && "Collapse"}
        </button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-40 flex items-center gap-3 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-2xl leading-tight text-ink">{current?.label}</h1>
            <p className="hidden truncate text-[10px] uppercase tracking-[0.2em] text-muted sm:block">{current?.group} · {ORG.name}</p>
          </div>
          <form
            className="hidden items-center md:flex"
            onSubmit={(e) => {
              e.preventDefault();
              runSearch();
            }}
          >
            <input
              className="field !w-56 xl:!w-72"
              value={hq}
              onChange={(e) => setHq(e.target.value)}
              placeholder="Find name, mobile, number…"
            />
            <button className="border border-l-0 border-line bg-cream px-3 py-[0.8rem] text-muted transition hover:text-ink" aria-label="Search">
              <Icon name="search" className="h-4 w-4" />
            </button>
          </form>
          <button
            onClick={() => {
              window.location.hash = "";
            }}
            className="hidden border border-line px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-muted transition hover:border-gold lg:block"
          >
            View website
          </button>
          <button onClick={onLogout} className="bg-sage px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-paper transition hover:bg-sage-deep">
            Sign out
          </button>
        </header>

        <main key={page === "search" ? `search-${searchKey}` : `${page}-${autoAdd ? addTick : 0}`} className="tab-panel p-4 sm:p-6 lg:p-8">
          {page === "dashboard" && <Dashboard {...pp} />}
          {page === "search" && <Find {...pp} />}
          {page === "reports" && <Reports {...pp} />}
          {page === "applications" && <Applications {...pp} />}
          {page === "students" && <Students {...pp} />}
          {page === "hostel" && <Hostel {...pp} />}
          {page === "mess" && <Mess {...pp} />}
          {page === "teachers" && <Teachers {...pp} />}
          {page === "assign" && <Assign {...pp} />}
          {page === "attendance" && <AdminAttendance {...pp} />}
          {page === "leaves" && <TeacherLeavePage {...pp} />}
          {page === "studentLeaves" && <StudentLeavePage {...pp} />}
          {page === "donations" && <Donations {...pp} />}
          {page === "boxes" && <Boxes {...pp} />}
          {page === "payroll" && <Payroll {...pp} />}
          {page === "finance" && <Finance {...pp} />}
          {page === "settings" && <Settings {...pp} />}
        </main>
      </div>
    </div>
  );
}

export default function PortalApp({ mode }: { mode: "admin" | "teacher" }) {
  // #admin and #teacher are separate addresses: a session of the other role is never carried over
  const [session, setS] = useState<Session | null>(() => {
    const cur = getSession();
    return cur && cur.role === mode ? cur : null;
  });

  useEffect(() => {
    const cur = getSession();
    if (cur && cur.role !== mode) setSession(null);
  }, [mode]);

  useEffect(() => {
    const prev = document.title;
    document.title = `${mode === "admin" ? "Admin" : "Teacher"} Portal | Darul Uloom Razvia Lateefia Misbahul Uloom`;
    return () => {
      document.title = prev;
    };
  }, [mode]);

  const signOut = () => {
    setSession(null);
    setS(null);
  };

  // automatic sign-out after 30 minutes without any activity (protects a screen left open)
  useEffect(() => {
    if (!session) return undefined;
    const LIMIT = 30 * 60 * 1000;
    let timer = 0;
    const expire = () => {
      try {
        sessionStorage.setItem("drlm_idle", "1");
      } catch {
        /* ignore */
      }
      setSession(null);
      setS(null);
    };
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(expire, LIMIT);
    };
    reset();
    const events = ["mousemove", "keydown", "click", "touchstart", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [session]);

  return (
    <>
      {!session ? (
        <Login
          role={mode}
          onLogin={(x) => {
            setSession(x);
            setS(x);
          }}
        />
      ) : (
        <ServerGate session={session} onSignOut={signOut}>
          {session.role === "admin" ? <AdminShell onLogout={signOut} /> : <TeacherApp session={session} onLogout={signOut} />}
        </ServerGate>
      )}
    </>
  );
}
