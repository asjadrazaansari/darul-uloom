import type { Att, AttendanceRec } from "./db";

/**
 * Compact attendance storage.
 *
 * Before: one object per student per day — { date, studentId, status, by } — so 300 students x 60 days = 18,000 objects,
 * every one repeating the date and the student id, and every save deep-copied all of them.
 *
 * Now: one tiny string per DAY. Every student owns a fixed "slot" (a position); character `slot` of the day's string is
 * that student's mark:  P = present, A = absent, L = leave, - = not marked.
 *
 *     "2026-10-13": { s: "PPAPLP-P", b: "00110-0" }
 *
 * `b` has the same length and says WHO saved each mark (a position in `people`, e.g. a teacher id or "admin").
 * 300 students = ~600 characters a day, a whole year is well under 250 KB — instead of several MB of objects.
 */
export type AttendanceStore = {
  /** student ids; the position is the student's slot (append only — a slot never moves) */
  slots: string[];
  /** who saved marks ("admin" or a teacher id); the position is stored in `b` */
  people: string[];
  /** date (YYYY-MM-DD) → statuses string `s` and savers string `b`, one character per slot */
  days: Record<string, { s: string; b: string }>;
};

export type Counts = { P: number; A: number; L: number; days: number };

const NONE = "-";
const BASE = 48; // marker characters start at "0"

export const emptyAttendance = (): AttendanceStore => ({ slots: [], people: [], days: {} });

/** student id → slot, rebuilt only when the store changed (cached per store object) */
const slotMaps = new WeakMap<AttendanceStore, Map<string, number>>();
function slotOf(a: AttendanceStore, id: string, create = false): number {
  let m = slotMaps.get(a);
  if (!m || m.size !== a.slots.length) {
    m = new Map(a.slots.map((x, i) => [x, i] as const));
    slotMaps.set(a, m);
  }
  let i = m.get(id);
  if (i === undefined) {
    if (!create) return -1;
    i = a.slots.length;
    a.slots.push(id);
    m.set(id, i);
  }
  return i;
}

const personIndex = (a: AttendanceStore, who: string): number => {
  let i = a.people.indexOf(who);
  if (i < 0) {
    i = a.people.length;
    a.people.push(who);
  }
  return i;
};

const isAtt = (c: string): c is Att => c === "P" || c === "A" || c === "L";

/** the mark of one student on one day ("" = not marked) */
export function markOf(a: AttendanceStore, date: string, id: string): Att | "" {
  const d = a.days[date];
  if (!d) return "";
  const i = slotOf(a, id);
  const c = i >= 0 ? d.s[i] : undefined;
  return c && isAtt(c) ? c : "";
}

/** who saved that student's mark ("" = nobody) */
export function markerOf(a: AttendanceStore, date: string, id: string): string {
  const d = a.days[date];
  if (!d) return "";
  const i = slotOf(a, id);
  if (i < 0 || i >= d.s.length || d.s[i] === NONE) return "";
  return a.people[d.b.charCodeAt(i) - BASE] ?? "";
}

/** present / absent / leave among some students on one day */
export function dayCounts(a: AttendanceStore, date: string, ids: Iterable<string>): Counts {
  const out: Counts = { P: 0, A: 0, L: 0, days: 0 };
  const d = a.days[date];
  if (!d) return out;
  for (const id of ids) {
    const i = slotOf(a, id);
    const c = i >= 0 ? d.s[i] : undefined;
    if (c && isAtt(c)) {
      out[c] += 1;
      out.days += 1;
    }
  }
  return out;
}

/** a student's marks in one month ("YYYY-MM"): looks up at most 31 days — no scanning */
export function monthCounts(a: AttendanceStore, id: string, ym: string): Counts {
  const out: Counts = { P: 0, A: 0, L: 0, days: 0 };
  const i = slotOf(a, id);
  if (i < 0) return out;
  for (let day = 1; day <= 31; day++) {
    const d = a.days[`${ym}-${String(day).padStart(2, "0")}`];
    const c = d ? d.s[i] : undefined;
    if (c && isAtt(c)) {
      out[c] += 1;
      out.days += 1;
    }
  }
  return out;
}

/** the person who saved the latest mark among these students on that day ("" = none) */
export function lastMarker(a: AttendanceStore, date: string, ids: string[]): string {
  for (let k = ids.length - 1; k >= 0; k--) {
    const who = markerOf(a, date, ids[k]);
    if (who) return who;
  }
  return "";
}

/** save the marks of some students for a day (the other students of that day are left as they are) */
export function setMarks(a: AttendanceStore, date: string, marks: { studentId: string; status: Att }[], by: string): void {
  const day = a.days[date] ?? { s: "", b: "" };
  const s = day.s.split("");
  const b = day.b.split("");
  const who = String.fromCharCode(BASE + personIndex(a, by));
  for (const m of marks) {
    const i = slotOf(a, m.studentId, true);
    while (s.length <= i) {
      s.push(NONE);
      b.push(NONE);
    }
    s[i] = m.status;
    b[i] = who;
  }
  a.days[date] = { s: s.join(""), b: b.join("") };
}

/** Builds a store from many marks without creating one object per mark (used when the data comes from the server). */
export class AttendanceBuilder {
  private store = emptyAttendance();
  private day = new Map<string, { s: string[]; b: string[] }>();

  put(date: string, studentId: string, status: string, by: string): void {
    if (!isAtt(status)) return;
    const i = slotOf(this.store, studentId, true);
    let d = this.day.get(date);
    if (!d) {
      d = { s: [], b: [] };
      this.day.set(date, d);
    }
    while (d.s.length <= i) {
      d.s.push(NONE);
      d.b.push(NONE);
    }
    d.s[i] = status;
    d.b[i] = String.fromCharCode(BASE + personIndex(this.store, by));
  }

  done(): AttendanceStore {
    this.day.forEach((d, date) => {
      this.store.days[date] = { s: d.s.join(""), b: d.b.join("") };
    });
    return this.store;
  }
}

/** old format (array of records) → compact store */
export function fromRecords(recs: AttendanceRec[]): AttendanceStore {
  const b = new AttendanceBuilder();
  for (const r of recs) b.put(r.date, r.studentId, r.status, r.by);
  return b.done();
}

/**
 * Whatever is found in storage / from an older version becomes a valid store.
 * (Browsers that still hold the old array of records are converted once, automatically.)
 */
export function normalizeAttendance(raw: unknown): AttendanceStore {
  if (Array.isArray(raw)) return fromRecords(raw as AttendanceRec[]);
  if (raw && typeof raw === "object") {
    const r = raw as Partial<AttendanceStore>;
    if (Array.isArray(r.slots) && Array.isArray(r.people) && r.days && typeof r.days === "object") return r as AttendanceStore;
  }
  return emptyAttendance();
}

/** marks that are different between two states — what has to be sent to the server */
export function changedMarks(o: AttendanceStore, n: AttendanceStore): { date: string; studentId: string; status: Att }[] {
  const out: { date: string; studentId: string; status: Att }[] = [];
  for (const date of Object.keys(n.days)) {
    const nd = n.days[date];
    const od = o.days[date];
    if (od && od.s === nd.s) continue; // same statuses → nothing to send
    for (let i = 0; i < nd.s.length; i++) {
      const c = nd.s[i];
      if (!isAtt(c)) continue;
      const id = n.slots[i];
      if (markOf(o, date, id) !== c) out.push({ date, studentId: id, status: c });
    }
  }
  return out;
}

/** a few old dates dropped: keeps only the newest `keep` days (used by the demo / offline mode so storage never fills up) */
export function pruneDays(a: AttendanceStore, keep: number): void {
  const dates = Object.keys(a.days).sort();
  for (const d of dates.slice(0, Math.max(0, dates.length - keep))) delete a.days[d];
}
