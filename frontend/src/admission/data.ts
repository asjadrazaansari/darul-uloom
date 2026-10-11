import { ORG } from "../content";
import { putFile } from "../portal/files";

export type StudentInfo = {
  fullName: string;
  dob: string;
  gender: string;
  contact: string;
  email: string;
  photo: string;
};

export type AddressInfo = {
  address: string;
  mohalla: string;
  corporation: string;
  city: string;
  taluqa: string;
  district: string;
  state: string;
  pin: string;
};

export type ParentInfo = {
  fullName: string;
  occupation: string;
  qualification: string;
  income: string;
  mobile: string;
  aadhaar: string;
  pan: string;
};

export type EducationInfo = {
  /** "Yes" | "No" — whether the student studied in a madrasa before */
  hasMadrasa: string;
  prevMadrasa: string;
  yearLast: string;
  course: string;
  certificates: string[];
  modern: string;
  schoolName: string;
  medium: string;
  standard: string;
  tc: string;
};

export type Declarations = {
  student: boolean;
  parent: boolean;
  studentAt: string;
  parentAt: string;
};

export type DocFile = {
  name: string;
  type: string;
  size: number;
  /** data URL — kept in memory for this session, not written to storage */
  data: string;
};

export type Draft = {
  student: StudentInfo;
  address: AddressInfo;
  father: ParentInfo;
  mother: ParentInfo;
  education: EducationInfo;
  program: string;
  documents: Record<string, DocFile>;
  declarations: Declarations;
};

export type Application = Draft & {
  appNo: string;
  submittedAt: string;
  status: string;
  remarks?: string;
  decidedAt?: string;
};

const emptyParent = (): ParentInfo => ({
  fullName: "",
  occupation: "",
  qualification: "",
  income: "",
  mobile: "",
  aadhaar: "",
  pan: "",
});

export function emptyDraft(program = ""): Draft {
  return {
    student: { fullName: "", dob: "", gender: "Male", contact: "", email: "", photo: "" },
    address: {
      address: "",
      mohalla: "",
      corporation: "",
      city: "",
      taluqa: "",
      district: "",
      state: "Maharashtra",
      pin: "",
    },
    father: emptyParent(),
    mother: emptyParent(),
    education: {
      hasMadrasa: "",
      prevMadrasa: "",
      yearLast: "",
      course: "",
      certificates: [],
      modern: "",
      schoolName: "",
      medium: "",
      standard: "",
      tc: "",
    },
    program,
    documents: {},
    declarations: { student: false, parent: false, studentAt: "", parentAt: "" },
  };
}

/** An empty application — used to print the blank admission form from the admin dashboard. */
export function emptyApplication(): Application {
  const d = emptyDraft("");
  return {
    ...d,
    student: { ...d.student, gender: "" },
    address: { ...d.address, state: "" },
    appNo: "",
    submittedAt: "",
    status: "",
  };
}

const KEY = "drlm_applications";
const SEQ = "drlm_seq";

export function loadApplications(): Record<string, Application> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}") as Record<string, Application>;
  } catch {
    return {};
  }
}

export function saveApplication(app: Application) {
  const all = loadApplications();
  // keep only file names / sizes in storage — the heavy file data stays out
  const slimDocs: Record<string, DocFile> = {};
  Object.entries(app.documents).forEach(([k, v]) => {
    slimDocs[k] = { ...v, data: "" };
    // the real file goes to IndexedDB so the office can review it in the admin portal
    if (v.data) void putFile(`app:${app.appNo}:${k}`, v.data);
  });
  all[app.appNo] = { ...app, documents: slimDocs };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    try {
      all[app.appNo] = { ...app, documents: slimDocs, student: { ...app.student, photo: "" } };
      localStorage.setItem(KEY, JSON.stringify(all));
    } catch {
      /* storage unavailable */
    }
  }
}

/* ------------------------------------------------------------------ */
/*  Documents                                                          */
/* ------------------------------------------------------------------ */
/** Photograph of either parent / guardian (any one of them is enough). */
export const PARENT_PHOTO = "Parent / Guardian Photograph";

/** Address proof — any ONE of these two is enough. */
export const EITHER_DOCS = ["Ration Card", "Electricity Bill"];

type DocHolder = Pick<Draft, "student" | "documents" | "education">;

export function hasDoc(d: DocHolder, name: string): boolean {
  if (name === "Student Photograph") return !!d.student.photo;
  return !!d.documents[name]?.name;
}

export function docRequired(d: DocHolder, name: string): boolean {
  if (EITHER_DOCS.includes(name)) return false; // handled as a pair
  if (name === "Previous School TC / Marksheet") return d.education.modern === "Yes";
  if (name === "Madrasa Certificates") {
    return !!(d.education.prevMadrasa.trim() || d.education.certificates.length);
  }
  return true;
}

export function docTagFor(d: DocHolder, name: string): string {
  if (EITHER_DOCS.includes(name)) return "Any one";
  if (name === PARENT_PHOTO) return "Father or Mother";
  if (name === "Previous School TC / Marksheet") return d.education.modern === "Yes" ? "Required" : "If school studied";
  if (name === "Madrasa Certificates") return docRequired(d, name) ? "Required" : "If madrasa studied";
  return "Required";
}

/** Status text for the acknowledgement slip. */
export function docStatus(d: DocHolder, name: string): "Submitted" | "Optional" | "N/A" | "Not Submitted" {
  if (hasDoc(d, name)) return "Submitted";
  if (EITHER_DOCS.includes(name)) {
    const other = EITHER_DOCS.find((x) => x !== name) as string;
    return hasDoc(d, other) ? "Optional" : "Not Submitted";
  }
  if (!docRequired(d, name) && name !== "Student Photograph") return "N/A";
  return "Not Submitted";
}

export function fmtSize(n: number) {
  if (!n) return "";
  return n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`;
}

const MAX_PDF = 1.5 * 1024 * 1024;
const MAX_IMG = 12 * 1024 * 1024;

/** Reads an uploaded document (photo or PDF). Images are compressed. */
export async function readDocument(file: File): Promise<DocFile> {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (isPdf) {
    if (file.size > MAX_PDF) throw new Error("PDF is too large — please keep it under 1.5 MB");
    const data = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onerror = () => rej(new Error("Could not read this file"));
      r.onload = () => res(String(r.result));
      r.readAsDataURL(file);
    });
    return { name: file.name, type: "application/pdf", size: file.size, data };
  }
  if (!file.type.startsWith("image/")) throw new Error("Please upload a photo (JPG / PNG) or a PDF");
  if (file.size > MAX_IMG) throw new Error("Image is too large — please choose a smaller photo");
  const data = await resizeImage(file, 1100);
  return { name: file.name, type: "image/jpeg", size: Math.round((data.length * 3) / 4), data };
}

export function nextAppNo() {
  let n = 122;
  try {
    n = parseInt(localStorage.getItem(SEQ) || "122", 10) || 122;
  } catch {
    /* ignore */
  }
  n += 1;
  try {
    localStorage.setItem(SEQ, String(n));
  } catch {
    /* ignore */
  }
  return `${ORG.appPrefix}${String(n).padStart(6, "0")}`;
}

export const digits = (s: string) => s.replace(/\D/g, "");

export function maskAadhaar(a: string) {
  const d = digits(a);
  if (!d) return "Not Provided";
  return `XXXX XXXX ${d.slice(-4)}`;
}

export function maskPan(p: string) {
  const v = p.trim().toUpperCase();
  if (!v) return "Not Submitted";
  if (v.length < 6) return v;
  return `${v.slice(0, 3)}XXXXX${v.slice(-2)}`;
}

export function formatINR(v: string) {
  const d = digits(v);
  if (!d) return "—";
  return `₹ ${Number(d).toLocaleString("en-IN")}`;
}

export function calcAge(dob: string) {
  if (!dob) return "";
  const b = new Date(dob);
  if (Number.isNaN(b.getTime())) return "";
  const now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
  return a >= 0 ? `${a} years` : "";
}

export function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });
}

export function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
}

export function fmtStamp(iso: string) {
  if (!iso) return "—";
  return `${new Date(iso).toLocaleDateString("en-GB")} ${fmtTime(iso)}`;
}

export function fmtDob(dob: string) {
  if (!dob) return "—";
  const [y, m, d] = dob.split("-");
  return `${d}/${m}/${y}`;
}

export function resizeImage(file: File, max = 360): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("image"));
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        const ctx = c.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
