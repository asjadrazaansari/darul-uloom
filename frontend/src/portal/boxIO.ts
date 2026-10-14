import { BOX_CONDITIONS, todayStr, type BoxInput, type SadqaBox } from "./db";

/**
 * Import / export of the Sadqa Box register as a CSV file (opens and saves in Excel).
 *  - reads comma, semicolon or TAB separated files (Airtable / Excel "Save as CSV")
 *  - understands both the Airtable "Box Registry" columns and the columns of the file this portal downloads
 */

/* ---------------- CSV text <-> table ---------------- */
export function parseTable(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const delim = count("\t") >= count(",") && count("\t") >= count(";") && count("\t") > 0 ? "\t" : count(";") > count(",") ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"') {
        if (src[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") q = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const esc = (v: string | number): string => {
  let s = String(v ?? "");
  if (/^[=+@-]/.test(s) && typeof v === "string" && !/^[-+]?\d[\d.,\s]*$/.test(s)) s = `'${s}`; // stop Excel treating text as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const unesc = (s: string) => (/^'[=+@-]/.test(s) ? s.slice(1) : s);

export function buildCsv(rows: (string | number)[][]): string {
  return "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
}

export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------------- export ---------------- */
export const EXPORT_HEAD = ["Box Number", "Holder Name", "Mobile", "Place", "Area", "Address", "Issued On", "Collection Schedule", "Status", "Notes", "Who Inspected", "Box Place", "Last Inspected Date", "Condition", "Total Collected (Rs)", "Last Collection"];

const dmy = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);

export function boxesToCsv(boxes: SadqaBox[], total: (id: string) => number, last: (id: string) => string): string {
  return buildCsv([
    EXPORT_HEAD,
    ...boxes.map((b) => [b.serial, b.holderName, b.mobile, b.place, b.area, b.address, dmy(b.issuedOn), b.frequency, b.status, b.notes, b.inspectedBy ?? "", b.boxPlace ?? "", dmy(b.lastInspected ?? ""), b.condition ?? "", total(b.id), dmy(last(b.id))]),
  ]);
}

export function sampleCsv(): string {
  return buildCsv([
    EXPORT_HEAD.slice(0, 14),
    ["BX-001", "Gulam Jilani Misbahi", "9423652786", "Shop", "Mangal Bazar", "Main Road, Jalna", "13/06/2026", "Every month", "Active", "Any note", "Sameer Shaikh", "Office", "13/06/2026", "Good"],
  ]);
}

/* ---------------- import ---------------- */
export type ImportRow = { line: number; box: BoxInput; warnings: string[] };

const ALIASES: Record<string, string[]> = {
  serial: ["boxnumber", "serial", "serialno", "boxno", "boxid", "srno"],
  holder: ["holdername", "holder", "name"],
  assignedTo: ["assignedto"],
  locationName: ["locationname"],
  area: ["specificarea", "area"],
  address: ["completeaddress", "address"],
  date: ["assignmentdate", "issuedon", "issueddate", "issuedate", "date"],
  staff: ["assignedstaffname", "staff", "staffname", "whoinspected", "inspectedby"],
  phone: ["primarycontactphone", "mobile", "phone", "mobileno", "contact"],
  boxPlace: ["boxplace", "boxlocation"],
  place: ["place"],
  inspDate: ["lastinspectiondate", "lastinspecteddate", "lastinspected"],
  inspNotes: ["inspectionnotes"],
  condition: ["boxcondition", "condition"],
  status: ["status"],
  frequency: ["collectionschedule", "frequency", "schedule"],
  notes: ["notes", "remarks"],
};

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, "");
const clean = (s: string) => unesc(s.replace(/\s+/g, " ").trim());
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

function mkIso(y: number, m: number, d: number): string {
  const t = new Date(y, m - 1, d);
  if (t.getFullYear() !== y || t.getMonth() !== m - 1 || t.getDate() !== d) return "";
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
export function toIso(v: string): string {
  const s = v.trim();
  if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return mkIso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/); // Indian style: day / month / year
  if (m) return mkIso(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  if (/^\d{5}$/.test(s)) {
    const d = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000); // Excel serial date
    return mkIso(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
  return "";
}

export function rowsFromText(text: string): { rows: ImportRow[]; error?: string } {
  const table = parseTable(text);
  if (table.length < 2) return { rows: [], error: "The file has no data rows." };
  const head = table[0].map(norm);
  const col: Record<string, number> = {};
  for (const [k, names] of Object.entries(ALIASES)) {
    const i = head.findIndex((h) => names.includes(h));
    if (i >= 0) col[k] = i;
  }
  if (col.serial === undefined && col.holder === undefined && col.assignedTo === undefined)
    return { rows: [], error: "Column “Box Number” (or “Holder Name”) was not found in the first row. Download the sample file to see the format." };

  const get = (r: string[], k: string) => (col[k] === undefined ? "" : clean(r[col[k]] ?? ""));
  const rows: ImportRow[] = [];

  table.slice(1).forEach((r, idx) => {
    const warnings: string[] = [];
    const serial = get(r, "serial").toUpperCase();
    const staff = get(r, "staff");
    const loc = get(r, "locationName");
    const boxPlace = get(r, "boxPlace");
    const holder = get(r, "holder") || get(r, "assignedTo") || loc || staff;

    // place: "place" column (our file) or Airtable "Location Name" / "Box Place"
    const place = get(r, "place") || loc || boxPlace;
    const address = get(r, "address");
    const area = get(r, "area");

    const rawDate = get(r, "date");
    let issuedOn = toIso(rawDate);
    if (rawDate && !issuedOn) warnings.push(`date “${rawDate}” not understood`);
    if (!issuedOn) issuedOn = todayStr();

    const rawPhone = get(r, "phone");
    let digits = rawPhone.replace(/\D/g, "");
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
    let mobile = "";
    const extra: string[] = [];
    if (digits.length === 10) mobile = digits;
    else if (rawPhone) { warnings.push(`phone “${rawPhone}” is not 10 digits — kept in notes`); extra.push(`Phone: ${rawPhone}`); }

    const st = get(r, "status").toLowerCase();
    const status: SadqaBox["status"] = st.includes("lost") ? "Lost" : st.includes("return") ? "Returned" : "Active";

    // Airtable-only columns have no field of their own — they are kept in the notes so nothing is lost
    const rawInsp = get(r, "inspDate");
    const insp = toIso(rawInsp);
    if (rawInsp && !insp) warnings.push(`last inspected date “${rawInsp}” not understood`);
    const rawCond = get(r, "condition");
    const cond = BOX_CONDITIONS.find((c) => c.toLowerCase() === rawCond.toLowerCase()) ?? (rawCond ? cut(rawCond, 40) : "");
    const inspNotes = get(r, "inspNotes");
    if (inspNotes && !/^no issues found/i.test(inspNotes)) extra.push(inspNotes);
    const notes = [get(r, "notes"), ...extra].filter(Boolean).join(" | ");
    if (notes.length > 300) warnings.push("notes were shortened to 300 characters");

    if (!serial && !holder && !address && !place && !area) return; // completely empty line
    if (!holder) warnings.push("no holder name — saved as “Unassigned”");

    rows.push({
      line: idx + 2,
      warnings,
      box: {
        serial: serial ? cut(serial, 30) : undefined,
        requestNo: "",
        holderName: cut(holder || "Unassigned", 120),
        mobile,
        place: cut(place, 150),
        area: cut(area, 150),
        address: cut(address, 400),
        issuedOn,
        frequency: cut(get(r, "frequency") || "Every month", 40),
        status,
        notes: cut(notes, 300),
        inspectedBy: cut(staff, 120),
        boxPlace: cut(boxPlace, 150),
        lastInspected: insp,
        condition: cond,
      },
    });
  });
  return { rows };
}
