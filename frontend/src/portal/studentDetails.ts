/**
 * Everything the public admission form collects that the Student record has no column of its own for
 * (gender / Aadhaar still live in the Notes, as before). Kept as one JSON text in `Student.details`,
 * so the "Add student" form can hold the same boxes as the website's admission form.
 */
export type ParentDetails = {
  fullName: string;
  occupation: string;
  qualification: string;
  income: string;
  mobile: string;
  aadhaar: string;
  pan: string;
};

export type StudentDetails = {
  email: string;
  mohalla: string;
  corporation: string;
  city: string;
  taluqa: string;
  district: string;
  state: string;
  pin: string;
  father: ParentDetails;
  mother: ParentDetails;
  /** "Yes" | "No" | "" — studied in a madrasa before */
  hasMadrasa: string;
  prevMadrasa: string;
  yearLast: string;
  course: string;
  /** "Yes" | "No" | "" — studies in a school */
  modern: string;
  schoolName: string;
  medium: string;
  standard: string;
  tc: string;
};

const parent = (): ParentDetails => ({ fullName: "", occupation: "", qualification: "", income: "", mobile: "", aadhaar: "", pan: "" });

export const emptyDetails = (): StudentDetails => ({
  email: "",
  mohalla: "",
  corporation: "",
  city: "",
  taluqa: "",
  district: "",
  state: "Maharashtra",
  pin: "",
  father: parent(),
  mother: parent(),
  hasMadrasa: "",
  prevMadrasa: "",
  yearLast: "",
  course: "",
  modern: "",
  schoolName: "",
  medium: "",
  standard: "",
  tc: "",
});

/** Reads the stored JSON; anything missing or broken falls back to empty boxes. */
export function readDetails(raw: string | undefined | null): StudentDetails {
  const base = emptyDetails();
  if (!raw) return base;
  try {
    const j = JSON.parse(raw) as Partial<StudentDetails>;
    return { ...base, ...j, father: { ...base.father, ...(j.father ?? {}) }, mother: { ...base.mother, ...(j.mother ?? {}) } };
  } catch {
    return base;
  }
}

const parentFilled = (p: ParentDetails) => Object.values(p).some((v) => v.trim());

/** Text to store — empty string when nothing was filled in (so students without extras stay clean). */
export function writeDetails(d: StudentDetails): string {
  const { father, mother, ...flat } = d;
  const anyFlat = Object.entries(flat).some(([k, v]) => v.trim() && !(k === "state" && v === "Maharashtra"));
  if (!anyFlat && !parentFilled(father) && !parentFilled(mother)) return "";
  return JSON.stringify(d);
}

/* ---- bridge to the flat `Student.profile` map the server stores (see studentProfile.ts) ---- */

const P_FLAT = ["email", "mohalla", "corporation", "city", "taluqa", "district", "state", "pin", "hasMadrasa", "prevMadrasa", "yearLast", "course", "modern", "schoolName", "medium", "standard", "tc"] as const;
const P_PARENT = ["occupation", "qualification", "income", "mobile", "aadhaar", "pan"] as const;
const cap = (k: string) => k.charAt(0).toUpperCase() + k.slice(1);

/** flat profile (as stored) -> the nested boxes of the form */
export function profileToDetails(p: Record<string, string> | undefined | null): StudentDetails {
  const d = emptyDetails();
  const src = p ?? {};
  for (const k of P_FLAT) if (src[k] !== undefined) d[k] = src[k];
  for (const k of P_PARENT) {
    if (src["f" + cap(k)] !== undefined) d.father[k] = src["f" + cap(k)];
    if (src["m" + cap(k)] !== undefined) d.mother[k] = src["m" + cap(k)];
  }
  if (src.mName !== undefined) d.mother.fullName = src.mName;
  return d;
}

/** the form's boxes -> flat profile; `base` keeps keys the form does not edit (certificates …). Empty values are kept so they can clear old ones. */
export function detailsToProfile(d: StudentDetails, base?: Record<string, string>, extra?: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = { ...(base ?? {}), ...(extra ?? {}) };
  for (const k of P_FLAT) out[k] = (d[k] ?? "").trim();
  for (const k of P_PARENT) {
    out["f" + cap(k)] = (d.father[k] ?? "").trim();
    out["m" + cap(k)] = (d.mother[k] ?? "").trim();
  }
  out.mName = (d.mother.fullName ?? "").trim();
  if (out.state === "Maharashtra") out.state = "Maharashtra";
  return out;
}
