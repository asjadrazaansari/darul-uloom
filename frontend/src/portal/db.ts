import { useSyncExternalStore } from "react";
import type { Application } from "../admission/data";
import { nextDonationNo, type DonationRecord, type SadqaRequest } from "../forms/store";
import { PAYMENT } from "../content";
import { dayCounts, emptyAttendance, normalizeAttendance, pruneDays, setMarks, type AttendanceStore } from "./attendanceStore";
import { API_URL, SERVER, api, errorText, getToken, setToken } from "../api/client";
import { dropPush } from "./push";
import {
  applyChanges,
  decideApplicationRemote,
  decideRequestRemote,
  hydrateAdmin,
  hydrateRequests,
  hydrateTeacher,
  addOfflineDonationRemote,
  markDonationRemote,
  type OfflineDonationInput,
  saveTeacherRemote,
} from "../api/server";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
export type AdminPage =
  | "dashboard"
  | "applications"
  | "students"
  | "hostel"
  | "teachers"
  | "supportStaff"
  | "attendance"
  | "mess"
  | "finance"
  | "boxes"
  | "donations"
  | "contacts"
  | "assign"
  | "leaves"
  | "payroll"
  | "search"
  | "reports"
  | "studentLeaves"
  | "docs"
  | "gallery"
  | "account"
  | "dawatRecord"
  | "access"
  | "activity"
  | "settings";

export type PageProps = {
  who: string;
  go: (p: AdminPage, opts?: { add?: boolean }) => void;
  /** open the "add" form as soon as the page opens */
  autoAdd?: boolean;
  /** text typed in the header search box */
  query?: string;
};

export type Student = {
  id: string;
  appNo: string;
  name: string;
  fatherName: string;
  mobile: string;
  dob: string;
  photo: string;
  address: string;
  program: string;
  teacherId: string;
  hostel: boolean;
  roomId: string;
  joinedAt: string;
  courseEnd: string;
  status: "Active" | "Released";
  releasedAt: string;
  releaseReason: string;
  releaseRemarks: string;
  notes: string;
  /** documents uploaded for the student (demo mode keeps them here; in server mode they are loaded on demand) */
  docs?: DocMeta[];
  /** extra details (demo mode keeps them here; in server mode they are loaded on demand) */
  profile?: Record<string, string>;
};
export type StudentInput = Omit<Student, "id"> & { id?: string };

export type Room = { id: string; name: string; block: string; capacity: number; notes: string };

export type DocMeta = { id: string; label: string; name: string; type: string; size: number; addedAt: string };

export type Teacher = {
  id: string;
  name: string;
  mobile: string;
  email: string;
  qualification: string;
  subject: string;
  joinedAt: string;
  address: string;
  username: string;
  passHash: string;
  status: "Active" | "Inactive";
  docs: DocMeta[];
  /** monthly salary in ₹ (older records may not have it — treat as 0) */
  salary: number;
  /** date of birth (yyyy-mm-dd) */
  dob?: string;
  /** Principal, Sadar Mudarris … */
  designation?: string;
  /** 12 digits — admin only */
  aadhaar?: string;
  /** ABCDE1234F — admin only */
  pan?: string;
  /** bank details for salary transfer — admin only */
  bankName?: string;
  accountHolder?: string;
  /** 9–18 digits */
  accountNumber?: string;
  /** SBIN0001234 */
  ifsc?: string;
};
export type TeacherInput = Omit<Teacher, "id" | "passHash" | "docs"> & { id?: string };

export type TeacherLeave = {
  id: string;
  teacherId: string;
  type: string;
  from: string;
  to: string;
  reason: string;
  status: "Pending" | "Approved" | "Declined";
  paid: boolean;
  requestedAt: string;
  decidedAt: string;
  remarks: string;
  by: "teacher" | "admin";
};

export type SalaryRec = {
  id: string;
  teacherId: string;
  month: string;
  base: number;
  unpaidDays: number;
  leaveDeduction: number;
  bonus: number;
  otherDeduction: number;
  net: number;
  paidOn: string;
  mode: string;
  ref: string;
  notes: string;
  by: string;
};

export type AssignRec = { id: string; at: string; studentId: string; from: string; to: string; by: string; reason: string };

export type Att = "P" | "A" | "L";
export type AttendanceRec = { date: string; studentId: string; status: Att; by: string };
export type Leave = { id: string; studentId: string; from: string; to: string; reason: string; by: string; at: string };

export type Meal = "Breakfast" | "Lunch" | "Dinner";
export type MessEntry = {
  id: string;
  date: string;
  meal: Meal;
  dish: string;
  persons: number;
  estCost: number;
  actualCost: number;
  status: "Planned" | "Cooked";
  notes: string;
};

export type Bill = {
  id: string;
  kind: string;
  period: string;
  amount: number;
  dueDate: string;
  status: "Pending" | "Paid";
  paidOn: string;
  mode: string;
  ref: string;
  notes: string;
};

export type Maint = {
  id: string;
  title: string;
  area: string;
  priority: "Low" | "Medium" | "High";
  status: "Open" | "In Progress" | "Done";
  reportedOn: string;
  doneOn: string;
  cost: number;
  vendor: string;
  notes: string;
};

export type Expense = { id: string; date: string; category: string; amount: number; description: string; paidTo: string };

export type SadqaBox = {
  id: string;
  serial: string;
  requestNo: string;
  holderName: string;
  mobile: string;
  place: string;
  /** locality / mohalla — the register is filtered and sorted by it (older boxes may have none) */
  area: string;
  address: string;
  issuedOn: string;
  frequency: string;
  status: "Active" | "Returned" | "Lost";
  notes: string;
  /** who inspected the box last */
  inspectedBy?: string;
  /** where the box is kept (e.g. Office, Counter, Shelf) */
  boxPlace?: string;
  /** date of the last inspection (ISO yyyy-mm-dd) */
  lastInspected?: string;
  /** condition of the box — one of BOX_CONDITIONS */
  condition?: string;
};
export const BOX_CONDITIONS = ["Excellent", "Good", "Fair", "Needs repair", "Damaged"];
/** suggestions for the editable box fields — anything else can be typed, and every value already used in the register is offered too */
export const BOX_PLACES = ["Home", "Shop", "Masjid", "Office", "Madrasa", "Hotel", "Clinic"];
export const BOX_SCHEDULES = ["Every month", "Every 2 months", "Every 3 months", "Every 6 months", "Every year", "Ramzan only", "When full"];
export const BOX_SPOTS = ["Office", "Counter", "Shelf", "Entrance", "Prayer hall", "Reception"];
export type BoxInput = Omit<SadqaBox, "id" | "serial"> & { id?: string; serial?: string };

export type Collection = { id: string; boxId: string; date: string; amount: number; collectedBy: string; notes: string };
export type LogEntry = { at: string; who: string; text: string };

export type Settings = { adminUser: string; adminPassHash: string; alertDays: number; messBudget: number; leaveQuota: number };

/**
 * Every subject taught in the madarsa — the same six the admission form lists (English, Hindi, Marathi, Maths, Science, Computer).
 * "Math" keeps its old spelling so students already enrolled in it stay matched. The server keeps the same list (Catalog.SUBJECTS).
 * A student may study several, each with its own teacher.
 */
export const SUBJECTS = ["Hindi", "English", "Math", "Marathi", "Science", "Computer", "Aalimiyat", "Hifz", "Qira'at", "Nazra"];

/** "this student studies this subject with this teacher"; id = `${studentId}|${subject}` */
export type Enrollment = { id: string; studentId: string; subject: string; teacherId: string };

export type Core = {
  students: Student[];
  teachers: Teacher[];
  rooms: Room[];
  /** compact: one short string per day (see attendanceStore.ts) */
  attendance: AttendanceStore;
  /** who studies which subject with which teacher */
  enrollments: Enrollment[];
  /** subject-wise attendance: one compact store per subject */
  subjectAtt: Record<string, AttendanceStore>;
  leaves: Leave[];
  mess: MessEntry[];
  bills: Bill[];
  maint: Maint[];
  expenses: Expense[];
  boxes: SadqaBox[];
  collections: Collection[];
  log: LogEntry[];
  teacherLeaves: TeacherLeave[];
  salaries: SalaryRec[];
  assignments: AssignRec[];
  seq: Record<string, number>;
  settings: Settings;
};

export type Snap = Core & { apps: Application[]; requests: SadqaRequest[]; donations: DonationRecord[] };

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
export const DEFAULT_PASS = "admin@123";
export const RELEASE_REASONS = [
  "Course completed",
  "Left voluntarily",
  "Withdrawn by parents",
  "Transferred to another institution",
  "Discipline / Expelled",
  "Other",
];
export const TEACHER_DOCS = [
  "Aadhaar Card",
  "PAN Card",
  "Educational Certificates",
  "Photograph",
  "Appointment Letter",
  "Police Verification",
  "Other",
];
export const TEACHER_REQUIRED = ["Aadhaar Card", "PAN Card", "Educational Certificates", "Photograph"];
export const TEACHER_LEAVE_TYPES = ["Casual Leave", "Sick Leave", "Emergency", "Hajj / Umrah", "Other"];
export const BILL_KINDS = [
  "Electricity (Light Bill)",
  "Water Bill",
  "Internet / Phone",
  "Gas (LPG)",
  "Property / Other Tax",
  "Other",
];
export const MAINT_AREAS = [
  "Hostel Rooms",
  "Kitchen / Mess",
  "Classrooms",
  "Masjid",
  "Electrical",
  "Plumbing / Water",
  "Building / Repair",
  "Other",
];
export const EXPENSE_CATS = [
  "Ration / Grocery",
  "Staff Wages (non-teaching)",
  "Stationery & Books",
  "Repair",
  "Transport",
  "Welfare",
  "Medical",
  "Other",
];
export const PAY_MODES_OFFICE = ["Cash", "UPI", "Bank Transfer", "Cheque", "Online Portal"];

/* ------------------------------------------------------------------ */
/*  Date / money helpers                                               */
/* ------------------------------------------------------------------ */
export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => ymd(new Date());
const parse = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
export const addDays = (iso: string, n: number) => {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return ymd(d);
};
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const fmtD = (iso?: string) =>
  iso ? parse(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—";
export const fmtDT = (iso?: string) =>
  iso
    ? `${parse(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}, ${parse(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`
    : "—";
export const money = (n: number) => `₹ ${Math.round(n || 0).toLocaleString("en-IN")}`;
export const uid = (p: string) => `${p}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const monthLabel = (ym: string) =>
  new Date(`${ym}-01T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export async function hashText(s: string): Promise<string> {
  try {
    if (globalThis.crypto?.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`drlm|${s}`));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch {
    /* fall through */
  }
  let h = 5381;
  for (const c of `drlm|${s}`) h = ((h << 5) + h + c.charCodeAt(0)) | 0;
  return `f${(h >>> 0).toString(16)}`;
}

/* ------------------------------------------------------------------ */
/*  Storage + reactive snapshot                                        */
/* ------------------------------------------------------------------ */
const K_CORE = "drlm_portal_db";
const K_APPS = "drlm_applications";
const K_REQ = "drlm_sadqa";
const K_DON = "drlm_donations";

const emptyCore = (): Core => ({
  students: [],
  teachers: [],
  rooms: [],
  attendance: emptyAttendance(),
  enrollments: [],
  subjectAtt: {},
  leaves: [],
  mess: [],
  bills: [],
  maint: [],
  expenses: [],
  boxes: [],
  collections: [],
  log: [],
  teacherLeaves: [],
  salaries: [],
  assignments: [],
  seq: {},
  settings: { adminUser: "admin", adminPassHash: "", alertDays: 30, messBudget: 80, leaveQuota: 12 },
});

function readMap<T>(key: string): Record<string, T> {
  try {
    return JSON.parse(localStorage.getItem(key) || "{}") as Record<string, T>;
  } catch {
    return {};
  }
}
function writeMap<T>(key: string, m: Record<string, T>) {
  try {
    localStorage.setItem(key, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

function readCore(): Core {
  const base = emptyCore();
  if (SERVER) return base; // server mode: nothing is read from this browser
  try {
    const raw = JSON.parse(localStorage.getItem(K_CORE) || "null") as Partial<Core> | null;
    // attendance saved by an older version (one object per mark) is converted to the compact form here
    if (raw) return { ...base, ...raw, attendance: normalizeAttendance(raw.attendance), enrollments: Array.isArray(raw.enrollments) ? raw.enrollments : [], subjectAtt: Object.fromEntries(Object.entries(raw.subjectAtt ?? {}).map(([k, v]) => [k, normalizeAttendance(v)])), settings: { ...base.settings, ...raw.settings }, seq: { ...raw.seq } };
  } catch {
    /* ignore */
  }
  return base;
}

/** server mode: the applications / Sadqa requests / donations that came from the API */
let remote: { apps: Application[]; requests: SadqaRequest[]; donations: DonationRecord[] } = { apps: [], requests: [], donations: [] };

function build(core: Core): Snap {
  if (SERVER) return { ...core, ...remote };
  const apps = Object.values(readMap<Application>(K_APPS)).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const requests = Object.values(readMap<SadqaRequest>(K_REQ)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const donations = Object.values(readMap<DonationRecord>(K_DON)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return { ...core, apps, requests, donations };
}

let coreState: Core = readCore();
let snap: Snap = build(coreState);
const listeners = new Set<() => void>();

function emit() {
  snap = build(coreState);
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (SERVER) return; // server mode: data comes from the API, not from another tab's storage
    if (e.key && !e.key.startsWith("drlm_")) return;
    coreState = readCore();
    emit();
  });
}

export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const getSnap = () => snap;
export const useDb = (): Snap => useSyncExternalStore(subscribe, getSnap);
export const refresh = () => {
  coreState = readCore();
  emit();
};

/** Next Sadqa Box serial: BX-001 style, always one after the highest number already in the register (imported BX-… and old SB-… included). */
export function nextBoxSerial(c: Core): string {
  let max = 0;
  for (const b of c.boxes) {
    const m = /^(?:BX|SB)-(\d+)$/i.exec((b.serial || "").trim());
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return `BX-${String(max + 1).padStart(3, "0")}`;
}

export function bump(c: Core, key: string): number {
  if (key === "student") {
    // The counter is reset to empty every time the screen is reloaded from the server, so a new student
    // would get STU-…-001 again and overwrite student no. 1. Always continue after the highest number in use.
    const top = c.students.reduce((m, st) => {
      const x = /(\d+)$/.exec(st.id);
      return x ? Math.max(m, Number(x[1])) : m;
    }, 0);
    c.seq.student = Math.max(c.seq.student || 0, top);
  }
  c.seq[key] = (c.seq[key] || 0) + 1;
  return c.seq[key];
}

/* ------------------------------------------------------------------ */
/*  Server mode: load and save through the API                         */
/* ------------------------------------------------------------------ */
let chain: Promise<void> = Promise.resolve();
/** resolves when every change sent to the server so far has been saved and the screen has been refreshed */
export const whenSynced = (): Promise<void> => chain;
let inflight = 0;

function notifyError(e: unknown) {
  window.dispatchEvent(new CustomEvent("drlm:api-error", { detail: errorText(e) }));
}

/** Server jobs run one after another; when the queue is empty the screen is refreshed from the server. */
function enqueue(job: () => Promise<void>) {
  inflight += 1;
  chain = chain.then(async () => {
    try {
      await job();
    } catch (e) {
      notifyError(e);
    }
    inflight -= 1;
    if (inflight === 0) {
      try {
        await hydrateAll();
      } catch (e) {
        notifyError(e);
      }
    }
  });
}

/** (Re)load everything the signed-in person may see from the server. */
export async function hydrateAll(): Promise<void> {
  const s = getSession();
  if (!SERVER || !s) return;
  const r = s.role === "admin" ? await hydrateAdmin(!!s.viaGrant) : await hydrateTeacher();
  coreState = { ...emptyCore(), ...r.core, seq: {} };
  remote = { apps: r.apps, requests: r.requests, donations: r.donations };
  emit();
}

let reqBusy = false;
let reqAgain = false;
/** quick refresh of just the requests (applications / Sadqa requests / donations); the open page re-draws by itself */
export async function refreshRequests(): Promise<void> {
  const s = getSession();
  if (!SERVER || !s || s.role !== "admin") return;
  if (reqBusy) {
    reqAgain = true; // a request came in while loading: load once more when done
    return;
  }
  reqBusy = true;
  try {
    do {
      reqAgain = false;
      remote = await hydrateRequests(!!s.viaGrant);
      emit();
    } while (reqAgain);
  } finally {
    reqBusy = false;
  }
}

export function update(fn: (c: Core) => void, who?: string, text?: string) {
  const next = JSON.parse(JSON.stringify(coreState)) as Core;
  fn(next);
  if (SERVER) {
    // show the change at once, then send exactly what changed to the server; the screen is refreshed from the server afterwards
    const prev = coreState;
    coreState = next;
    emit();
    const role = getSession()?.role ?? "admin";
    enqueue(() => applyChanges(role, prev, next));
    return;
  }
  if (who && text) next.log = [{ at: new Date().toISOString(), who, text }, ...next.log].slice(0, 300);
  coreState = next;
  try {
    localStorage.setItem(K_CORE, JSON.stringify(next));
  } catch {
    // storage full or blocked: the change now lives in memory only — warn the user instead of failing silently
    window.dispatchEvent(new Event("drlm:storage-error"));
  }
  emit();
}

/* ------------------------------------------------------------------ */
/*  Session + login                                                    */
/* ------------------------------------------------------------------ */
/** mustChange: the server says this password was set by someone else — it has to be changed before anything else works */
/** one section the admin has given to a staff member (the "Admin access" button in the teacher portal) */
export type AccessInfo = { module: string; moduleLabel: string; readOnly: boolean; expiresAt: string | null };

/**
 * viaGrant: a staff member who is looking at the admin screens through access the admin gave them.
 * homeId is their own teacher id, so "Back to my portal" returns to their normal page.
 */
export type Session = {
  role: "admin" | "teacher";
  id: string;
  name: string;
  mustChange?: boolean;
  viaGrant?: boolean;
  homeId?: string;
  grants?: AccessInfo[];
};
const K_SESSION = "drlm_session";

export function getSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(K_SESSION) || "null") as Session | null;
  } catch {
    return null;
  }
}
/** tells the server this person signed out, so the admin's activity log shows it (the token is read before it is cleared) */
function reportSignOut(): void {
  const t = getToken();
  if (!SERVER || !t) return;
  let idle = false;
  try {
    idle = sessionStorage.getItem("drlm_idle") === "1";
  } catch {
    /* ignore */
  }
  fetch(`${API_URL}/api/auth/logout${idle ? "?reason=idle" : ""}`, { method: "POST", headers: { Authorization: `Bearer ${t}` }, keepalive: true }).catch(() => undefined);
  dropPush(t).catch(() => undefined);
}

export function setSession(s: Session | null) {
  if (!s) {
    reportSignOut();
    setToken("");
    if (SERVER) {
      // leave nothing of the previous person on screen
      coreState = emptyCore();
      remote = { apps: [], requests: [], donations: [] };
      emit();
    }
  }
  try {
    if (s) sessionStorage.setItem(K_SESSION, JSON.stringify(s));
    else sessionStorage.removeItem(K_SESSION);
  } catch {
    /* ignore */
  }
}

export const hasDefaultPassword = () => !SERVER && !coreState.settings.adminPassHash;

export async function login(role: "admin" | "teacher", username: string, password: string): Promise<Session | string> {
  const u = username.trim().toLowerCase();
  if (!u || !password) return "Please enter your username and password";
  if (SERVER) {
    // the password is checked on the server (BCrypt); the browser only receives a short-lived token
    try {
      const r = await api<{ token: string; role: string; name: string; teacherId: number | null; mustChangePassword: boolean }>(
        "POST",
        "/api/auth/login",
        { username: username.trim(), password },
        { auth: false }
      );
      const isAdmin = r.role === "ADMIN";
      if ((role === "admin") !== isAdmin) {
        return isAdmin ? "This is an admin account — use the Admin tab." : "This is a teacher account — use the Teacher tab.";
      }
      setToken(r.token);
      return { role: isAdmin ? "admin" : "teacher", id: isAdmin ? "admin" : String(r.teacherId), name: r.name, mustChange: r.mustChangePassword };
    } catch (e) {
      return errorText(e);
    }
  }
  if (role === "admin") {
    const st = coreState.settings;
    if (u !== st.adminUser.toLowerCase()) return "Incorrect username or password";
    const ok = st.adminPassHash ? (await hashText(password)) === st.adminPassHash : password === DEFAULT_PASS;
    return ok ? { role: "admin", id: "admin", name: "Admin" } : "Incorrect username or password";
  }
  const t = coreState.teachers.find((x) => x.username.toLowerCase() === u);
  if (!t || !t.passHash) return "Incorrect username or password";
  if (t.status !== "Active") return "This account is inactive. Please contact the admin.";
  if ((await hashText(password)) !== t.passHash) return "Incorrect username or password";
  return { role: "teacher", id: t.id, name: t.name };
}

export async function checkAdminPassword(password: string): Promise<boolean> {
  const st = coreState.settings;
  return st.adminPassHash ? (await hashText(password)) === st.adminPassHash : password === DEFAULT_PASS;
}

export async function saveAdminLogin(user: string, newPassword: string) {
  const hash = newPassword ? await hashText(newPassword) : coreState.settings.adminPassHash || (await hashText(DEFAULT_PASS));
  update(
    (c) => {
      c.settings.adminUser = user.trim() || "admin";
      c.settings.adminPassHash = hash;
    },
    "Admin",
    "Admin login details updated"
  );
}

/* ------------------------------------------------------------------ */
/*  Selectors                                                          */
/* ------------------------------------------------------------------ */
export const activeStudents = (s: Snap) => s.students.filter((x) => x.status === "Active");
export const hostelStudents = (s: Snap) => activeStudents(s).filter((x) => x.hostel);
export const inRoom = (s: Snap, roomId: string) => activeStudents(s).filter((x) => x.roomId === roomId);
export const teacherName = (s: Snap, id: string) => s.teachers.find((t) => t.id === id)?.name ?? "Unassigned";
export const roomName = (s: Snap, id: string) => s.rooms.find((r) => r.id === id)?.name ?? "—";
export const studentsOf = (s: Snap, teacherId: string) =>
  s.students.filter((x) => x.teacherId === teacherId && x.status === "Active");
export const leaveCovers = (leaves: Leave[], studentId: string, date: string) =>
  leaves.find((l) => l.studentId === studentId && l.from <= date && date <= l.to);
export const whoName = (s: Snap, id: string) => (id === "admin" ? "Admin" : (s.teachers.find((t) => t.id === id)?.name ?? "Teacher"));

/** `staffSalary` = what was paid to the non-teaching staff in that month (see supportPaidIn) */
export function monthTotals(s: Snap, ym: string, staffSalary = 0) {
  const bills = s.bills.filter((b) => b.status === "Paid" && b.paidOn.startsWith(ym)).reduce((a, b) => a + b.amount, 0);
  const maint = s.maint.filter((m) => m.cost > 0 && (m.doneOn || m.reportedOn).startsWith(ym)).reduce((a, m) => a + m.cost, 0);
  const expenses = s.expenses.filter((e) => e.date.startsWith(ym)).reduce((a, e) => a + e.amount, 0);
  const mess = s.mess.filter((m) => m.date.startsWith(ym)).reduce((a, m) => a + (m.actualCost || 0), 0);
  const salary = s.salaries.filter((r) => r.paidOn.startsWith(ym)).reduce((a, r) => a + r.net, 0);
  return { bills, maint, expenses, mess, salary, staffSalary, total: bills + maint + expenses + mess + salary + staffSalary };
}

/* ---------- teacher leave & salary helpers ---------- */
export const leaveDays = (l: { from: string; to: string }) => Math.max(1, daysBetween(l.from, l.to) + 1);

export const teacherOnLeave = (s: Snap, teacherId: string, date: string) =>
  s.teacherLeaves.find((l) => l.teacherId === teacherId && l.status === "Approved" && l.from <= date && date <= l.to);

export const teacherLeaveOverlap = (s: Snap, teacherId: string, from: string, to: string, ignoreId = "") =>
  s.teacherLeaves.find((l) => l.id !== ignoreId && l.teacherId === teacherId && l.status !== "Declined" && l.from <= to && from <= l.to);

export function daysInMonthOf(ym: string): number {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/** Approved PAID leave days of a teacher inside a calendar year. */
export function paidLeaveUsed(s: Snap, teacherId: string, year: string): number {
  const a0 = `${year}-01-01`;
  const b0 = `${year}-12-31`;
  let n = 0;
  s.teacherLeaves
    .filter((l) => l.teacherId === teacherId && l.status === "Approved" && l.paid)
    .forEach((l) => {
      const a = l.from > a0 ? l.from : a0;
      const b = l.to < b0 ? l.to : b0;
      if (a <= b) n += daysBetween(a, b) + 1;
    });
  return n;
}

/** Approved UNPAID leave days of a teacher inside a month. */
export function unpaidDaysIn(s: Snap, teacherId: string, ym: string): number {
  const first = `${ym}-01`;
  const last = `${ym}-${pad(daysInMonthOf(ym))}`;
  let n = 0;
  s.teacherLeaves
    .filter((l) => l.teacherId === teacherId && l.status === "Approved" && !l.paid)
    .forEach((l) => {
      const a = l.from > first ? l.from : first;
      const b = l.to < last ? l.to : last;
      if (a <= b) n += daysBetween(a, b) + 1;
    });
  return n;
}

export const salaryRec = (s: Snap, teacherId: string, ym: string) =>
  s.salaries.find((r) => r.teacherId === teacherId && r.month === ym);

export function payable(s: Snap, t: Teacher, ym: string) {
  const base = t.salary || 0;
  const unpaid = unpaidDaysIn(s, t.id, ym);
  const ded = Math.round((base / daysInMonthOf(ym)) * unpaid);
  return { base, unpaid, ded, net: base - ded };
}

export type Alert = { level: "high" | "medium" | "info"; text: string; page: AdminPage };

export function buildAlerts(s: Snap): Alert[] {
  const out: Alert[] = [];
  const t = todayStr();
  const days = s.settings.alertDays;

  const pa = s.apps.filter((a) => a.status === "Under Review").length;
  if (pa) out.push({ level: "medium", text: `${pa} admission application${pa > 1 ? "s" : ""} waiting for review`, page: "applications" });
  const pr = s.requests.filter((r) => r.status === "Request Received").length;
  if (pr) out.push({ level: "medium", text: `${pr} Sadqa Box request${pr > 1 ? "s" : ""} waiting for review`, page: "boxes" });
  const pd = s.requests.filter((r) => r.status === "Approved").length;
  if (pd) out.push({ level: "info", text: `${pd} approved Sadqa Box request${pd > 1 ? "s" : ""} waiting to be delivered`, page: "boxes" });

  s.rooms.forEach((r) => {
    const n = inRoom(s, r.id).length;
    if (n > r.capacity) out.push({ level: "high", text: `${r.name} is over capacity (${n} / ${r.capacity})`, page: "hostel" });
    else if (r.capacity > 0 && n === r.capacity) out.push({ level: "info", text: `${r.name} is full (${n} / ${r.capacity})`, page: "hostel" });
  });
  const noRoom = hostelStudents(s).filter((x) => !x.roomId).length;
  if (noRoom) out.push({ level: "medium", text: `${noRoom} hostel student${noRoom > 1 ? "s have" : " has"} no room assigned`, page: "hostel" });
  const noTeacher = activeStudents(s).filter((x) => !x.teacherId).length;
  if (noTeacher) out.push({ level: "medium", text: `${noTeacher} student${noTeacher > 1 ? "s have" : " has"} no teacher assigned`, page: "students" });

  activeStudents(s).forEach((st) => {
    if (!st.courseEnd) return;
    const d = daysBetween(t, st.courseEnd);
    if (d < 0)
      out.push({ level: "high", text: `${st.name}: course end date passed ${-d} day(s) ago — release or extend`, page: "students" });
    else if (d <= days)
      out.push({
        level: "medium",
        text: `${st.name}: course ends in ${d} day(s)${st.roomId ? ` — ${roomName(s, st.roomId)} to be vacated` : ""}`,
        page: st.roomId ? "hostel" : "students",
      });
  });

  s.teachers
    .filter((x) => x.status === "Active")
    .forEach((tc) => {
      const miss = TEACHER_REQUIRED.filter((l) => !tc.docs.some((d) => d.label === l));
      if (miss.length) out.push({ level: "medium", text: `${tc.name}: documents missing (${miss.join(", ")})`, page: "teachers" });
      const mine = studentsOf(s, tc.id);
      if (mine.length && !teacherOnLeave(s, tc.id, t) && dayCounts(s.attendance, t, mine.map((m) => m.id)).days === 0)
        out.push({ level: "info", text: `Attendance not yet taken today by ${tc.name}`, page: "attendance" });
    });

  s.bills
    .filter((b) => b.status === "Pending")
    .forEach((b) => {
      const d = daysBetween(t, b.dueDate);
      if (d < 0) out.push({ level: "high", text: `${b.kind} (${b.period}) ${money(b.amount)} overdue since ${fmtD(b.dueDate)}`, page: "finance" });
      else if (d <= 5) out.push({ level: "medium", text: `${b.kind} (${b.period}) ${money(b.amount)} due in ${d} day(s)`, page: "finance" });
    });
  s.maint
    .filter((m) => m.priority === "High" && m.status !== "Done")
    .forEach((m) => out.push({ level: "high", text: `High priority maintenance: ${m.title} (${m.area})`, page: "finance" }));

  if (hostelStudents(s).length && !s.mess.some((m) => m.date === t))
    out.push({ level: "info", text: "Today's mess menu has not been set", page: "mess" });

  /* teacher leave */
  const pl = s.teacherLeaves.filter((l) => l.status === "Pending").length;
  if (pl) out.push({ level: "medium", text: `${pl} teacher leave request${pl > 1 ? "s" : ""} waiting for approval`, page: "leaves" });
  s.teachers
    .filter((x) => x.status === "Active")
    .forEach((tc) => {
      const l = teacherOnLeave(s, tc.id, t);
      const n = studentsOf(s, tc.id).length;
      if (l && n)
        out.push({ level: "info", text: `${tc.name} is on leave until ${fmtD(l.to)} — ${n} student${n > 1 ? "s" : ""} without their teacher today`, page: "assign" });
    });
  s.teachers
    .filter((x) => x.status === "Inactive")
    .forEach((tc) => {
      const n = studentsOf(s, tc.id).length;
      if (n) out.push({ level: "medium", text: `${tc.name} is inactive but still has ${n} student${n > 1 ? "s" : ""} — reassign them`, page: "assign" });
    });

  /* salary */
  const prev = addDays(`${t.slice(0, 7)}-01`, -1).slice(0, 7);
  const due = (ym: string) =>
    s.teachers.filter(
      (x) => x.status === "Active" && (x.salary || 0) > 0 && x.joinedAt.slice(0, 7) <= ym && !s.salaries.some((r) => r.teacherId === x.id && r.month === ym)
    );
  const dp = due(prev);
  if (dp.length)
    out.push({
      level: "medium",
      text: `Salary for ${monthLabel(prev)} is pending for ${dp.length} teacher${dp.length > 1 ? "s" : ""} (${money(dp.reduce((a, x) => a + (x.salary || 0), 0))})`,
      page: "payroll",
    });
  if (Number(t.slice(8, 10)) >= 25) {
    const dc = due(t.slice(0, 7));
    if (dc.length) out.push({ level: "info", text: `Salary for ${monthLabel(t.slice(0, 7))} is due for ${dc.length} teacher${dc.length > 1 ? "s" : ""}`, page: "payroll" });
  }
  const noSal = s.teachers.filter((x) => x.status === "Active" && !((x.salary || 0) > 0)).length;
  if (noSal) out.push({ level: "info", text: `${noSal} teacher${noSal > 1 ? "s have" : " has"} no monthly salary set`, page: "teachers" });

  const order = { high: 0, medium: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

/* ------------------------------------------------------------------ */
/*  Actions                                                            */
/* ------------------------------------------------------------------ */
export function decideApplication(no: string, status: string, remarks: string, who: string) {
  if (SERVER) {
    // the server approves / declines, and creates the student record when approved
    enqueue(() => decideApplicationRemote(no, status, remarks));
    return;
  }
  const all = readMap<Application>(K_APPS);
  const a = all[no];
  if (!a) return;
  all[no] = { ...a, status, remarks, decidedAt: new Date().toISOString() };
  writeMap(K_APPS, all);
  update(
    (c) => {
      if (status === "Approved" && !c.students.some((s) => s.appNo === no)) {
        const n = bump(c, "student");
        c.students.push({
          id: `STU-${new Date().getFullYear()}-${String(n).padStart(3, "0")}`,
          appNo: no,
          name: a.student.fullName,
          fatherName: a.father.fullName,
          mobile: a.father.mobile || a.student.contact,
          dob: a.student.dob,
          photo: a.student.photo,
          address: [a.address.address, a.address.mohalla, a.address.city, a.address.pin].filter(Boolean).join(", "),
          program: a.program,
          teacherId: "",
          hostel: false,
          roomId: "",
          joinedAt: todayStr(),
          courseEnd: "",
          status: "Active",
          releasedAt: "",
          releaseReason: "",
          releaseRemarks: "",
          notes: "",
        });
      }
    },
    who,
    `${status} application ${no} (${a.student.fullName})`
  );
}

export function decideRequest(no: string, status: string, remarks: string, who: string) {
  if (SERVER) {
    // the server approves / declines / marks delivered, and adds the boxes to the register when delivered
    enqueue(() => decideRequestRemote(no, status, remarks));
    return;
  }
  const all = readMap<SadqaRequest>(K_REQ);
  const r = all[no];
  if (!r) return;
  all[no] = { ...r, status, remarks, decidedAt: new Date().toISOString() };
  writeMap(K_REQ, all);
  update(
    (c) => {
      if (status === "Delivered" && !c.boxes.some((b) => b.requestNo === no)) {
        for (let i = 0; i < r.boxes; i++) {
          c.boxes.push({
            id: uid("bx"),
            serial: nextBoxSerial(c),
            requestNo: no,
            holderName: r.name,
            mobile: r.mobile,
            place: r.placeName || r.locationType,
            area: r.area || "",
            address: [r.address, r.city, r.pin].filter(Boolean).join(", "),
            issuedOn: todayStr(),
            frequency: r.frequency,
            status: "Active",
            notes: "",
          });
        }
      }
    },
    who,
    `${status} Sadqa Box request ${no} (${r.name})`
  );
}

/**
 * Office entry for a donation that was handed over in person (cash, cheque, bank, UPI …).
 * It is saved as already RECEIVED, so it is counted in Finance, Reports and the Dashboard straight away.
 */
export function addOfflineDonation(r: OfflineDonationInput, who: string) {
  if (SERVER) {
    enqueue(() => addOfflineDonationRemote(r));
    return;
  }
  const all = readMap<DonationRecord>(K_DON);
  const no = nextDonationNo(PAYMENT.donatePrefix);
  all[no] = {
    no,
    createdAt: r.date === todayStr() ? new Date().toISOString() : `${r.date}T12:00:00`,
    status: "Received",
    purpose: r.purpose,
    purposeUrdu: r.purposeUrdu,
    amount: r.amount,
    mode: r.mode,
    name: r.name,
    mobile: r.mobile,
    email: r.email,
    city: r.city,
    anonymous: r.anonymous,
    esaal: r.esaal,
    note: r.note,
    receivedAt: r.date,
    receivedAmount: r.amount,
    receiptRef: r.ref || undefined,
  };
  writeMap(K_DON, all);
  update(() => undefined, who, `Offline donation ${no} recorded — ${money(r.amount)} (${r.purpose}, ${r.mode})`);
}

export function markDonation(no: string, patch: Partial<DonationRecord>, who: string, text: string) {
  if (SERVER) {
    // "received" / "cancelled" is recorded on the server — only then does it count as collection
    enqueue(() => markDonationRemote(no, patch));
    return;
  }
  const all = readMap<DonationRecord>(K_DON);
  if (!all[no]) return;
  all[no] = { ...all[no], ...patch };
  writeMap(K_DON, all);
  update(() => undefined, who, text);
}

export function saveStudent(st: StudentInput, who: string): string {
  let savedId = st.id ?? "";
  update(
    (c) => {
      const clean: StudentInput = { ...st, roomId: st.hostel ? st.roomId : "" };
      const logMove = (studentId: string, from: string, to: string) => {
        if (from !== to) c.assignments.unshift({ id: uid("as"), at: new Date().toISOString(), studentId, from, to, by: who, reason: "" });
      };
      if (clean.id) {
        const i = c.students.findIndex((x) => x.id === clean.id);
        if (i >= 0) {
          const before = c.students[i].teacherId;
          c.students[i] = { ...c.students[i], ...clean, id: clean.id };
          logMove(clean.id, before, clean.teacherId);
        }
      } else {
        const n = bump(c, "student");
        const id = `STU-${new Date().getFullYear()}-${String(n).padStart(3, "0")}`;
        c.students.push({ ...clean, id });
        savedId = id;
        if (clean.teacherId) logMove(id, "", clean.teacherId);
      }
      c.assignments = c.assignments.slice(0, 500);
    },
    who,
    `${st.id ? "Updated" : "Added"} student ${st.name}`
  );
  return savedId;
}

export function releaseStudent(id: string, reason: string, date: string, remarks: string, who: string) {
  update(
    (c) => {
      const s = c.students.find((x) => x.id === id);
      if (!s) return;
      s.status = "Released";
      s.releasedAt = date;
      s.releaseReason = reason;
      s.releaseRemarks = remarks;
      s.roomId = "";
    },
    who,
    `Released student ${id} — ${reason}`
  );
}

/** Returns false when the server refused (the reason is shown in a message), so the form can stay open. */
export async function saveTeacher(t: TeacherInput, password: string, who: string, extra?: { id: string; docs: DocMeta[] }): Promise<boolean> {
  if (SERVER) {
    // the real password goes to the server over HTTPS; it is stored there only as a BCrypt hash
    try {
      await saveTeacherRemote(t, password, extra);
      await hydrateAll();
      return true;
    } catch (e) {
      notifyError(e);
      return false;
    }
  }
  const hash = password ? await hashText(password) : "";
  update(
    (c) => {
      if (t.id) {
        const i = c.teachers.findIndex((x) => x.id === t.id);
        if (i >= 0) c.teachers[i] = { ...c.teachers[i], ...t, id: t.id, passHash: hash || c.teachers[i].passHash };
      } else {
        c.teachers.push({ ...t, id: extra?.id ?? uid("tch"), docs: extra?.docs ?? [], passHash: hash });
      }
    },
    who,
    `${t.id ? "Updated" : "Added"} teacher ${t.name}`
  );
  return true;
}

export function saveBox(b: BoxInput, who: string) {
  update(
    (c) => {
      if (b.id) {
        const i = c.boxes.findIndex((x) => x.id === b.id);
        if (i >= 0) c.boxes[i] = { ...c.boxes[i], ...b, id: b.id, serial: b.serial || c.boxes[i].serial };
      } else {
        c.boxes.push({ ...b, id: uid("bx"), serial: b.serial || nextBoxSerial(c) });
      }
    },
    who,
    `${b.id ? "Updated" : "Added"} Sadqa Box for ${b.holderName}`
  );
}

/** Bulk import from a spreadsheet. A box whose serial already exists is updated (if allowed), every other row is added. */
export function importBoxes(items: BoxInput[], who: string, updateExisting: boolean): { added: number; updated: number; skipped: number } {
  const res = { added: 0, updated: 0, skipped: 0 };
  update(
    (c) => {
      const bySerial = new Map(c.boxes.map((b) => [b.serial.toUpperCase(), b]));
      items.forEach((it, i) => {
        const key = (it.serial ?? "").toUpperCase();
        const old = key ? bySerial.get(key) : undefined;
        if (old) {
          if (!updateExisting) { res.skipped++; return; }
          Object.assign(old, { ...it, id: old.id, serial: old.serial, requestNo: old.requestNo, area: it.area || old.area || "" });
          res.updated++;
          return;
        }
        const box: SadqaBox = { ...it, id: `${uid("bx")}${i}`, serial: key || nextBoxSerial(c) };
        c.boxes.push(box);
        bySerial.set(box.serial.toUpperCase(), box);
        res.added++;
      });
    },
    who,
    `Imported Sadqa Box register from file — ${items.length} row(s)`
  );
  return res;
}

export function saveAttendance(date: string, marks: { studentId: string; status: Att }[], byId: string, byName: string) {
  update(
    (c) => {
      setMarks(c.attendance, date, marks, byId);
      if (!SERVER) pruneDays(c.attendance, 800); // offline mode: browser storage must never fill up
    },
    byName,
    `Attendance saved for ${fmtD(date)} — ${marks.length} student(s)`
  );
}

/* ------------------------------------------------------------------ */
/*  Subject-wise teaching and attendance                               */
/* ------------------------------------------------------------------ */
/** Active students who study `subject` (optionally only with one teacher). */
export function enrolledIn(s: Snap, subject: string, teacherId?: string): Student[] {
  const ids = new Set(s.enrollments.filter((e) => e.subject === subject && (!teacherId || e.teacherId === teacherId)).map((e) => e.studentId));
  return s.students.filter((x) => x.status === "Active" && ids.has(x.id));
}

/** Subjects a teacher teaches (in the order of SUBJECTS). */
export const subjectsOfTeacher = (s: Snap, teacherId: string): string[] => {
  const mine = new Set(s.enrollments.filter((e) => e.teacherId === teacherId).map((e) => e.subject));
  return [...SUBJECTS.filter((x) => mine.has(x)), ...[...mine].filter((x) => !SUBJECTS.includes(x))];
};

/** One line of "who teaches what": a subject, its teacher and the active students that teacher teaches it to. */
export type SubjectRow = { subject: string; teacherId: string; students: Student[] };

/** Every (subject, teacher) pair with its students — whole madarsa, or only one teacher's. Ordered by SUBJECTS, then teacher name. */
export function subjectTeaching(s: Snap, teacherId?: string): SubjectRow[] {
  const active = new Map(s.students.filter((x) => x.status === "Active").map((x) => [x.id, x] as const));
  const rows = new Map<string, SubjectRow>();
  for (const e of s.enrollments) {
    if (teacherId && e.teacherId !== teacherId) continue;
    const st = active.get(e.studentId);
    if (!st) continue;
    const k = `${e.subject}|${e.teacherId}`;
    const r = rows.get(k) ?? { subject: e.subject, teacherId: e.teacherId, students: [] };
    r.students.push(st);
    rows.set(k, r);
  }
  const rank = (x: string) => { const i = SUBJECTS.indexOf(x); return i < 0 ? 99 : i; };
  return [...rows.values()].sort((a, b) => rank(a.subject) - rank(b.subject) || teacherName(s, a.teacherId).localeCompare(teacherName(s, b.teacherId)));
}

/** Subjects one student studies. */
export const subjectsOfStudent = (s: Snap, studentId: string): Enrollment[] => s.enrollments.filter((e) => e.studentId === studentId);

/** Set (or, with teacherId "", remove) a subject for some students. Returns how many really changed. */
export function assignSubject(ids: string[], subject: string, teacherId: string, who: string): number {
  const now = getSnap();
  const changing = ids.filter((id) => {
    const cur = now.enrollments.find((e) => e.studentId === id && e.subject === subject);
    return teacherId ? !cur || cur.teacherId !== teacherId : !!cur;
  });
  if (!changing.length) return 0;
  update(
    (c) => {
      changing.forEach((id) => {
        const key = `${id}|${subject}`;
        c.enrollments = c.enrollments.filter((e) => e.id !== key);
        if (teacherId) c.enrollments.push({ id: key, studentId: id, subject, teacherId });
      });
    },
    who,
    teacherId
      ? `${changing.length} student${changing.length > 1 ? "s" : ""} set to study ${subject} with ${teacherName(now, teacherId)}`
      : `${subject} removed from ${changing.length} student${changing.length > 1 ? "s" : ""}`
  );
  return changing.length;
}

export function saveSubjectAttendance(subject: string, date: string, marks: { studentId: string; status: Att }[], byId: string, byName: string) {
  update(
    (c) => {
      const store = (c.subjectAtt[subject] ??= emptyAttendance());
      setMarks(store, date, marks, byId);
      if (!SERVER) pruneDays(store, 800); // offline mode: browser storage must never fill up
    },
    byName,
    `${subject} attendance saved for ${fmtD(date)} — ${marks.length} student(s)`
  );
}

/* ------------------------------------------------------------------ */
/*  Assignment, teacher leave, salary actions                          */
/* ------------------------------------------------------------------ */
/** Assign / reassign students to a teacher ("" = unassign). Returns how many actually changed. */
export function assignStudents(ids: string[], toId: string, reason: string, who: string): number {
  const snapNow = getSnap();
  const changing = ids.filter((id) => {
    const st = snapNow.students.find((x) => x.id === id);
    return st && st.teacherId !== toId;
  });
  if (!changing.length) return 0;
  const target = toId ? teacherName(snapNow, toId) : "Unassigned";
  update(
    (c) => {
      const at = new Date().toISOString();
      changing.forEach((id) => {
        const st = c.students.find((x) => x.id === id);
        if (!st) return;
        c.assignments.unshift({ id: uid("as"), at, studentId: id, from: st.teacherId, to: toId, by: who, reason });
        st.teacherId = toId;
      });
      c.assignments = c.assignments.slice(0, 500);
    },
    who,
    toId
      ? `${changing.length} student${changing.length > 1 ? "s" : ""} assigned to ${target}${reason ? ` (${reason})` : ""}`
      : `${changing.length} student${changing.length > 1 ? "s" : ""} unassigned from their teacher`
  );
  return changing.length;
}

export function addTeacherLeave(rec: Omit<TeacherLeave, "id" | "requestedAt" | "decidedAt">, who: string) {
  const name = teacherName(getSnap(), rec.teacherId);
  const now = new Date().toISOString();
  update(
    (c) => {
      c.teacherLeaves.unshift({ ...rec, id: uid("tl"), requestedAt: now, decidedAt: rec.status === "Approved" ? now : "" });
    },
    who,
    rec.by === "admin"
      ? `Recorded ${rec.type} for ${name} (${fmtD(rec.from)} – ${fmtD(rec.to)})`
      : `${name} requested ${rec.type} (${fmtD(rec.from)} – ${fmtD(rec.to)})`
  );
}

export function decideTeacherLeave(id: string, status: "Approved" | "Declined" | "Pending", paid: boolean, remarks: string, who: string) {
  const l = getSnap().teacherLeaves.find((x) => x.id === id);
  if (!l) return;
  const name = teacherName(getSnap(), l.teacherId);
  update(
    (c) => {
      const x = c.teacherLeaves.find((y) => y.id === id);
      if (!x) return;
      x.status = status;
      if (status === "Approved") x.paid = paid;
      x.remarks = remarks;
      x.decidedAt = status === "Pending" ? "" : new Date().toISOString();
    },
    who,
    status === "Pending"
      ? `Re-opened leave of ${name} (${fmtD(l.from)} – ${fmtD(l.to)})`
      : `${status} leave of ${name} (${fmtD(l.from)} – ${fmtD(l.to)})${status === "Approved" ? (paid ? " — paid" : " — unpaid") : ""}`
  );
}

export function deleteTeacherLeave(id: string, who: string) {
  const l = getSnap().teacherLeaves.find((x) => x.id === id);
  if (!l) return;
  update(
    (c) => {
      c.teacherLeaves = c.teacherLeaves.filter((x) => x.id !== id);
    },
    who,
    `Removed leave of ${teacherName(getSnap(), l.teacherId)} (${fmtD(l.from)} – ${fmtD(l.to)})`
  );
}

export function paySalary(rec: Omit<SalaryRec, "id">, who: string) {
  const name = teacherName(getSnap(), rec.teacherId);
  update(
    (c) => {
      c.salaries = c.salaries.filter((x) => !(x.teacherId === rec.teacherId && x.month === rec.month));
      c.salaries.unshift({ ...rec, id: uid("sl") });
    },
    who,
    `Salary paid to ${name} for ${monthLabel(rec.month)} — ${money(rec.net)}`
  );
}

export function undoSalary(id: string, who: string) {
  const r = getSnap().salaries.find((x) => x.id === id);
  if (!r) return;
  update(
    (c) => {
      c.salaries = c.salaries.filter((x) => x.id !== id);
    },
    who,
    `Salary payment reversed for ${teacherName(getSnap(), r.teacherId)} (${monthLabel(r.month)})`
  );
}

/* ------------------------------------------------------------------ */
/*  Backup / demo                                                      */
/* ------------------------------------------------------------------ */
export function exportAll(): string {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith("drlm_")) out[k] = localStorage.getItem(k) ?? "";
  }
  return JSON.stringify({ app: "drlm-portal", exportedAt: new Date().toISOString(), data: out }, null, 2);
}

/* In server mode these three do nothing: the data is on the server (back up MySQL there), and sample rows must never be pushed into it. */
export function importAll(text: string): boolean {
  if (SERVER) return false;
  try {
    const obj = JSON.parse(text) as { app?: string; data?: Record<string, string> };
    if (obj.app !== "drlm-portal" || !obj.data) return false;
    Object.entries(obj.data).forEach(([k, v]) => {
      if (k.startsWith("drlm_")) localStorage.setItem(k, v);
    });
    refresh();
    return true;
  } catch {
    return false;
  }
}

export function resetPortalData() {
  if (SERVER) return;
  try {
    localStorage.removeItem(K_CORE);
  } catch {
    /* ignore */
  }
  refresh();
}

export async function loadDemoData(who: string) {
  if (SERVER) return;
  const ph = await hashText("teacher@123");
  const t = todayStr();
  const y = addDays(t, -1);
  update((c) => {
    if (c.students.length || c.teachers.length || c.rooms.length) return;
    const rooms: [string, string, number][] = [
      ["Room 1", "Ground Floor", 4],
      ["Room 2", "Ground Floor", 4],
      ["Room 3", "First Floor", 6],
      ["Room 4", "First Floor", 6],
    ];
    const rIds = rooms.map(([name, block, capacity]) => {
      const id = uid("rm");
      c.rooms.push({ id, name, block, capacity, notes: "" });
      return id;
    });
    const tch: [string, string, string, string][] = [
      ["Qari Abdul Rahman", "Hifz & Tajweed", "qari.rahman", "M.A. Islamic Studies, Qari"],
      ["Maulana Yusuf Raza Misbahi", "Alimiyat (Fiqh & Hadith)", "maulana.yusuf", "Fazil, Misbahi"],
      ["Hafiz Imran Khan", "Nazra & Qaida", "hafiz.imran", "Hafiz, Alim"],
    ];
    const tIds = tch.map(([name, subject, username, qualification], i) => {
      const id = uid("tch");
      c.teachers.push({
        id,
        name,
        subject,
        username,
        qualification,
        mobile: `98765432${10 + i}`,
        email: `${username}@example.com`,
        joinedAt: "2024-06-15",
        address: "Jalna, Maharashtra",
        salary: [18000, 22000, 14000][i],
        passHash: ph,
        status: "Active",
        docs: [],
      });
      return id;
    });
    const names = ["Mohammad Ahmed", "Abdullah Khan", "Zaid Shaikh", "Bilal Pathan", "Usman Ansari", "Hamza Qureshi", "Yusuf Sayyed", "Ibrahim Mulla", "Saad Siddiqui", "Ayaan Khan"];
    const progs = ["Hifz e Quran", "Nazra Quran", "Qirat e Quran", "Alimiyat"];
    const sIds: string[] = [];
    let h = 0;
    names.forEach((name, i) => {
      const n = bump(c, "student");
      const hostel = i % 3 !== 2;
      const id = `STU-${new Date().getFullYear()}-${String(n).padStart(3, "0")}`;
      sIds.push(id);
      c.students.push({
        id,
        appNo: "",
        name,
        fatherName: `Father of ${name.split(" ")[0]}`,
        mobile: `90000000${10 + i}`,
        dob: "",
        photo: "",
        address: "Jalna, Maharashtra",
        program: progs[i % 4],
        teacherId: tIds[i % 3],
        hostel,
        roomId: hostel ? rIds[Math.floor(h++ / 3)] : "",
        joinedAt: "2025-06-20",
        courseEnd: i === 0 ? addDays(t, -3) : i === 1 ? addDays(t, 14) : addDays(t, 200 + i * 9),
        status: "Active",
        releasedAt: "",
        releaseReason: "",
        releaseRemarks: "",
        notes: "",
      });
    });
    sIds.forEach((id, i) => setMarks(c.attendance, y, [{ studentId: id, status: i === 4 ? "A" : i === 6 ? "L" : "P" }], tIds[i % 3]));
    const hc = c.students.filter((s) => s.hostel).length;
    const meals: [Meal, string, number][] = [
      ["Breakfast", "Chai, Paratha & Aloo Sabzi", 35],
      ["Lunch", "Dal Chawal, Aloo Gobi & Salad", 55],
      ["Dinner", "Chicken Curry, Roti & Rice", 95],
    ];
    meals.forEach(([meal, dish, per]) => {
      c.mess.push({ id: uid("ms"), date: t, meal, dish, persons: hc, estCost: per * hc, actualCost: 0, status: "Planned", notes: "" });
      c.mess.push({ id: uid("ms"), date: y, meal, dish, persons: hc, estCost: per * hc, actualCost: per * hc + 120, status: "Cooked", notes: "" });
    });
    c.bills.push(
      { id: uid("bl"), kind: "Electricity (Light Bill)", period: monthLabel(y.slice(0, 7)), amount: 8420, dueDate: addDays(t, 4), status: "Pending", paidOn: "", mode: "", ref: "", notes: "Consumer no. 0000000000" },
      { id: uid("bl"), kind: "Water Bill", period: monthLabel(y.slice(0, 7)), amount: 1250, dueDate: addDays(t, -8), status: "Paid", paidOn: addDays(t, -9), mode: "UPI", ref: "UPI123456", notes: "" }
    );
    c.maint.push({ id: uid("mt"), title: "Ceiling fan not working", area: "Hostel Rooms", priority: "High", status: "Open", reportedOn: y, doneOn: "", cost: 0, vendor: "", notes: "Room 2" });
    c.expenses.push({ id: uid("ex"), date: y, category: "Ration / Grocery", amount: 15600, description: "Monthly ration — rice, atta, dal, oil", paidTo: "Local kirana store" });
    const bx = uid("bx");
    c.boxes.push({ id: bx, serial: "BX-001", requestNo: "", holderName: "Haji Abdul Kareem", mobile: "9000000001", place: "Shop", area: "Main Road", address: "Main Road, Jalna", issuedOn: addDays(t, -60), frequency: "Every month", status: "Active", notes: "" });
    c.seq.box = 1;
    c.collections.push({ id: uid("cl"), boxId: bx, date: addDays(t, -30), amount: 1840, collectedBy: "Office", notes: "" });
    const nowIso = new Date().toISOString();
    c.teacherLeaves.push(
      { id: uid("tl"), teacherId: tIds[2], type: "Sick Leave", from: addDays(t, 1), to: addDays(t, 3), reason: "Fever — doctor advised rest", status: "Pending", paid: true, requestedAt: nowIso, decidedAt: "", remarks: "", by: "teacher" },
      { id: uid("tl"), teacherId: tIds[1], type: "Casual Leave", from: addDays(t, -20), to: addDays(t, -19), reason: "Family function", status: "Approved", paid: true, requestedAt: `${addDays(t, -25)}T10:00:00`, decidedAt: `${addDays(t, -24)}T10:00:00`, remarks: "Approved", by: "teacher" }
    );
    c.leaves.push({ id: uid("lv"), studentId: sIds[6], from: y, to: t, reason: "Illness", by: tIds[0], at: nowIso });
    const prevMonth = addDays(`${t.slice(0, 7)}-01`, -1).slice(0, 7);
    c.salaries.push({ id: uid("sl"), teacherId: tIds[0], month: prevMonth, base: 18000, unpaidDays: 0, leaveDeduction: 0, bonus: 0, otherDeduction: 0, net: 18000, paidOn: `${t.slice(0, 7)}-01`, mode: "Bank Transfer", ref: "NEFT0001", notes: "", by: "Admin" });
  }, who, "Loaded demo data");
}
