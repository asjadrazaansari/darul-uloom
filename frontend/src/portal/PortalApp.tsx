import { leavePortal } from "../portalRoute";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Logo } from "../logos";
import { ORG } from "../content";
import Login from "./Login";
import TeacherApp from "./TeacherApp";
import Dashboard from "./Dashboard";
import Applications from "./Applications";
import Students from "./Students";
import Hostel from "./Hostel";
import Teachers from "./Teachers";
import SupportStaff from "./SupportStaff";
import AdminAttendance from "./Attendance";
import Mess from "./Mess";
import Finance from "./Finance";
import Boxes from "./Boxes";
import Donations from "./Donations";
import Contacts from "./Contacts";
import Settings from "./Settings";
import Assign from "./Assign";
import { StudentLeavePage, TeacherLeavePage } from "./Leaves";
import Salary from "./Salary";
import Reports from "./Reports";
import Find from "./Find";
import DawatRecordPage from "./DawatRecordPage";
import AccessPage from "./AccessPage";
import ActivityPage from "./ActivityPage";
import MadarsaDocsPage from "./MadarsaDocsPage";
import AccountDetailsPage from "./AccountDetailsPage";
import GalleryAdmin from "./GalleryAdmin";
import { Icon } from "./icons";
import NotificationBell from "./NotificationBell";
import { ActionSheet, BottomNav, type NavItem, type SheetItem } from "./MobileNav";
import { getSession, setSession, useDb, type AccessInfo, type AdminPage, type Session } from "./db";
import { Badge, toast } from "./ui";
import { SERVER, api } from "../api/client";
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
  { id: "supportStaff", label: "Non-teaching Staff", group: "Staff" },
  { id: "assign", label: "Student Assignment", group: "Staff" },
  { id: "attendance", label: "Attendance", group: "Staff" },

  { id: "leaves", label: "Teacher Leave", group: "Leave" },
  { id: "studentLeaves", label: "Student Leave", group: "Leave" },

  { id: "donations", label: "Donations", group: "Collection" },
  { id: "boxes", label: "Sadqa Boxes", group: "Collection" },
  { id: "contacts", label: "Contacts", group: "Collection" },

  { id: "payroll", label: "Salary", group: "Expenses" },
  { id: "finance", label: "Bills & Maintenance", group: "Expenses" },

  { id: "dawatRecord", label: "Dawat Record", group: "Dawat" },

  { id: "docs", label: "Madarsa Documents", group: "Madarsa" },
  { id: "gallery", label: "Gallery Manager", group: "Madarsa" },
  { id: "account", label: "Account Details", group: "Madarsa" },

  { id: "access", label: "Access Control", group: "System" },
  { id: "activity", label: "Activity Tracking", group: "System" },
  { id: "settings", label: "Settings", group: "System" },
];

/**
 * session.viaGrant = a staff member using the admin screens through access the admin gave them: only the sections
 * they were given are shown, and the server checks every request again (so removing or ending the access works at once).
 */
function AdminShell({ onLogout, session, onBack }: { onLogout: () => void; session: Session; onBack: () => void }) {
  const s = useDb();
  const viaGrant = !!session.viaGrant;
  const [grants, setGrants] = useState<AccessInfo[]>(session.grants ?? []);
  const grantMap = useMemo(() => new Map(grants.map((g) => [g.module, g] as const)), [grants]);
  /** may this person open the page? (the admin may open everything) */
  const can = (p: AdminPage) => !viaGrant || grantMap.has(p);
  const readOnly = (p: AdminPage) => viaGrant && !!grantMap.get(p)?.readOnly;
  const navs = useMemo(() => NAVS.filter((n) => (viaGrant ? grantMap.has(n.id) : true)), [viaGrant, grantMap]);
  const [page, setPage] = useState<AdminPage>(() => (viaGrant ? ((session.grants ?? [])[0]?.module as AdminPage) ?? "dashboard" : "dashboard"));

  // while looking through a grant: ask the server every minute what is still allowed, and leave when nothing is
  useEffect(() => {
    if (!viaGrant || !SERVER) return undefined;
    let alive = true;
    const check = () =>
      api<AccessInfo[]>("GET", "/api/auth/my-access")
        .then((g) => {
          if (!alive) return;
          if (g.length === 0) {
            toast("Your extra access has ended", "warn");
            onBack();
            return;
          }
          setGrants(g);
          setPage((cur) => (g.some((x) => x.module === cur) ? cur : (g[0].module as AdminPage)));
        })
        .catch(() => undefined);
    const timer = window.setInterval(check, 60_000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [viaGrant, onBack]);
  const [expanded, setExpanded] = useState(() => window.innerWidth >= 1024);
  const [autoAdd, setAutoAdd] = useState(false);
  const [qry, setQry] = useState("");
  const [hq, setHq] = useState("");
  const [searchKey, setSearchKey] = useState(0);
  const [addTick, setAddTick] = useState(0);
  const [sheet, setSheet] = useState(false);

  const badge: Partial<Record<AdminPage, number>> = {
    applications: s.apps.filter((a) => a.status === "Under Review").length,
    boxes: s.requests.filter((r) => r.status === "Request Received").length,
    donations: s.donations.filter((d) => d.status === "Awaiting Payment").length,
    leaves: s.teacherLeaves.filter((l) => l.status === "Pending").length,
    assign: s.students.filter((x) => x.status === "Active" && !x.teacherId).length,
  };

  const go = (p: AdminPage, opts?: { add?: boolean }) => {
    if (!can(p)) {
      toast("You do not have access to that section", "warn");
      return;
    }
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

  const canAddStudent = can("students") && !readOnly("students");
  const canAddStaff = can("teachers") && !readOnly("teachers");
  const collectionPage: AdminPage | null = can("donations") ? "donations" : can("boxes") ? "boxes" : can("reports") ? "reports" : null;
  const tab = (id: AdminPage, label: string, icon: string, active: boolean): NavItem[] =>
    can(id) ? [{ id, label, icon, active, badge: badge[id], onClick: () => go(id) }] : [];
  const navLeft: NavItem[] = [...tab("dashboard", "Overview", "reports", page === "dashboard"), ...tab("students", "Students", "students", page === "students")];
  const navRight: NavItem[] = [
    ...(collectionPage ? tab(collectionPage, "Collection", "donations", page === "donations" || page === "boxes" || page === "reports") : []),
    { id: "more", label: "More", icon: "more", active: expanded, onClick: () => setExpanded(true) },
  ];
  const sheetItems: SheetItem[] = [
    ...(canAddStudent ? [{ id: "a-st", label: "Add student", sub: "New admission", icon: "students", onClick: () => go("students", { add: true }) }] : []),
    ...(canAddStaff ? [{ id: "a-tc", label: "Add staff", sub: "Teacher / staff", icon: "teachers", onClick: () => go("teachers", { add: true }) }] : []),
    ...(can("search") ? [{ id: "find", label: "Find anything", sub: "Name, mobile, number", icon: "search", onClick: () => go("search") }] : []),
    ...(can("applications") ? [{ id: "apps", label: "Applications", icon: "applications", badge: badge.applications, onClick: () => go("applications") }] : []),
    ...(can("donations") ? [{ id: "don", label: "Donations", icon: "donations", onClick: () => go("donations") }] : []),
    ...(can("boxes") ? [{ id: "box", label: "Sadqa boxes", icon: "boxes", badge: badge.boxes, onClick: () => go("boxes") }] : []),
    ...(can("attendance") ? [{ id: "att", label: "Attendance", icon: "attendance", onClick: () => go("attendance") }] : []),
    ...(can("reports") ? [{ id: "rep", label: "Collection & Expenses", icon: "reports", onClick: () => go("reports") }] : []),
  ];

  const pp = { who: viaGrant ? session.name : "Admin", go, autoAdd, query: qry };
  const current = NAVS.find((n) => n.id === page);
  const groups = Array.from(new Set(navs.map((n) => n.group)));
  const myGrant = viaGrant ? grantMap.get(page) : undefined;

  return (
    <div className="flex min-h-screen bg-cream">
      {/* keeps the layout steady while the menu opens over the page on small screens */}
      {expanded && <div className="fixed inset-0 z-[65] bg-cream/70 backdrop-blur-[2px] lg:hidden" onClick={() => setExpanded(false)} />}

      <aside
        className={`sticky top-0 h-screen shrink-0 overflow-y-auto overflow-x-hidden border-r border-line bg-paper transition-[width] duration-300 ${
          expanded ? "w-64 max-lg:fixed max-lg:left-0 max-lg:top-0 max-lg:z-[70] max-lg:h-dvh max-lg:w-72 max-lg:max-w-[85vw] max-lg:shadow-[12px_0_40px_rgba(74,69,60,0.12)]" : "w-[64px] max-lg:hidden"
        }`}
      >
        <div className={`flex items-center border-b border-line py-3 ${expanded ? "gap-3 px-4" : "justify-center px-2"}`}>
          <Logo kind="darul" className={expanded ? "h-11 w-11 shrink-0" : "h-9 w-9 shrink-0"} />
          {expanded && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate font-display text-lg text-ink">Staff Portal</p>
              <p className="text-[10px] uppercase tracking-[0.2em] text-sage">{viaGrant ? "Extra access" : "Admin"}</p>
            </div>
          )}
        </div>

        {/* quick add */}
        <div className={`border-b border-line ${expanded ? "grid grid-cols-2 gap-2 p-3" : "flex flex-col items-center gap-2 py-3"} ${(can("students") && !readOnly("students")) || (can("teachers") && !readOnly("teachers")) ? "" : "hidden"}`}>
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
              {navs.filter((n) => n.group === g).map((n) => {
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
        <header className="sticky top-0 z-40 flex items-center gap-2 border-b border-line bg-paper/95 px-3 py-2.5 backdrop-blur sm:gap-3 sm:px-6 sm:py-3">
          {/* phones and tablets: menu button + brand, like the staff portal reference */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5 lg:hidden">
            <button onClick={() => setExpanded(true)} aria-label="Open menu" className="grid h-9 w-9 shrink-0 place-items-center border border-line bg-paper text-ink">
              <Icon name="menu" className="h-5 w-5" />
            </button>
            <Logo kind="darul" className="h-9 w-9 shrink-0 max-[380px]:hidden" />
            <div className="min-w-0 leading-tight">
              <p className="truncate font-display text-base text-ink">Staff Portal</p>
              <p className="truncate text-[9px] uppercase tracking-[0.18em] text-sage">{viaGrant ? "Extra access" : "Admin"}</p>
            </div>
          </div>
          <div className="hidden min-w-0 flex-1 lg:block">
            <h1 className="truncate font-display text-2xl leading-tight text-ink">{current?.label}</h1>
            <p className="hidden truncate text-[10px] uppercase tracking-[0.2em] text-muted sm:block">{current?.group} · {ORG.name}</p>
          </div>
          <form
            className={`hidden items-center ${can("search") ? "md:flex" : ""}`}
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
          <NotificationBell userKey={session.homeId ?? session.id} onOpen={(pg) => go(pg as AdminPage)} />
          {viaGrant && (
            <button onClick={onBack} className="shrink-0 border border-line px-2.5 py-1.5 text-[10px] uppercase tracking-[0.12em] text-muted transition hover:border-gold sm:px-4 sm:py-2 sm:text-[11px] sm:tracking-[0.18em]">
              My portal
            </button>
          )}
          <button
            onClick={leavePortal}
            className="shrink-0 border border-line px-2.5 py-1.5 text-[10px] uppercase tracking-[0.12em] text-muted transition hover:border-gold sm:px-4 sm:py-2 sm:text-[11px] sm:tracking-[0.18em]"
          >
            <span className="lg:hidden">Website</span>
            <span className="max-lg:hidden">View website</span>
          </button>
          <button onClick={onLogout} className="shrink-0 bg-sage px-2.5 py-1.5 text-[10px] uppercase tracking-[0.12em] text-paper transition hover:bg-sage-deep sm:px-4 sm:py-2 sm:text-[11px] sm:tracking-[0.18em]">
            Sign out
          </button>
        </header>

        <main key={page === "search" ? `search-${searchKey}` : `${page}-${autoAdd ? addTick : 0}`} className="tab-panel p-3.5 pb-28 sm:p-6 sm:pb-28 lg:p-8">
          {(canAddStudent || canAddStaff) && (
            <div className="mb-3.5 grid grid-cols-2 gap-2 lg:hidden">
              {canAddStudent ? (
                <button onClick={() => go("students", { add: true })} className="inline-flex items-center justify-center gap-1.5 bg-sage-deep py-3 text-[11px] uppercase tracking-[0.14em] text-paper active:bg-moss">
                  <Icon name="plus" className="h-4 w-4" /> Student
                </button>
              ) : (
                <span />
              )}
              {canAddStaff && (
                <button onClick={() => go("teachers", { add: true })} className="inline-flex items-center justify-center gap-1.5 bg-gold py-3 text-[11px] uppercase tracking-[0.14em] text-paper active:bg-[#b39264]">
                  <Icon name="plus" className="h-4 w-4" /> Staff
                </button>
              )}
            </div>
          )}
          {myGrant && (
            <p className="mb-4 flex flex-wrap items-center gap-2 border-l-2 border-gold bg-paper px-4 py-3 text-sm text-muted">
              <Badge tone={myGrant.readOnly ? "gold" : "sage"}>{myGrant.readOnly ? "View only" : "Full access"}</Badge>
              {myGrant.readOnly ? "You can look at this section but not change it." : "The admin has given you this section."}
              {myGrant.expiresAt ? ` Access ends ${new Date(myGrant.expiresAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.` : ""}
            </p>
          )}
          <div className="mb-4 lg:hidden">
            <h1 className="font-display text-[1.75rem] leading-tight text-ink">{current?.label}</h1>
            <p className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-muted">
              {current?.group} · {ORG.name}
            </p>
          </div>
          {page === "dashboard" && <Dashboard {...pp} />}
          {page === "search" && <Find {...pp} />}
          {page === "reports" && <Reports {...pp} />}
          {page === "applications" && <Applications {...pp} />}
          {page === "students" && <Students {...pp} />}
          {page === "hostel" && <Hostel {...pp} />}
          {page === "mess" && <Mess {...pp} />}
          {page === "teachers" && <Teachers {...pp} />}
          {page === "supportStaff" && <SupportStaff {...pp} />}
          {page === "assign" && <Assign {...pp} />}
          {page === "attendance" && <AdminAttendance {...pp} />}
          {page === "leaves" && <TeacherLeavePage {...pp} />}
          {page === "studentLeaves" && <StudentLeavePage {...pp} />}
          {page === "donations" && <Donations {...pp} />}
          {page === "boxes" && <Boxes {...pp} />}
          {page === "contacts" && <Contacts {...pp} />}
          {page === "payroll" && <Salary {...pp} />}
          {page === "finance" && <Finance {...pp} />}
          {page === "dawatRecord" && <DawatRecordPage {...pp} />}
          {page === "docs" && <MadarsaDocsPage {...pp} />}
          {page === "gallery" && <GalleryAdmin {...pp} />}
          {page === "account" && !viaGrant && <AccountDetailsPage />}
          {page === "access" && !viaGrant && <AccessPage />}
          {page === "activity" && !viaGrant && <ActivityPage />}
          {page === "settings" && !viaGrant && <Settings {...pp} />}
        </main>
      </div>

      <BottomNav left={navLeft} right={navRight} onCenter={sheetItems.length ? () => setSheet(true) : undefined} />
      {sheet && <ActionSheet title="Quick actions" items={sheetItems} onClose={() => setSheet(false)} />}
    </div>
  );
}

export default function PortalApp({ mode }: { mode: "admin" | "teacher" }) {
  // #admin and #teacher are separate addresses: a session of the other role is never carried over
  const [session, setS] = useState<Session | null>(() => {
    const cur = getSession();
    // a staff member looking at the admin screens through a grant lives at the #teacher address
    const ok = cur && (cur.viaGrant ? mode === "teacher" : cur.role === mode);
    return ok ? cur : null;
  });

  useEffect(() => {
    const cur = getSession();
    if (cur && !(cur.viaGrant ? mode === "teacher" : cur.role === mode)) setSession(null);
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

  /** a staff member opens the admin screens they were given (the server still checks every request) */
  const openGranted = (g: AccessInfo[], page?: string) => {
    if (!session || session.role !== "teacher" || g.length === 0) return;
    // the section the person asked for (e.g. from a notification) opens first
    const ordered = page ? [...g.filter((x) => x.module === page), ...g.filter((x) => x.module !== page)] : g;
    const next: Session = { role: "admin", id: `grant-${session.id}`, name: session.name, viaGrant: true, homeId: session.id, grants: ordered };
    setSession(next);
    setS(next);
  };

  /** back from the granted admin screens to the staff member's own portal */
  const backHome = useCallback(() => {
    const cur = getSession();
    if (!cur?.viaGrant || !cur.homeId) return;
    const next: Session = { role: "teacher", id: cur.homeId, name: cur.name };
    setSession(next);
    setS(next);
  }, []);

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
          {session.role === "admin" ? (
            <AdminShell onLogout={signOut} session={session} onBack={backHome} />
          ) : (
            <TeacherApp session={session} onLogout={signOut} onOpenAdmin={openGranted} />
          )}
        </ServerGate>
      )}
    </>
  );
}
