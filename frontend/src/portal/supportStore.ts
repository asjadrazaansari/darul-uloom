import { useSyncExternalStore } from "react";
import { readDocument } from "../admission/data";
import { SERVER, api, errorText } from "../api/client";
import { delFile, putFile, registerFile } from "./files";
import { uid, type DocMeta } from "./db";

/**
 * Non-teaching staff (chief cook, cook, peon …) — a plain record: details, salary payments and documents.
 * They have no login and no dashboard.
 *  - server mode : kept on the server, admin only (/api/admin/support-staff)
 *  - demo mode   : details in localStorage, files in this browser's IndexedDB
 */
/** One salary payment. `amount` is the NET paid — that is what counts as an expense in Finance / Reports. */
export type SPay = {
  id: string;
  forMonth: string;
  amount: number;
  paidOn: string;
  note: string;
  mode: string;
  /** salary calculation (empty on entries recorded as a plain amount) */
  base: number;
  absentDays: number;
  absentDeduction: number;
  otherDeduction: number;
  bonus: number;
};

export type SPayInput = {
  forMonth: string;
  paidOn: string;
  note: string;
  mode: string;
  /** the month's salary the calculation starts from */
  base: number;
  absentDays: number;
  otherDeduction: number;
  bonus: number;
};

export const SUPPORT_PAY_MODES = ["Cash", "UPI", "Bank Transfer"];

const daysIn = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

/** Same rules as the teacher payroll: base − (base ÷ days in month × absent days) − other deduction + bonus. */
export function calcSupportSalary(base: number, forMonth: string, absentDays: number, otherDeduction: number, bonus: number) {
  const days = daysIn(forMonth);
  const absent = Math.max(0, Math.min(absentDays || 0, days));
  const absentDeduction = base > 0 && absent > 0 ? Math.min(base, Math.round((base * absent) / days)) : 0;
  const net = base - absentDeduction + (bonus || 0) - (otherDeduction || 0);
  return { absentDeduction, net, days };
}

/** Salary paid to non-teaching staff in a month ("2026-10") — counted in the total maintenance / expenses. */
export const supportPaidIn = (staff: SStaff[], ym: string): number =>
  staff.reduce((a, x) => a + x.payments.filter((p) => (p.paidOn || `${p.forMonth}-01`).startsWith(ym)).reduce((b, p) => b + p.amount, 0), 0);

export type SStaff = {
  id: string;
  name: string;
  role: string;
  mobile: string;
  address: string;
  dob: string;
  joinedAt: string;
  aadhaar: string;
  /** ABCDE1234F */
  pan: string;
  /** bank details for salary transfer */
  bankName: string;
  accountHolder: string;
  /** 9–18 digits */
  accountNumber: string;
  /** SBIN0001234 */
  ifsc: string;
  /** monthly salary in ₹ */
  salary: number;
  active: boolean;
  notes: string;
  /** temporary helper for a function / event: no salary, just name, mobile and an ID card */
  temporary: boolean;
  /** the function / event the helper is for */
  eventName: string;
  /** the ID card is valid until this date */
  validTill: string;
  docs: DocMeta[];
  payments: SPay[];
};

export type SStaffInput = Omit<SStaff, "id" | "docs" | "payments"> & { id?: string };

export const SUPPORT_ROLES = [
  "Chief Cook (Bawarchi)",
  "Cook",
  "Cook Helper",
  "Peon (Chaprasi)",
  "Watchman (Chowkidar)",
  "Cleaner / Sweeper",
  "Driver",
  "Other",
];
export const SUPPORT_DOCS = ["Aadhaar Card", "PAN Card", "Photograph", "Appointment Letter", "Police Verification", "Other"];

export const supportDocKey = (staffId: string, docId: string) => `support:${staffId}:${docId}`;

type State = { staff: SStaff[]; loaded: boolean; error: string };
let state: State = { staff: [], loaded: false, error: "" };
const subs = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const useSupportStaff = (): State => useSyncExternalStore(subscribe, () => state);

/* ---------------- demo mode storage ---------------- */
const LS_KEY = "drlm_support_staff";
function readLocal(): SStaff[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
    // records saved before temporary helpers existed have no such fields
    return Array.isArray(v) ? (v as SStaff[]).map((x) => ({ ...x, temporary: !!x.temporary, eventName: x.eventName ?? "", validTill: x.validTill ?? "", bankName: x.bankName ?? "", accountHolder: x.accountHolder ?? "", accountNumber: x.accountNumber ?? "", ifsc: x.ifsc ?? "" })) : [];
  } catch {
    return [];
  }
}
function writeLocal(list: SStaff[]) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}
const sortByName = (l: SStaff[]) => [...l].sort((a, b) => a.name.localeCompare(b.name));
const localChange = (fn: (list: SStaff[]) => SStaff[]) => {
  const next = sortByName(fn(readLocal()));
  writeLocal(next);
  set({ staff: next });
};

/* ---------------- server mapping ---------------- */
type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const s = (v: unknown) => (v == null ? "" : String(v));

function fromServer(v: R): SStaff {
  const t = v.staff as R;
  const id = s(t.id);
  return {
    id,
    name: s(t.name),
    role: s(t.role),
    mobile: s(t.mobile),
    address: s(t.address),
    dob: s(t.dob),
    joinedAt: s(t.joinedAt),
    aadhaar: s(t.aadhaar),
    pan: s(t.pan),
    bankName: s(t.bankName),
    accountHolder: s(t.accountHolder),
    accountNumber: s(t.accountNumber),
    ifsc: s(t.ifsc),
    salary: Number(t.salary ?? 0),
    active: t.active !== false,
    notes: s(t.notes),
    temporary: t.temporary === true,
    eventName: s(t.eventName),
    validTill: s(t.validTill),
    docs: ((v.documents as R[]) ?? []).map((d): DocMeta => {
      const did = s(d.id);
      registerFile(supportDocKey(id, did), d.fileId);
      return { id: did, label: s(d.label), name: s(d.fileName) || "document", type: s(d.contentType), size: Number(d.sizeBytes ?? 0), addedAt: s(d.addedAt) };
    }),
    payments: ((v.payments as R[]) ?? []).map(
      (p): SPay => ({
        id: s(p.id),
        forMonth: s(p.forMonth),
        amount: Number(p.amount ?? 0),
        paidOn: s(p.paidOn),
        note: s(p.note),
        mode: s(p.mode),
        base: Number(p.base ?? 0),
        absentDays: Number(p.absentDays ?? 0),
        absentDeduction: Number(p.absentDeduction ?? 0),
        otherDeduction: Number(p.otherDeduction ?? 0),
        bonus: Number(p.bonus ?? 0),
      })
    ),
  };
}

const body = (t: SStaffInput) => ({
  name: t.name.trim(),
  role: t.role.trim(),
  mobile: t.mobile || "",
  address: t.address || null,
  dob: t.dob || null,
  joinedAt: t.joinedAt || null,
  aadhaar: t.aadhaar || "",
  pan: t.pan || "",
  bankName: t.bankName || null,
  accountHolder: t.accountHolder || null,
  accountNumber: t.accountNumber || "",
  ifsc: t.ifsc || "",
  salary: t.salary || 0,
  notes: t.notes || null,
  active: t.active,
  temporary: t.temporary,
  eventName: t.eventName || null,
  validTill: t.temporary ? t.validTill || null : null,
});

export async function loadSupportStaff(): Promise<void> {
  if (!SERVER) {
    set({ staff: sortByName(readLocal()), loaded: true, error: "" });
    return;
  }
  try {
    const list = await api<R[]>("GET", "/api/admin/support-staff");
    set({ staff: list.map(fromServer), loaded: true, error: "" });
  } catch (e) {
    set({ loaded: true, error: errorText(e) });
  }
}

/** Every writer returns an error text, or "" when it worked. */
async function run(server: () => Promise<unknown>, local: () => void | Promise<void>): Promise<string> {
  try {
    if (SERVER) {
      await server();
      await loadSupportStaff();
    } else {
      await local();
    }
    return "";
  } catch (e) {
    return e instanceof Error && !SERVER ? e.message : errorText(e);
  }
}

/** A document picked in the form — uploaded right after the staff record is saved. */
export type StagedDoc = { label: string; file: File };

async function uploadDocServer(staffId: string, label: string, file: File) {
  const fd = new FormData();
  fd.append("label", label);
  fd.append("file", file);
  await api("POST", `/api/admin/support-staff/${staffId}/documents`, undefined, { form: fd });
}

async function uploadDocLocal(staffId: string, label: string, file: File) {
  const doc = await readDocument(file);
  const id = uid("doc");
  await putFile(supportDocKey(staffId, id), doc.data);
  localChange((list) =>
    list.map((x) =>
      x.id === staffId ? { ...x, docs: [...x.docs, { id, label, name: doc.name, type: doc.type, size: doc.size, addedAt: new Date().toISOString() }] } : x
    )
  );
}

/**
 * Saves the staff record, then uploads the documents picked in the form.
 *  error : the record itself could not be saved (the form stays open)
 *  warn  : the record is saved but some documents could not be uploaded (they can be added again from Open → Documents)
 */
export async function saveSupportStaff(t: SStaffInput, docs: StagedDoc[] = []): Promise<{ error: string; warn: string; id: string }> {
  let id = t.id ?? "";
  try {
    if (SERVER) {
      const saved = t.id ? await api<R>("PUT", `/api/admin/support-staff/${t.id}`, body(t)) : await api<R>("POST", "/api/admin/support-staff", body(t));
      id = s(saved?.id ?? t.id);
    } else {
      id = t.id ?? uid("sup");
      localChange((list) =>
        t.id
          ? list.map((x) => (x.id === t.id ? { ...x, ...t, id: x.id } : x))
          : [...list, { ...t, id, joinedAt: t.joinedAt || new Date().toISOString().slice(0, 10), docs: [], payments: [] }]
      );
    }
  } catch (e) {
    return { error: e instanceof Error && !SERVER ? e.message : errorText(e), warn: "", id: "" };
  }
  const failed: string[] = [];
  for (const d of docs) {
    try {
      if (SERVER) await uploadDocServer(id, d.label, d.file);
      else await uploadDocLocal(id, d.label, d.file);
    } catch {
      failed.push(`${d.label} (${d.file.name})`);
    }
  }
  if (SERVER) await loadSupportStaff();
  return { error: "", id, warn: failed.length ? `Saved, but ${failed.join(", ")} could not be uploaded. Add ${failed.length === 1 ? "it" : "them"} again from Open → Documents.` : "" };
}

export const deleteSupportStaff = (st: SStaff) =>
  run(
    () => api("DELETE", `/api/admin/support-staff/${st.id}`),
    async () => {
      for (const d of st.docs) await delFile(supportDocKey(st.id, d.id));
      localChange((list) => list.filter((x) => x.id !== st.id));
    }
  );

export const addSupportDoc = (st: SStaff, label: string, file: File) =>
  run(
    () => uploadDocServer(st.id, label, file),
    () => uploadDocLocal(st.id, label, file)
  );

export const removeSupportDoc = (st: SStaff, d: DocMeta) =>
  run(
    () => api("DELETE", `/api/admin/support-staff/${st.id}/documents/${d.id}`),
    async () => {
      await delFile(supportDocKey(st.id, d.id));
      localChange((list) => list.map((x) => (x.id === st.id ? { ...x, docs: x.docs.filter((y) => y.id !== d.id) } : x)));
    }
  );

export const addSupportPayment = (st: SStaff, p: SPayInput) =>
  run(
    () =>
      api("POST", `/api/admin/support-staff/${st.id}/payments`, {
        forMonth: p.forMonth,
        paidOn: p.paidOn || null,
        note: p.note || null,
        mode: p.mode || null,
        base: p.base,
        absentDays: p.absentDays || 0,
        otherDeduction: p.otherDeduction || 0,
        bonus: p.bonus || 0,
      }),
    () => {
      const c = calcSupportSalary(p.base, p.forMonth, p.absentDays, p.otherDeduction, p.bonus);
      if (c.net < 0) throw new Error("Deductions are more than the salary");
      const rec: SPay = {
        id: uid("pay"),
        forMonth: p.forMonth,
        amount: c.net,
        paidOn: p.paidOn,
        note: p.note,
        mode: p.mode,
        base: p.base,
        absentDays: p.absentDays || 0,
        absentDeduction: c.absentDeduction,
        otherDeduction: p.otherDeduction || 0,
        bonus: p.bonus || 0,
      };
      localChange((list) => list.map((x) => (x.id === st.id ? { ...x, payments: [rec, ...x.payments].sort((a, b) => b.forMonth.localeCompare(a.forMonth)) } : x)));
    }
  );

export const removeSupportPayment = (st: SStaff, p: SPay) =>
  run(
    () => api("DELETE", `/api/admin/support-staff/${st.id}/payments/${p.id}`),
    () => localChange((list) => list.map((x) => (x.id === st.id ? { ...x, payments: x.payments.filter((y) => y.id !== p.id) } : x)))
  );
