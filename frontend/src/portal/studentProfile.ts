import { SERVER, api } from "../api/client";
import { ids } from "../api/server";
import type { Student } from "./db";

/**
 * Extra details of a student (the same boxes the online admission form has): address parts, parents,
 * education. One flat map of short texts — in the server it is one encrypted JSON column of the student.
 */
export type Profile = Record<string, string>;

/** Demo mode keeps it on the student record; server mode reads it on demand (it is not part of the student list). */
export async function loadStudentProfile(st: Student): Promise<Profile> {
  const n = ids.student.get(st.id);
  if (!SERVER || n == null) return st.profile ?? {};
  return (await api<Profile>("GET", `/api/admin/students/${n}/profile`)) ?? {};
}

export const CERTS = ["Hifz", "Alimiyat", "Fazilat", "Iftaa"];
export const YEARS = Array.from({ length: 17 }, (_, i) => String(new Date().getFullYear() - i));

export const certList = (p: Profile): string[] => (p.certificates ? p.certificates.split(",").filter(Boolean) : []);

/** Drops empty values so only filled boxes are stored. */
export const cleanProfile = (p: Profile): Profile =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [k, (v ?? "").trim()] as const).filter(([, v]) => v));

/** Rows for the read-only student card. */
export function profileSections(p: Profile): { title: string; rows: [string, string][] }[] {
  const rupees = (v?: string) => (v ? `₹ ${Number(v).toLocaleString("en-IN")}` : "");
  const spaced = (v?: string) => (v ?? "").replace(/(\d{4})(?=\d)/g, "$1 ").trim();
  const all: { title: string; rows: [string, string][] }[] = [
    {
      title: "Personal & address",
      rows: [
        ["Gender", p.gender ?? ""],
        ["Email", p.email ?? ""],
        ["Mohalla / area", p.mohalla ?? ""],
        ["Corporation / Gram Panchayat", p.corporation ?? ""],
        ["City / village", p.city ?? ""],
        ["Taluqa", p.taluqa ?? ""],
        ["District", p.district ?? ""],
        ["State", p.state ?? ""],
        ["PIN code", p.pin ?? ""],
      ],
    },
    {
      title: "Father",
      rows: [
        ["Occupation", p.fOccupation ?? ""],
        ["Qualification", p.fQualification ?? ""],
        ["Annual income", rupees(p.fIncome)],
        ["Mobile", p.fMobile ?? ""],
        ["Aadhaar", spaced(p.fAadhaar)],
        ["PAN", p.fPan ?? ""],
      ],
    },
    {
      title: "Mother",
      rows: [
        ["Name", p.mName ?? ""],
        ["Occupation", p.mOccupation ?? ""],
        ["Qualification", p.mQualification ?? ""],
        ["Annual income", rupees(p.mIncome)],
        ["Mobile", p.mMobile ?? ""],
        ["Aadhaar", spaced(p.mAadhaar)],
        ["PAN", p.mPan ?? ""],
      ],
    },
    {
      title: "Education",
      rows: [
        ["Studied in a madrasa before", p.hasMadrasa ?? ""],
        ["Previous madrasa", p.prevMadrasa ?? ""],
        ["Year last attended", p.yearLast ?? ""],
        ["Course / study details", p.course ?? ""],
        ["Certificates", certList(p).join(", ")],
        ["Studied in modern school", p.modern ?? ""],
        ["School name", p.schoolName ?? ""],
        ["Medium", p.medium ?? ""],
        ["Standard / class", p.standard ?? ""],
        ["TC / marksheet", p.tc ?? ""],
      ],
    },
  ];
  return all.filter((s) => s.rows.some(([, v]) => v));
}
