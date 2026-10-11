import { bump, todayStr, update, type Student, type StudentInput } from "./db";
import { buildCsv, parseTable, toIso } from "./boxIO";

/**
 * Import / export of the Student register as a CSV file (opens and saves in Excel).
 *  - understands the columns of the "Madarsa Student Register" Excel sheet
 *    (Full Name, Date of Birth2, Gender, Aadhar Number (Student), Father's Name, Contact Number ...)
 *  - understands the file this portal downloads
 *  - Gender and Aadhaar have no field of their own in the database, so they are kept in the student's Notes
 *    as "Gender: Male | Aadhaar: 1234 5678 9012" (searchable, and nothing needs to change on the server)
 */

/* ---------------- Gender / Aadhaar kept inside notes ---------------- */
export const fmtAadhaar = (d: string) => d.replace(/(\d{4})(?=\d)/g, "$1 ").trim();

export function readExtra(notes: string): { gender: string; aadhaar: string; rest: string } {
  const gender = notes.match(/Gender:\s*([A-Za-z]+)/i)?.[1] ?? "";
  const aadhaar = (notes.match(/Aadhaar:\s*([\d ]{12,14})/i)?.[1] ?? "").replace(/\D/g, "");
  const rest = notes
    .replace(/Gender:\s*[A-Za-z]+/i, "")
    .replace(/Aadhaar:\s*[\d ]{12,14}/i, "")
    .split("|")
    .map((x) => x.trim())
    .filter(Boolean)
    .join(" | ");
  return { gender, aadhaar, rest };
}

export function buildNotes(gender: string, aadhaar: string, rest: string): string {
  return [gender && `Gender: ${gender}`, aadhaar && `Aadhaar: ${fmtAadhaar(aadhaar)}`, rest].filter(Boolean).join(" | ");
}

/* ---------------- export ---------------- */
export const EXPORT_HEAD = [
  "Student ID", "Full Name", "Father's Name", "Date of Birth", "Gender", "Aadhaar Number", "Mobile", "Programme",
  "Joined On", "Course End", "Hostel (Yes/No)", "Address", "Status", "Notes",
];

const dmy = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);

export function studentsToCsv(list: Student[]): string {
  return buildCsv([
    EXPORT_HEAD,
    ...list.map((s) => {
      const x = readExtra(s.notes || "");
      return [s.id, s.name, s.fatherName, dmy(s.dob), s.profile?.gender || x.gender, x.aadhaar ? fmtAadhaar(x.aadhaar) : "", s.mobile, s.program, dmy(s.joinedAt), dmy(s.courseEnd), s.hostel ? "Yes" : "No", s.address, s.status, x.rest];
    }),
  ]);
}

export function sampleCsv(): string {
  return buildCsv([
    EXPORT_HEAD.slice(0, 12),
    ["", "Md. Pyare", "Abdul Rehman", "04/06/2014", "Male", "9127 0654 1430", "9876543210", "Nazra Quran", "01/04/2026", "", "No", "Jalna"],
  ]);
}

/* ---------------- import ---------------- */
export type ImportRow = { line: number; student: StudentInput; aadhaar: string; warnings: string[] };

const ALIASES: Record<string, string[]> = {
  id: ["studentid", "id", "admissionnumber", "admissionno", "admno"],
  name: ["fullname", "studentname", "name"],
  father: ["fathersname", "fathername", "fatherguardian", "father"],
  dob: ["dateofbirth", "dateofbirth2", "dob", "birthdate"],
  gender: ["gender", "sex"],
  aadhaar: ["aadhaarnumber", "aadharnumberstudent", "aadhaarnumberstudent", "aadharnumber", "studentaadhaar", "aadhaar", "aadhar"],
  mobile: ["mobile", "mobileno", "contactnumber", "contact", "phone", "fathersmobilenumber"],
  program: ["programme", "program", "selectprogram"],
  joined: ["joinedon", "joiningdate", "dateofjoining", "admissiondate"],
  courseEnd: ["courseend", "courseends", "expectedcoursecompletion"],
  hostel: ["hostelyesno", "hostel"],
  address: ["address"],
  area: ["mohallaarea", "mohalla"],
  city: ["city"],
  status: ["status"],
  notes: ["notes", "remarks"],
};

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export function rowsFromText(text: string, defaultProgram: string): { rows: ImportRow[]; error?: string } {
  return rowsFromTable(parseTable(text), defaultProgram);
}

export function rowsFromTable(table: string[][], defaultProgram: string): { rows: ImportRow[]; error?: string } {
  if (table.length < 2) return { rows: [], error: "The file has no data rows." };
  const head = table[0].map(norm);
  const col: Record<string, number> = {};
  for (const [k, names] of Object.entries(ALIASES)) {
    const i = head.findIndex((h) => names.includes(h));
    if (i >= 0) col[k] = i;
  }
  if (col.name === undefined)
    return { rows: [], error: "Column “Full Name” was not found in the first row. Download the sample file to see the format." };

  const get = (r: string[], k: string) => (col[k] === undefined ? "" : clean(r[col[k]] ?? ""));
  const rows: ImportRow[] = [];

  table.slice(1).forEach((r, idx) => {
    const warnings: string[] = [];
    const name = get(r, "name");
    if (!name) return; // empty line

    const rawDob = get(r, "dob");
    const dob = toIso(rawDob);
    if (rawDob && !dob) warnings.push(`date of birth “${rawDob}” not understood — left blank`);

    const rawAadhaar = get(r, "aadhaar");
    let aadhaar = rawAadhaar.replace(/\D/g, "");
    if (rawAadhaar && aadhaar.length !== 12) { warnings.push(`Aadhaar “${rawAadhaar}” is not 12 digits — kept as written in notes`); aadhaar = ""; }

    let digits = get(r, "mobile").replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    const rawMobile = get(r, "mobile");
    let mobile = "";
    if (digits.length === 10) mobile = digits;
    else if (rawMobile) warnings.push(`mobile “${rawMobile}” is not 10 digits — left blank`);

    const g = get(r, "gender").toLowerCase();
    const gender = g.startsWith("m") ? "Male" : g.startsWith("f") ? "Female" : "";

    const addr = [get(r, "address"), get(r, "area"), get(r, "city")].filter(Boolean).join(", ");
    const rawJoined = get(r, "joined");
    const joinedAt = toIso(rawJoined);
    if (rawJoined && !joinedAt) warnings.push(`joining date “${rawJoined}” not understood — today used`);
    const courseEnd = toIso(get(r, "courseEnd"));

    const st = get(r, "status").toLowerCase();
    const hs = get(r, "hostel").toLowerCase();
    let notes = buildNotes(gender, aadhaar, get(r, "notes"));
    if (rawAadhaar && !aadhaar) notes = buildNotes(gender, "", [`Aadhaar (as written): ${rawAadhaar}`, get(r, "notes")].filter(Boolean).join(" | "));

    rows.push({
      line: idx + 2,
      aadhaar,
      warnings,
      student: {
        id: get(r, "id").toUpperCase().startsWith("STU-") ? get(r, "id").toUpperCase() : undefined,
        appNo: "",
        name: cut(name, 120),
        fatherName: cut(get(r, "father"), 120),
        mobile,
        dob,
        photo: "",
        address: cut(addr, 500),
        program: cut(get(r, "program") || defaultProgram, 60),
        teacherId: "",
        hostel: hs.startsWith("y"),
        roomId: "",
        joinedAt: joinedAt || todayStr(),
        courseEnd,
        status: st.startsWith("release") ? "Released" : "Active",
        releasedAt: "",
        releaseReason: "",
        releaseRemarks: "",
        notes: cut(notes, 1000),
      },
    });
  });
  return { rows };
}

/* ---------------- matching + saving ---------------- */
const nameKey = (name: string, dob: string) => `${name.toLowerCase().replace(/[^a-z0-9]/g, "")}|${dob}`;

/** an imported row matches a student already in the portal by Student ID, then Aadhaar, then name + date of birth */
export function findExisting(list: Student[], row: ImportRow): Student | undefined {
  const st = row.student;
  if (st.id) { const a = list.find((x) => x.id === st.id); if (a) return a; }
  if (row.aadhaar) { const a = list.find((x) => readExtra(x.notes || "").aadhaar === row.aadhaar); if (a) return a; }
  if (st.dob) return list.find((x) => x.dob === st.dob && nameKey(x.name, x.dob) === nameKey(st.name, st.dob));
  return undefined;
}

export function importStudents(items: ImportRow[], who: string, updateExisting: boolean): { added: number; updated: number; skipped: number } {
  const res = { added: 0, updated: 0, skipped: 0 };
  update(
    (c) => {
      const used = new Set(c.students.map((x) => x.id));
      items.forEach((it) => {
        const old = findExisting(c.students, it);
        if (old) {
          if (!updateExisting) { res.skipped++; return; }
          // only fill what the file actually has — never blank out what is already saved
          const s = it.student;
          const ox = readExtra(old.notes || "");
          const nx = readExtra(s.notes || "");
          old.name = s.name || old.name;
          old.fatherName = s.fatherName || old.fatherName;
          old.dob = s.dob || old.dob;
          old.mobile = s.mobile || old.mobile;
          old.address = s.address || old.address;
          old.notes = buildNotes(nx.gender || ox.gender, nx.aadhaar || ox.aadhaar, [ox.rest, nx.rest].filter((v, i, a) => v && a.indexOf(v) === i).join(" | "));
          res.updated++;
          return;
        }
        let id = it.student.id && !used.has(it.student.id) ? it.student.id : "";
        while (!id) {
          const n = bump(c, "student");
          const cand = `STU-${new Date().getFullYear()}-${String(n).padStart(3, "0")}`;
          if (!used.has(cand)) id = cand;
        }
        used.add(id);
        c.students.push({ ...it.student, id } as Student);
        res.added++;
      });
    },
    who,
    `Imported students from file — ${items.length} row(s)`
  );
  return res;
}
