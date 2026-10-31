/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Server mode for the staff portal.
 *
 *  hydrateAdmin / hydrateTeacher : read everything the signed-in person may see and turn it into the shapes the
 *                                  portal pages already use (so the pages did not have to change).
 *  applyChanges                  : the pages still edit a local copy; this compares the copy before / after and
 *                                  sends exactly what changed to the matching REST endpoint.
 */
import { emptyDraft, type Application, type DocFile, type ParentInfo } from "../admission/data";
import type { DonationRecord, SadqaRequest } from "../forms/store";
import type {
  Bill,
  Collection,
  Core,
  DocMeta,
  Expense,
  Leave,
  Maint,
  Meal,
  MessEntry,
  Room,
  SadqaBox,
  SalaryRec,
  Enrollment,
  Student,
  Teacher,
  TeacherInput,
  TeacherLeave,
} from "../portal/db";
import { dropPending, getPending, registerFile } from "../portal/files";
import { ApiError, api, blobToDataUrl, dataUrlToBlob } from "./client";
import { AttendanceBuilder, changedMarks, emptyAttendance, type AttendanceStore } from "../portal/attendanceStore";

type R = Record<string, any>;

/** portal ids (student code, application number…) → the numeric ids the API uses */
export const ids = {
  student: new Map<string, number>(),
  studentCode: new Map<number, string>(),
  app: new Map<string, number>(),
  req: new Map<string, number>(),
  don: new Map<string, number>(),
};

/* ------------------------------------------------------------------ */
/*  small helpers                                                      */
/* ------------------------------------------------------------------ */
const cap = (s: unknown): string =>
  typeof s === "string" && s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_(.)/g, (_m, c: string) => ` ${c.toUpperCase()}`) : "";
const up = (s: string): string => s.trim().toUpperCase().replace(/\s+/g, "_");
const str = (v: unknown): string => (v == null ? "" : String(v));
const num = (v: unknown): number => Number(v ?? 0);
const pad2 = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const shift = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return ymd(d);
};
const list = (p: string) => api<R[]>("GET", p);

/* ------------------------------------------------------------------ */
/*  API → portal shapes                                                */
/* ------------------------------------------------------------------ */
const fStudent = (s: R): Student => {
  // the photo uploaded with the admission form — opened on demand (e.g. for the ID card)
  registerFile(`student-photo:${str(s.code)}`, typeof s.photoFileId === "number" ? s.photoFileId : null);
  return fStudentBase(s);
};
const fStudentBase = (s: R): Student => ({
  id: str(s.code),
  appNo: str(s.applicationNo),
  name: str(s.name),
  fatherName: str(s.fatherName),
  mobile: str(s.mobile),
  dob: str(s.dob),
  photo: "",
  address: str(s.address),
  program: str(s.program),
  teacherId: str(s.teacherId),
  hostel: !!s.hostel,
  roomId: str(s.roomId),
  joinedAt: str(s.joinedAt),
  courseEnd: str(s.courseEnd),
  status: s.status === "RELEASED" ? "Released" : "Active",
  releasedAt: str(s.releasedAt),
  releaseReason: str(s.releaseReason),
  releaseRemarks: str(s.releaseRemarks),
  notes: str(s.notes),
});

const fTeacher = (t: R, docs: R[]): Teacher => ({
  id: str(t.id),
  name: str(t.name),
  mobile: str(t.mobile),
  email: str(t.email),
  qualification: str(t.qualification),
  subject: str(t.subject),
  joinedAt: str(t.joinedAt),
  address: str(t.address),
  username: str(t.username),
  passHash: "",
  status: t.status === "INACTIVE" ? "Inactive" : "Active",
  salary: num(t.salary),
  dob: str(t.dob),
  designation: str(t.designation),
  aadhaar: str(t.aadhaar),
  pan: str(t.pan),
  bankName: str(t.bankName),
  accountHolder: str(t.accountHolder),
  accountNumber: str(t.accountNumber),
  ifsc: str(t.ifsc),
  docs: docs.map((d): DocMeta => {
    registerFile(`teacher:${t.id}:${d.id}`, d.fileId);
    return { id: str(d.id), label: str(d.label), name: str(d.fileName), type: str(d.contentType), size: num(d.sizeBytes), addedAt: str(d.addedAt) };
  }),
});

const fRoom = (v: R): Room => ({
  id: str(v.room.id),
  name: str(v.room.name),
  block: str(v.room.block),
  capacity: num(v.room.capacity),
  notes: str(v.room.notes),
});

/**
 * The server sends attendance as one compact record per day: { date, ids:[studentId…], s:"PPAL…", m:"0011…", people:[names] }.
 * It goes straight into the compact store — no object is created per student per day.
 */
function fAttDays(days: R[], code: (n: number) => string, teacherByName: Map<string, string>): AttendanceStore {
  const b = new AttendanceBuilder();
  for (const d of days) {
    const date = str(d.date);
    const ids = (d.ids ?? []) as number[];
    const st = str(d.s);
    const mk = str(d.m);
    const people = ((d.people ?? []) as string[]).map((n) => (n === "Admin" ? "admin" : (teacherByName.get(n) ?? n)));
    for (let i = 0; i < ids.length; i++) b.put(date, code(ids[i]), st[i], people[mk.charCodeAt(i) - 48] ?? "");
  }
  return b.done();
}

/** Subject-wise attendance: the server sends { subject, date, ids, s, m, people } per subject per day → one compact store per subject. */
function fSubjectAtt(days: R[], code: (n: number) => string, teacherByName: Map<string, string>): Record<string, AttendanceStore> {
  const builders = new Map<string, AttendanceBuilder>();
  for (const d of days) {
    const subject = str(d.subject);
    const b = builders.get(subject) ?? new AttendanceBuilder();
    builders.set(subject, b);
    const date = str(d.date);
    const ids = (d.ids ?? []) as number[];
    const st = str(d.s);
    const mk = str(d.m);
    const people = ((d.people ?? []) as string[]).map((n) => (n === "Admin" ? "admin" : (teacherByName.get(n) ?? n)));
    for (let i = 0; i < ids.length; i++) b.put(date, code(ids[i]), st[i], people[mk.charCodeAt(i) - 48] ?? "");
  }
  const out: Record<string, AttendanceStore> = {};
  builders.forEach((b, subject) => (out[subject] = b.done()));
  return out;
}

const fEnrollment = (e: R, code: (n: number) => string): Enrollment => {
  const studentId = code(Number(e.studentId));
  const subject = str(e.subject);
  return { id: `${studentId}|${subject}`, studentId, subject, teacherId: str(e.teacherId) };
};

const fLeave = (l: R, code: (n: number) => string): Leave => ({
  id: str(l.id),
  studentId: code(l.studentId),
  from: str(l.fromDate),
  to: str(l.toDate),
  reason: str(l.reason),
  by: l.givenByTeacherId != null ? str(l.givenByTeacherId) : "admin",
  at: str(l.createdAt),
});

const fTLeave = (l: R): TeacherLeave => ({
  id: str(l.id),
  teacherId: str(l.teacherId),
  type: str(l.type),
  from: str(l.fromDate),
  to: str(l.toDate),
  reason: str(l.reason),
  status: cap(l.status) as TeacherLeave["status"],
  paid: !!l.paid,
  requestedAt: str(l.requestedAt),
  decidedAt: str(l.decidedAt),
  remarks: str(l.remarks),
  by: l.recordedByAdmin ? "admin" : "teacher",
});

const fSalary = (r: R): SalaryRec => ({
  id: str(r.id),
  teacherId: str(r.teacherId),
  month: str(r.month),
  base: num(r.base),
  unpaidDays: num(r.unpaidDays),
  leaveDeduction: num(r.leaveDeduction),
  bonus: num(r.bonus),
  otherDeduction: num(r.otherDeduction),
  net: num(r.net),
  paidOn: str(r.paidOn),
  mode: str(r.mode),
  ref: str(r.ref),
  notes: str(r.notes),
  by: str(r.paidBy),
});

const fMess = (m: R): MessEntry => ({
  id: str(m.id),
  date: str(m.date),
  meal: cap(m.meal) as Meal,
  dish: str(m.dish),
  persons: num(m.persons),
  estCost: num(m.estCost),
  actualCost: num(m.actualCost),
  status: cap(m.status) as MessEntry["status"],
  notes: str(m.notes),
});

const fBill = (b: R): Bill => ({
  id: str(b.id),
  kind: str(b.kind),
  period: str(b.period),
  amount: num(b.amount),
  dueDate: str(b.dueDate),
  status: cap(b.status) as Bill["status"],
  paidOn: str(b.paidOn),
  mode: str(b.mode),
  ref: str(b.ref),
  notes: str(b.notes),
});

const fMaint = (m: R): Maint => ({
  id: str(m.id),
  title: str(m.title),
  area: str(m.area),
  priority: cap(m.priority) as Maint["priority"],
  status: cap(m.status) as Maint["status"],
  reportedOn: str(m.reportedOn),
  doneOn: str(m.doneOn),
  cost: num(m.cost),
  vendor: str(m.vendor),
  notes: str(m.notes),
});

const fExpense = (e: R): Expense => ({
  id: str(e.id),
  date: str(e.date),
  category: str(e.category),
  amount: num(e.amount),
  description: str(e.description),
  paidTo: str(e.paidTo),
});

const fBox = (b: R): SadqaBox => ({
  id: str(b.id),
  serial: str(b.serial),
  requestNo: str(b.requestNo),
  holderName: str(b.holderName),
  mobile: str(b.mobile),
  place: str(b.place),
  area: str(b.area),
  address: str(b.address),
  issuedOn: str(b.issuedOn),
  frequency: str(b.frequency),
  status: cap(b.status) as SadqaBox["status"],
  notes: str(b.notes),
  inspectedBy: str(b.inspectedBy),
  boxPlace: str(b.boxPlace),
  lastInspected: str(b.lastInspected),
  condition: str(b.condition),
});

const fColl = (c: R): Collection => ({
  id: str(c.id),
  boxId: str(c.boxId),
  date: str(c.date),
  amount: num(c.amount),
  collectedBy: str(c.collectedBy),
  notes: str(c.notes),
});

const fReq = (r: R): SadqaRequest => ({
  no: str(r.requestNo),
  createdAt: str(r.createdAt),
  status: cap(r.status),
  name: str(r.name),
  mobile: str(r.mobile),
  email: str(r.email),
  locationType: str(r.locationType),
  placeName: str(r.placeName),
  address: str(r.address),
  area: str(r.area),
  city: str(r.city),
  pin: str(r.pin),
  boxes: num(r.boxes) || 1,
  frequency: str(r.frequency),
  contactTime: str(r.contactTime),
  note: str(r.note),
  remarks: str(r.remarks),
  decidedAt: str(r.decidedAt),
});

const fDon = (d: R): DonationRecord => ({
  no: str(d.referenceNo),
  createdAt: str(d.createdAt),
  status: cap(d.status),
  purpose: str(d.purpose),
  purposeUrdu: str(d.purposeUrdu),
  amount: num(d.amount),
  mode: str(d.mode),
  name: str(d.name),
  mobile: str(d.mobile),
  email: str(d.email),
  city: str(d.city),
  anonymous: !!d.anonymous,
  esaal: str(d.esaal),
  note: str(d.note),
  receivedAt: d.receivedAt ?? undefined,
  receivedAmount: d.receivedAmount != null ? num(d.receivedAmount) : undefined,
  receiptRef: d.receiptRef ?? undefined,
});

const fParent = (p: R | null | undefined): ParentInfo => ({
  fullName: str(p?.fullName),
  occupation: str(p?.occupation),
  qualification: str(p?.qualification),
  income: p?.annualIncome != null ? String(Math.round(Number(p.annualIncome))) : "",
  mobile: str(p?.mobile),
  aadhaar: str(p?.aadhaar),
  pan: str(p?.pan),
});

/** list rows of the admin application list carry no Aadhaar / PAN — the full view is loaded when one is opened */
const fAppSummary = (s: R): Application => {
  const d = emptyDraft(str(s.program));
  d.student.fullName = str(s.studentName);
  d.student.contact = str(s.studentContact);
  d.father.fullName = str(s.fatherName);
  d.father.mobile = str(s.fatherMobile);
  return { ...d, appNo: str(s.appNo), submittedAt: str(s.submittedAt), status: cap(s.status), remarks: "", decidedAt: "" };
};

/** The full application (Aadhaar / PAN included). Every call is written to the server's AUDIT log. */
export async function loadApplicationFull(appNo: string): Promise<Application> {
  const id = ids.app.get(appNo);
  if (id == null) throw new ApiError(0, "This application is not loaded from the server yet. Please reload the page.");
  const d = await api<R>("GET", `/api/admin/applications/${id}`);
  const a = d.application as R;
  const e = (a.education ?? {}) as R;
  const documents: Record<string, DocFile> = {};
  (d.documents as R[]).forEach((x) => {
    documents[str(x.label)] = { name: str(x.fileName), type: str(x.contentType), size: num(x.sizeBytes), data: "" };
    registerFile(`app:${a.appNo}:${x.label}`, x.fileId);
  });
  let photo = "";
  if (a.photoFileId != null) {
    try {
      photo = await blobToDataUrl(await api<Blob>("GET", `/api/admin/files/${a.photoFileId}`, undefined, { blob: true }));
    } catch {
      photo = "";
    }
  }
  return {
    ...emptyDraft(str(a.program)),
    appNo: str(a.appNo),
    submittedAt: str(a.submittedAt),
    status: cap(a.status),
    remarks: str(a.remarks),
    decidedAt: str(a.decidedAt),
    program: str(a.program),
    student: {
      fullName: str(a.student?.fullName),
      dob: str(a.student?.dob),
      gender: str(a.student?.gender),
      contact: str(a.student?.contact),
      email: str(a.student?.email),
      photo,
    },
    address: {
      address: str(a.address?.address),
      mohalla: str(a.address?.mohalla),
      corporation: str(a.address?.corporation),
      city: str(a.address?.city),
      taluqa: str(a.address?.taluqa),
      district: str(a.address?.district),
      state: str(a.address?.state),
      pin: str(a.address?.pin),
    },
    father: fParent(a.father),
    mother: fParent(a.mother),
    education: {
      hasMadrasa: str(e.prevMadrasa).trim() || (Array.isArray(e.certificates) && e.certificates.length) ? "Yes" : "No",
      prevMadrasa: str(e.prevMadrasa),
      yearLast: str(e.yearLast),
      course: str(e.course),
      certificates: Array.isArray(e.certificates) ? e.certificates.map(String) : [],
      modern: str(e.modern),
      schoolName: str(e.schoolName),
      medium: str(e.medium),
      standard: str(e.standard),
      tc: str(e.tc),
    },
    documents,
    declarations: {
      student: !!a.studentAccepted,
      parent: !!a.parentAccepted,
      studentAt: str(a.studentAcceptedAt),
      parentAt: str(a.parentAcceptedAt),
    },
  };
}

/* ------------------------------------------------------------------ */
/*  read everything                                                    */
/* ------------------------------------------------------------------ */
export type Hydrated = { core: Partial<Core>; apps: Application[]; requests: SadqaRequest[]; donations: DonationRecord[] };

function rememberStudents(rows: R[]) {
  ids.student.clear();
  ids.studentCode.clear();
  rows.forEach((s) => {
    ids.student.set(str(s.code), Number(s.id));
    ids.studentCode.set(Number(s.id), str(s.code));
  });
}

const codeOf = (n: number): string => ids.studentCode.get(n) ?? String(n);

/**
 * partial = true when a staff member is looking at the admin screens through an access grant: they only hold SOME
 * sections, so a list the server refuses (403) is left empty instead of stopping the whole screen from loading.
 */
export async function hydrateAdmin(partial = false): Promise<Hydrated> {
  const today = shift(0);
  const soft = <T>(p: Promise<T>, empty: T): Promise<T> =>
    partial
      ? p.catch((e: unknown) => {
          if (e instanceof ApiError && e.status === 403 && e.code !== "PASSWORD_CHANGE_REQUIRED") return empty;
          throw e;
        })
      : p;
  const ld = (path: string) => soft(list(path), [] as R[]);
  const [st, tc, rm, at, sl, tl, ms, bl, mt, ex, bx, co, hi, lg, cfg, ap, rq, dn, sj, sa] = await Promise.all([
    ld("/api/admin/students"),
    ld("/api/admin/teachers"),
    ld("/api/admin/rooms"),
    ld(`/api/admin/attendance/compact?from=${shift(-366)}&to=${today}`),
    ld("/api/admin/student-leaves"),
    ld("/api/admin/teacher-leaves"),
    ld(`/api/admin/mess/range?from=${shift(-400)}&to=${shift(90)}`),
    ld("/api/admin/bills"),
    ld("/api/admin/maintenance"),
    ld(`/api/admin/expenses/range?from=${shift(-800)}&to=${shift(1)}`),
    ld("/api/admin/boxes"),
    ld("/api/admin/box-collections"),
    ld("/api/admin/assignments/history"),
    ld("/api/admin/logs"),
    soft(api<R>("GET", "/api/admin/settings"), { alertDays: 30, messBudget: 0, leaveQuota: 0 } as R),
    ld("/api/admin/applications"),
    ld("/api/admin/sadqa-requests"),
    ld("/api/admin/donations"),
    ld("/api/admin/assignments/subjects"),
    ld(`/api/admin/attendance/subjects/compact?from=${shift(-366)}&to=${today}`),
  ]);

  rememberStudents(st);
  ap.forEach((a) => ids.app.set(str(a.appNo), Number(a.id)));
  rq.forEach((r) => ids.req.set(str(r.requestNo), Number(r.id)));
  dn.forEach((d) => ids.don.set(str(d.referenceNo), Number(d.id)));

  const teachers = await Promise.all(
    tc.map(async (x) => fTeacher(x.teacher, await ld(`/api/admin/teachers/${x.teacher.id}/documents`)))
  );
  const salaries = (await Promise.all(tc.map((x) => ld(`/api/admin/payroll/history/${x.teacher.id}`)))).flat().map(fSalary);
  const byName = new Map(teachers.map((t) => [t.name, t.id] as const));

  return {
    core: {
      students: st.map(fStudent),
      teachers,
      rooms: rm.map(fRoom),
      attendance: fAttDays(at, codeOf, byName),
      enrollments: sj.map((e) => fEnrollment(e, codeOf)),
      subjectAtt: fSubjectAtt(sa, codeOf, byName),
      leaves: sl.map((l) => fLeave(l, codeOf)),
      teacherLeaves: tl.map(fTLeave),
      salaries,
      mess: ms.map(fMess),
      bills: bl.map(fBill),
      maint: mt.map(fMaint),
      expenses: ex.map(fExpense),
      boxes: bx.map(fBox),
      collections: co.map(fColl),
      assignments: hi.map((h) => ({
        id: str(h.id),
        at: str(h.changedAt),
        studentId: codeOf(Number(h.studentId)),
        from: str(h.fromTeacherId),
        to: str(h.toTeacherId),
        by: str(h.changedBy),
        reason: str(h.reason),
      })),
      log: lg.map((l) => ({ at: str(l.loggedAt), who: str(l.actor), text: str(l.message) })),
      settings: { adminUser: "admin", adminPassHash: "", alertDays: num(cfg.alertDays), messBudget: num(cfg.messBudget), leaveQuota: num(cfg.leaveQuota) },
    },
    apps: ap.map(fAppSummary),
    requests: rq.map(fReq),
    donations: dn.map(fDon),
  };
}

/** Only the lists a new website request changes (applications, Sadqa Box requests, donations): quick, so the open page updates at once. */
export async function hydrateRequests(partial = false): Promise<Pick<Hydrated, "apps" | "requests" | "donations">> {
  const soft = <T>(p: Promise<T>, empty: T): Promise<T> =>
    partial
      ? p.catch((e: unknown) => {
          if (e instanceof ApiError && e.status === 403 && e.code !== "PASSWORD_CHANGE_REQUIRED") return empty;
          throw e;
        })
      : p;
  const [ap, rq, dn] = await Promise.all([
    soft(list("/api/admin/applications"), [] as R[]),
    soft(list("/api/admin/sadqa-requests"), [] as R[]),
    soft(list("/api/admin/donations"), [] as R[]),
  ]);
  ap.forEach((a) => ids.app.set(str(a.appNo), Number(a.id)));
  rq.forEach((r) => ids.req.set(str(r.requestNo), Number(r.id)));
  dn.forEach((d) => ids.don.set(str(d.referenceNo), Number(d.id)));
  return { apps: ap.map(fAppSummary), requests: rq.map(fReq), donations: dn.map(fDon) };
}

/** A teacher only receives their own students, their own leave and their own salary. */
export async function hydrateTeacher(): Promise<Hydrated> {
  const [me, ownSt, at, sl, tl, sal, myDocs, sj, subSt, sa] = await Promise.all([
    api<R>("GET", "/api/teacher/me"),
    list("/api/teacher/students"),
    list(`/api/teacher/attendance/compact?from=${shift(-366)}&to=${shift(0)}`),
    list("/api/teacher/student-leaves"),
    list("/api/teacher/leaves"),
    list("/api/teacher/salary"),
    list("/api/teacher/documents"), // the teacher's own documents (uploaded by the admin)
    list("/api/teacher/subjects"), // the subjects I teach, and to whom
    list("/api/teacher/subject-students"), // those students (their class teacher may be someone else)
    list(`/api/teacher/attendance/subjects/compact?from=${shift(-366)}&to=${shift(0)}`),
  ]);
  const have = new Set(ownSt.map((x) => Number(x.id)));
  const st = [...ownSt, ...subSt.filter((x) => !have.has(Number(x.id)))];
  rememberStudents(st);
  const teacher = fTeacher(me.teacher, myDocs);
  const byName = new Map([[teacher.name, teacher.id] as const]);
  return {
    core: {
      students: st.map(fStudent),
      teachers: [teacher],
      attendance: fAttDays(at, codeOf, byName),
      enrollments: sj.map((e) => fEnrollment(e, codeOf)),
      subjectAtt: fSubjectAtt(sa, codeOf, byName),
      leaves: sl.map((l) => fLeave(l, codeOf)),
      teacherLeaves: tl.map(fTLeave),
      salaries: sal.map(fSalary),
      settings: { adminUser: "", adminPassHash: "", alertDays: 30, messBudget: 0, leaveQuota: num(me.leaveBalance?.quota) },
    },
    apps: [],
    requests: [],
    donations: [],
  };
}

/* ------------------------------------------------------------------ */
/*  write: compare "before" and "after" and call the API              */
/* ------------------------------------------------------------------ */
function diff<T extends { id: string }>(o: T[], n: T[], key: (t: T) => string = (t) => t.id) {
  const om = new Map(o.map((t) => [key(t), t] as const));
  const nm = new Map(n.map((t) => [key(t), t] as const));
  const created: T[] = [];
  const changed: { o: T; n: T }[] = [];
  const removed: T[] = [];
  nm.forEach((t, k) => {
    const p = om.get(k);
    if (!p) created.push(t);
    else if (JSON.stringify(p) !== JSON.stringify(t)) changed.push({ o: p, n: t });
  });
  om.forEach((t, k) => {
    if (!nm.has(k)) removed.push(t);
  });
  return { created, changed, removed };
}

const studentBody = (s: Student) => ({
  name: s.name,
  fatherName: s.fatherName || null,
  mobile: s.mobile || "",
  dob: s.dob || null,
  address: s.address || null,
  program: s.program || null,
  teacherId: s.teacherId ? Number(s.teacherId) : null,
  hostel: s.hostel,
  roomId: s.hostel && s.roomId ? Number(s.roomId) : null,
  joinedAt: s.joinedAt || null,
  courseEnd: s.courseEnd || null,
  notes: s.notes || null,
  // null = leave the stored details as they are (the list never carries them)
  profile: s.profile ? JSON.stringify(s.profile) : null,
});

const messBody = (m: MessEntry) => ({
  date: m.date,
  meal: up(m.meal),
  dish: m.dish,
  persons: m.persons,
  estCost: m.estCost,
  actualCost: m.actualCost,
  status: up(m.status),
  notes: m.notes || null,
});

const maintBody = (m: Maint) => ({
  title: m.title,
  area: m.area || null,
  priority: up(m.priority),
  status: up(m.status),
  reportedOn: m.reportedOn || null,
  doneOn: m.doneOn || null,
  cost: m.cost,
  vendor: m.vendor || null,
  notes: m.notes || null,
});

const boxBody = (b: SadqaBox) => ({
  holderName: b.holderName,
  mobile: b.mobile || "",
  place: b.place || null,
  area: b.area || null,
  address: b.address || null,
  issuedOn: b.issuedOn || null,
  frequency: b.frequency || null,
  status: up(b.status),
  notes: b.notes || null,
  inspectedBy: b.inspectedBy || null,
  boxPlace: b.boxPlace || null,
  lastInspected: b.lastInspected || null,
  condition: b.condition || null,
  serial: b.serial || null, // BX-… serial (imported, typed, or the next number worked out from the register); empty → the server numbers it
});

export async function applyChanges(role: "admin" | "teacher", o: Core, n: Core): Promise<void> {
  const base = role === "admin" ? "/api/admin" : "/api/teacher";
  const sid = (code: string): number => {
    const v = ids.student.get(code);
    if (v == null) throw new ApiError(0, "This student is not saved on the server yet. Please reload and try again.");
    return v;
  };
  const today = ymd(new Date());

  /* ---------------- admin only ---------------- */
  if (role === "admin") {
    /* students: add / edit / release / re-admit / assign */
    const ds = diff(o.students, n.students);
    for (const s of ds.created) await api("POST", "/api/admin/students", studentBody(s));

    const groups = new Map<string, { teacherId: number | null; reason: string; students: number[] }>();
    for (const { o: a, n: b } of ds.changed) {
      const id = sid(b.id);
      if (a.status !== b.status) {
        if (b.status === "Released") {
          await api("POST", `/api/admin/students/${id}/release`, {
            reason: b.releaseReason || "Released",
            date: b.releasedAt || today,
            remarks: b.releaseRemarks || null,
          });
        } else {
          await api("POST", `/api/admin/students/${id}/readmit`);
        }
        continue;
      }
      const { teacherId: ta, ...ra } = a;
      const { teacherId: tb, ...rb } = b;
      if (JSON.stringify(ra) !== JSON.stringify(rb)) {
        await api("PUT", `/api/admin/students/${id}`, studentBody(b));
      } else if (ta !== tb) {
        // only the teacher changed → this is an assignment (keeps the reason in the history)
        const reason = n.assignments.find((x) => x.studentId === b.id && !o.assignments.some((y) => y.id === x.id))?.reason ?? "";
        const k = `${tb}|${reason}`;
        const g = groups.get(k) ?? { teacherId: tb ? Number(tb) : null, reason, students: [] };
        g.students.push(id);
        groups.set(k, g);
      }
    }
    for (const g of groups.values()) {
      await api("POST", "/api/admin/assignments", { studentIds: g.students, teacherId: g.teacherId, reason: g.reason || null });
    }

    /* subjects: which student studies what, with which teacher */
    const den = diff(o.enrollments, n.enrollments);
    const subjGroups = new Map<string, { subject: string; teacherId: number | null; students: number[] }>();
    const addSubj = (e: Enrollment, teacherId: number | null) => {
      const k = `${e.subject}|${teacherId ?? ""}`;
      const g = subjGroups.get(k) ?? { subject: e.subject, teacherId, students: [] };
      g.students.push(sid(e.studentId));
      subjGroups.set(k, g);
    };
    for (const e of den.created) addSubj(e, Number(e.teacherId));
    for (const { n: e } of den.changed) addSubj(e, Number(e.teacherId));
    for (const e of den.removed) addSubj(e, null);
    for (const g of subjGroups.values()) {
      await api("POST", "/api/admin/assignments/subjects", { studentIds: g.students, subject: g.subject, teacherId: g.teacherId });
    }

    /* teacher documents */
    for (const t of n.teachers) {
      const before = o.teachers.find((x) => x.id === t.id);
      if (!before) continue;
      for (const d of t.docs) {
        if (before.docs.some((x) => x.id === d.id)) continue;
        const key = `teacher:${t.id}:${d.id}`;
        const data = getPending(key);
        if (!data) throw new ApiError(0, "The selected file is no longer available. Please choose it again.");
        const fd = new FormData();
        fd.append("label", d.label);
        fd.append("file", dataUrlToBlob(data), d.name);
        await api("POST", `/api/admin/teachers/${t.id}/documents`, undefined, { form: fd });
        dropPending(key);
      }
      for (const d of before.docs) {
        if (!t.docs.some((x) => x.id === d.id)) await api("DELETE", `/api/admin/teachers/${t.id}/documents/${d.id}`);
      }
    }

    /* hostel rooms */
    const dr = diff(o.rooms, n.rooms);
    const roomBody = (r: Room) => ({ name: r.name, block: r.block || null, capacity: r.capacity, notes: r.notes || null });
    for (const r of dr.created) await api("POST", "/api/admin/rooms", roomBody(r));
    for (const { n: r } of dr.changed) await api("PUT", `/api/admin/rooms/${r.id}`, roomBody(r));
    for (const r of dr.removed) await api("DELETE", `/api/admin/rooms/${r.id}`);

    /* salary */
    const salKey = (r: SalaryRec) => `${r.teacherId}|${r.month}`;
    const dsal = diff(o.salaries, n.salaries, salKey);
    for (const r of [...dsal.created, ...dsal.changed.map((c) => c.n)]) {
      await api("POST", "/api/admin/payroll/pay", {
        teacherId: Number(r.teacherId),
        month: r.month,
        base: r.base,
        leaveDeduction: r.leaveDeduction,
        bonus: r.bonus,
        otherDeduction: r.otherDeduction,
        paidOn: r.paidOn,
        mode: r.mode,
        ref: r.ref || null,
        notes: r.notes || null,
      });
    }
    for (const r of dsal.removed) await api("DELETE", `/api/admin/payroll/${r.id}`);

    /* mess / kitchen */
    const dm = diff(o.mess, n.mess);
    for (const m of dm.created) await api("POST", "/api/admin/mess", messBody(m));
    for (const { n: m } of dm.changed) await api("PUT", `/api/admin/mess/${m.id}`, messBody(m));
    for (const m of dm.removed) await api("DELETE", `/api/admin/mess/${m.id}`);

    /* bills */
    const db = diff(o.bills, n.bills);
    const billBody = (b: Bill) => ({ kind: b.kind, period: b.period || null, amount: b.amount, dueDate: b.dueDate, notes: b.notes || null });
    for (const b of db.created) await api("POST", "/api/admin/bills", billBody(b));
    for (const { o: a, n: b } of db.changed) {
      if (a.status === "Pending" && b.status === "Paid") {
        await api("PUT", `/api/admin/bills/${b.id}/pay`, { paidOn: b.paidOn || today, mode: b.mode || "Cash", ref: b.ref || null });
      } else {
        await api("PUT", `/api/admin/bills/${b.id}`, billBody(b));
      }
    }
    for (const b of db.removed) await api("DELETE", `/api/admin/bills/${b.id}`);

    /* maintenance */
    const dmt = diff(o.maint, n.maint);
    for (const m of dmt.created) await api("POST", "/api/admin/maintenance", maintBody(m));
    for (const { n: m } of dmt.changed) await api("PUT", `/api/admin/maintenance/${m.id}`, maintBody(m));
    for (const m of dmt.removed) await api("DELETE", `/api/admin/maintenance/${m.id}`);

    /* other expenses */
    const de = diff(o.expenses, n.expenses);
    const expBody = (e: Expense) => ({ date: e.date, category: e.category, amount: e.amount, description: e.description || null, paidTo: e.paidTo || null });
    for (const e of de.created) await api("POST", "/api/admin/expenses", expBody(e));
    for (const { n: e } of de.changed) await api("PUT", `/api/admin/expenses/${e.id}`, expBody(e));
    for (const e of de.removed) await api("DELETE", `/api/admin/expenses/${e.id}`);

    /* Sadqa boxes and their collections */
    const dbx = diff(o.boxes, n.boxes);
    for (const b of dbx.created) await api("POST", "/api/admin/boxes", boxBody(b));
    for (const { n: b } of dbx.changed) await api("PUT", `/api/admin/boxes/${b.id}`, boxBody(b));
    const dco = diff(o.collections, n.collections);
    for (const c of dco.created) {
      await api("POST", "/api/admin/box-collections", {
        boxId: Number(c.boxId),
        date: c.date,
        amount: c.amount,
        collectedBy: c.collectedBy || null,
        notes: c.notes || null,
      });
    }
    for (const c of dco.removed) await api("DELETE", `/api/admin/box-collections/${c.id}`);

    /* settings */
    const so = o.settings;
    const sn = n.settings;
    if (so.alertDays !== sn.alertDays || so.messBudget !== sn.messBudget || so.leaveQuota !== sn.leaveQuota) {
      await api("PUT", "/api/admin/settings", { alertDays: sn.alertDays, messBudget: sn.messBudget, leaveQuota: sn.leaveQuota });
    }
  }

  /* ---------------- admin and teacher ---------------- */

  /* attendance: one request per date */
  const byDate = new Map<string, { studentId: number; status: string }[]>();
  for (const a of changedMarks(o.attendance, n.attendance)) {
    const arr = byDate.get(a.date) ?? [];
    arr.push({ studentId: sid(a.studentId), status: a.status });
    byDate.set(a.date, arr);
  }
  for (const [date, marks] of byDate) await api("POST", `${base}/attendance`, { date, marks });

  /* subject-wise attendance: one request per subject per date */
  for (const subject of Object.keys(n.subjectAtt ?? {})) {
    const bySubjDate = new Map<string, { studentId: number; status: string }[]>();
    for (const a of changedMarks(o.subjectAtt?.[subject] ?? emptyAttendance(), n.subjectAtt[subject])) {
      const arr = bySubjDate.get(a.date) ?? [];
      arr.push({ studentId: sid(a.studentId), status: a.status });
      bySubjDate.set(a.date, arr);
    }
    for (const [date, marks] of bySubjDate) await api("POST", `${base}/attendance/subjects`, { date, subject, marks });
  }

  /* leave given to students */
  const dl = diff(o.leaves, n.leaves);
  for (const l of dl.created) {
    await api("POST", `${base}/student-leaves`, { studentId: sid(l.studentId), from: l.from, to: l.to, reason: l.reason });
  }
  for (const l of dl.removed) await api("DELETE", `${base}/student-leaves/${l.id}`);

  /* teachers' own leave */
  const dt = diff(o.teacherLeaves, n.teacherLeaves);
  for (const l of dt.created) {
    if (role === "admin") {
      await api("POST", "/api/admin/teacher-leaves", {
        teacherId: Number(l.teacherId),
        type: l.type,
        from: l.from,
        to: l.to,
        reason: l.reason,
        paid: l.paid,
      });
    } else {
      await api("POST", "/api/teacher/leaves", { type: l.type, from: l.from, to: l.to, reason: l.reason });
    }
  }
  if (role === "admin") {
    for (const { n: l } of dt.changed) {
      await api("PUT", `/api/admin/teacher-leaves/${l.id}/decision`, { status: up(l.status), paid: l.paid, remarks: l.remarks || null });
    }
  }
  for (const l of dt.removed) {
    await api("DELETE", role === "admin" ? `/api/admin/teacher-leaves/${l.id}` : `/api/teacher/leaves/${l.id}`);
  }
}

/* ------------------------------------------------------------------ */
/*  single actions that are not a simple "edit the copy"               */
/* ------------------------------------------------------------------ */
export async function decideApplicationRemote(no: string, status: string, remarks: string): Promise<void> {
  const id = ids.app.get(no);
  if (id == null) throw new ApiError(0, "Application not found on the server. Please reload.");
  await api("PUT", `/api/admin/applications/${id}/decision`, { status: up(status), remarks: remarks || null });
}

export async function decideRequestRemote(no: string, status: string, remarks: string): Promise<void> {
  const id = ids.req.get(no);
  if (id == null) throw new ApiError(0, "Request not found on the server. Please reload.");
  await api("PUT", `/api/admin/sadqa-requests/${id}/decision`, { status: up(status), remarks: remarks || null });
}

/** Offline donation entered by the office — the server stores it as already received. */
export type OfflineDonationInput = {
  date: string;
  purpose: string;
  purposeUrdu: string;
  amount: number;
  mode: string;
  name: string;
  mobile: string;
  email: string;
  city: string;
  anonymous: boolean;
  esaal: string;
  ref: string;
  note: string;
};

export async function addOfflineDonationRemote(r: OfflineDonationInput): Promise<void> {
  await api("POST", "/api/admin/donations", {
    date: r.date,
    purpose: r.purpose,
    purposeUrdu: r.purposeUrdu || null,
    amount: r.amount,
    mode: r.mode,
    name: r.name,
    mobile: r.mobile,
    email: r.email || null,
    city: r.city || null,
    anonymous: r.anonymous,
    esaal: r.esaal || null,
    ref: r.ref || null,
    note: r.note || null,
  });
}

export async function markDonationRemote(no: string, patch: Partial<DonationRecord>): Promise<void> {
  const id = ids.don.get(no);
  if (id == null) throw new ApiError(0, "Donation not found on the server. Please reload.");
  if (patch.status === "Received") {
    await api("PUT", `/api/admin/donations/${id}/receive`, {
      date: patch.receivedAt || ymd(new Date()),
      amount: patch.receivedAmount,
      mode: patch.mode || "Cash",
      ref: patch.receiptRef || null,
    });
  } else if (patch.status === "Cancelled") {
    await api("PUT", `/api/admin/donations/${id}/cancel`);
  }
}

/** Teacher accounts need the real password on the server (it hashes it with BCrypt). Documents are uploaded after creating. */
export async function saveTeacherRemote(t: TeacherInput, password: string, extra?: { id: string; docs: DocMeta[] }): Promise<void> {
  const body = {
    name: t.name,
    mobile: t.mobile || "",
    email: t.email || null,
    qualification: t.qualification || null,
    subject: t.subject || null,
    joinedAt: t.joinedAt || null,
    address: t.address || null,
    salary: t.salary || 0,
    dob: t.dob || null,
    designation: t.designation || null,
    aadhaar: t.aadhaar || null,
    pan: t.pan || null,
    bankName: t.bankName || null,
    accountHolder: t.accountHolder || null,
    accountNumber: t.accountNumber || null,
    ifsc: t.ifsc || null,
    username: t.username,
    password: password || null,
    active: t.status === "Active",
  };
  if (t.id) {
    await api("PUT", `/api/admin/teachers/${t.id}`, body);
    return;
  }
  const created = await api<R>("POST", "/api/admin/teachers", body);
  for (const d of extra?.docs ?? []) {
    const key = `teacher:${extra?.id}:${d.id}`;
    const data = getPending(key);
    if (!data) continue;
    const fd = new FormData();
    fd.append("label", d.label);
    fd.append("file", dataUrlToBlob(data), d.name);
    await api("POST", `/api/admin/teachers/${created.id}/documents`, undefined, { form: fd });
    dropPending(key);
  }
}
