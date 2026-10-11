import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { readDocument } from "../admission/data";
import { SERVER } from "../api/client";
import { ORG } from "../content";
import { Logo } from "../logos";
import { fmtD, roomName, teacherName, uid, update, useDb, type Student, type Teacher } from "./db";
import { getFile, putFile } from "./files";
import { addStudentDoc, loadStudentDocs, studentDocKey } from "./studentDocStore";
import { Btn, Modal, toast } from "./ui";

type State = ReturnType<typeof useDb>;

/** Everything an ID card needs, so students and teachers share one layout. */
export type IdPerson = {
  kind: "student" | "teacher";
  id: string;
  name: string;
  photo: string;
  /** where to look for the photo the person uploaded (newest first) when `photo` is empty */
  photoKeys?: string[];
  /** server mode: finds more photo keys on demand (documents are only loaded when needed) */
  moreKeys?: () => Promise<string[]>;
  title: string; // card heading
  rows: [string, string][]; // front side details
  back: [string, string][]; // back side details
  mobile: string;
  address: string;
  validTill: string;
  /** saves a new photo for this person (as their "Student Photograph" / "Photograph" document) — returns an error text, or the photo to show */
  onPhoto?: (file: File) => Promise<{ error: string; data: string }>;
};

const SAGE = "#66775a";
const GOLD = "#c4a574";
const INK = "#4a453c";
const CREAM = "#f7f2e8";

/** the person's own photograph — "Student Photograph" / "Photograph" (a parent's photo is never used) */
const isPhotoDoc = (label: string, _wanted: string[]) => /photo/i.test(label) && !/parent|guardian|father|mother/i.test(label);
const newestFirst = <T extends { addedAt: string }>(l: T[]) => [...l].sort((a, b) => b.addedAt.localeCompare(a.addedAt));

export function studentToId(s: State, x: Student, who = "Admin"): IdPerson {
  const keysOf = (docs: { id: string; label: string; addedAt: string }[]) =>
    newestFirst(docs.filter((d) => isPhotoDoc(d.label, ["Student Photograph"]))).map((d) => studentDocKey(x.id, d.id));
  return {
    kind: "student",
    id: x.id,
    name: x.name,
    photo: x.photo,
    // photo uploaded in the student's documents first, then the one from the admission form
    photoKeys: [...keysOf(x.docs ?? []), `student-photo:${x.id}`],
    moreKeys: SERVER && !x.docs ? async () => keysOf(await loadStudentDocs(x)) : undefined,
    title: "STUDENT IDENTITY CARD",
    rows: [
      ["Father / Guardian", x.fatherName],
      ["Programme", x.program],
      ["Date of birth", x.dob ? fmtD(x.dob) : ""],
      ["Class teacher", x.teacherId ? teacherName(s, x.teacherId) : ""],
      ["Residence", x.hostel ? (x.roomId ? `Hostel · ${roomName(s, x.roomId)}` : "Hostel") : "Day scholar"],
    ],
    back: [
      ["Mobile", x.mobile],
      ["Joined on", fmtD(x.joinedAt)],
      ["Application no.", x.appNo],
    ],
    mobile: x.mobile,
    address: x.address,
    validTill: x.courseEnd ? fmtD(x.courseEnd) : `Session ${ORG.session}`,
    onPhoto: async (file) => {
      try {
        const doc = await readDocument(file);
        const error = await addStudentDoc(x, "Student Photograph", doc, who);
        return { error, data: error ? "" : doc.data };
      } catch (e) {
        return { error: e instanceof Error ? e.message : "Upload failed", data: "" };
      }
    },
  };
}

export function teacherToId(t: Teacher, who = "Admin"): IdPerson {
  return {
    kind: "teacher",
    id: t.id,
    name: t.name,
    photo: "",
    photoKeys: newestFirst(t.docs.filter((d) => isPhotoDoc(d.label, ["Photograph"]))).map((d) => `teacher:${t.id}:${d.id}`),
    title: "STAFF IDENTITY CARD",
    rows: [
      ["Designation", t.designation || "Teacher"],
      ["Subject", t.subject],
      ["Qualification", t.qualification],
      ["Mobile", t.mobile],
      ["Email", t.email],
    ],
    back: [
      ["Joined on", fmtD(t.joinedAt)],
      ["Status", t.status],
    ],
    mobile: t.mobile,
    address: t.address,
    validTill: `Session ${ORG.session}`,
    onPhoto: async (file) => {
      try {
        const doc = await readDocument(file);
        const id = uid("doc");
        await putFile(`teacher:${t.id}:${id}`, doc.data); // same path as the Documents button: uploaded to the server when saved
        update(
          (c) => {
            c.teachers.find((x) => x.id === t.id)?.docs.push({ id, label: "Photograph", name: doc.name, type: doc.type, size: doc.size, addedAt: new Date().toISOString() });
          },
          who,
          `Uploaded Photograph for ${t.name}`
        );
        return { error: "", data: doc.data };
      } catch (e) {
        return { error: e instanceof Error ? e.message : "Upload failed", data: "" };
      }
    },
  };
}

const card: CSSProperties = {
  position: "relative",
  width: "86mm",
  height: "54mm",
  overflow: "hidden",
  background: "#fffdf8",
  border: `0.3mm solid ${GOLD}`,
  borderRadius: "2.5mm",
  color: INK,
  fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  boxSizing: "border-box",
  breakInside: "avoid",
};

function Header({ title }: { title: string }) {
  const badge: CSSProperties = { width: "8mm", height: "8mm", background: "#fffdf8", borderRadius: "50%", display: "grid", placeItems: "center", flexShrink: 0 };
  return (
    <div style={{ background: SAGE, color: "#fffdf8", display: "flex", alignItems: "center", gap: "1.6mm", padding: "1.4mm 2.2mm", height: "11mm", boxSizing: "border-box" }}>
      <div style={badge}>
        <Logo kind="society" className="h-[7mm] w-[7mm]" />
      </div>
      <div style={{ minWidth: 0, flex: 1, lineHeight: 1.15, textAlign: "center" }}>
        <div style={{ fontSize: "5.4pt", fontWeight: 700, letterSpacing: "0.02em" }}>{ORG.name}</div>
        <div style={{ fontSize: "4.6pt", opacity: 0.9 }}>{ORG.trustShort}</div>
        <div style={{ fontSize: "4.4pt", color: "#f1dfb9", letterSpacing: "0.12em", marginTop: "0.3mm" }}>{title}</div>
      </div>
      <div style={badge}>
        <Logo kind="darul" className="h-[7mm] w-[7mm]" />
      </div>
    </div>
  );
}

export function IdFront({ p }: { p: IdPerson }) {
  return (
    <div style={card}>
      <Header title={p.title} />
      <div style={{ display: "flex", gap: "2.4mm", padding: "2mm 2.5mm 0" }}>
        <div style={{ width: "17mm", flexShrink: 0 }}>
          <div style={{ width: "17mm", height: "21mm", border: `0.3mm solid ${GOLD}`, background: CREAM, overflow: "hidden", display: "grid", placeItems: "center" }}>
            {p.photo ? (
              <img src={p.photo} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 20%" }} />
            ) : (
              <span style={{ fontSize: "16pt", color: SAGE, fontFamily: "Georgia, serif" }}>{p.name.trim().charAt(0).toUpperCase() || "?"}</span>
            )}
          </div>
          <div style={{ marginTop: "1mm", textAlign: "center", fontSize: "5.6pt", fontWeight: 700, color: SAGE }}>{p.id}</div>
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: "8.4pt", fontWeight: 700, lineHeight: 1.1, color: INK, wordBreak: "break-word" }}>{p.name}</div>
          <div style={{ height: "0.3mm", background: GOLD, margin: "1mm 0 1.2mm", width: "12mm" }} />
          <dl style={{ margin: 0, display: "grid", rowGap: "0.7mm" }}>
            {p.rows.map(([k, v]) => (
              <div key={k} style={{ display: "grid", gridTemplateColumns: "15mm 1fr", columnGap: "1mm", fontSize: "5.4pt", lineHeight: 1.2 }}>
                <dt style={{ color: "#8a8478", textTransform: "uppercase", letterSpacing: "0.04em", fontSize: "4.6pt" }}>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 600, wordBreak: "break-word" }}>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: CREAM, borderTop: `0.3mm solid ${GOLD}`, display: "flex", justifyContent: "center", padding: "0.8mm 2.5mm", fontSize: "4.8pt" }}>
        <span style={{ fontFamily: "Georgia, serif", fontStyle: "italic", color: SAGE }}>{ORG.mottoEn}</span>
      </div>
    </div>
  );
}

export function IdBack({ p }: { p: IdPerson }) {
  return (
    <div style={card}>
      <div style={{ background: SAGE, color: "#fffdf8", textAlign: "center", fontSize: "5pt", letterSpacing: "0.14em", padding: "1.2mm 0", fontWeight: 700 }}>
        {p.kind === "student" ? "STUDENT" : "STAFF"} · {p.name.toUpperCase()}
      </div>
      <div style={{ display: "flex", gap: "2.5mm", padding: "2mm 2.5mm 0" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <dl style={{ margin: 0, display: "grid", rowGap: "0.8mm" }}>
            {p.back.map(([k, v]) => (
              <div key={k} style={{ display: "grid", gridTemplateColumns: "15mm 1fr", fontSize: "5.4pt", lineHeight: 1.2 }}>
                <dt style={{ color: "#8a8478", textTransform: "uppercase", fontSize: "4.6pt", letterSpacing: "0.04em" }}>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>{v || "—"}</dd>
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "15mm 1fr", fontSize: "5.4pt", lineHeight: 1.25 }}>
              <dt style={{ color: "#8a8478", textTransform: "uppercase", fontSize: "4.6pt", letterSpacing: "0.04em" }}>Address</dt>
              <dd style={{ margin: 0, fontWeight: 600, wordBreak: "break-word" }}>{p.address || "—"}</dd>
            </div>
          </dl>
        </div>
        <div style={{ width: "18mm", flexShrink: 0, textAlign: "center" }}>
          <QRCodeSVG value={`https://${ORG.website}`} size={56} style={{ width: "15mm", height: "15mm", margin: "0 auto" }} />
          <div style={{ fontSize: "3.9pt", color: INK, fontWeight: 600, marginTop: "0.5mm", whiteSpace: "nowrap" }}>{ORG.website}</div>
        </div>
      </div>

      <div style={{ position: "absolute", left: "2.5mm", right: "2.5mm", bottom: "9.5mm", display: "flex", justifyContent: "space-between", fontSize: "4.4pt", color: "#8a8478" }}>
        <span style={{ borderTop: `0.2mm solid ${INK}`, paddingTop: "0.4mm", width: "26mm", textAlign: "center" }}>
          {p.kind === "student" ? "Student signature" : "Holder signature"}
        </span>
        <span style={{ borderTop: `0.2mm solid ${INK}`, paddingTop: "0.4mm", width: "30mm", textAlign: "center" }}>Authorised signatory</span>
      </div>

      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: CREAM, borderTop: `0.3mm solid ${GOLD}`, padding: "0.9mm 2.5mm", fontSize: "4.4pt", lineHeight: 1.3, textAlign: "center" }}>
        <div style={{ fontWeight: 600 }}>If found, please return to: {ORG.addressFull}</div>
        <div>{ORG.email} · {ORG.website}</div>
      </div>
    </div>
  );
}

type PhotoState = "loading" | "found" | "none";

/**
 * Fills in the photo each person uploaded (documents / admission form) so it shows on the card and in print.
 * Also tells which cards still have no photo, and lets a photo that was just uploaded show at once.
 */
function useIdPhotos(list: IdPerson[]) {
  const [found, setFound] = useState<Record<string, string>>({});
  const [state, setState] = useState<Record<string, PhotoState>>({});
  const [tick, setTick] = useState(0);
  const keyOf = (p: IdPerson) => `${p.kind}-${p.id}`;
  const sig = list.map(keyOf).join("|");
  useEffect(() => {
    let alive = true;
    (async () => {
      for (const p of list) {
        const k0 = keyOf(p);
        if (p.photo) {
          if (alive) setState((c) => ({ ...c, [k0]: "found" }));
          continue;
        }
        if (alive) setState((c) => (c[k0] === "found" ? c : { ...c, [k0]: "loading" }));
        const keys = [...(p.photoKeys ?? [])];
        if (p.moreKeys) {
          try {
            keys.unshift(...(await p.moreKeys()));
          } catch {
            /* documents could not be listed — fall back to the other keys */
          }
        }
        let got = "";
        for (const k of keys) {
          const data = await getFile(k);
          if (data && data.startsWith("data:image")) {
            got = data;
            break;
          }
        }
        if (!alive) return;
        if (got) setFound((c) => ({ ...c, [k0]: got }));
        setState((c) => ({ ...c, [k0]: got ? "found" : c[k0] === "found" ? "found" : "none" }));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, tick]);
  const people = list.map((p) => (p.photo ? p : { ...p, photo: found[keyOf(p)] ?? "" }));
  const show = (p: IdPerson, data: string) => {
    setFound((c) => ({ ...c, [keyOf(p)]: data }));
    setState((c) => ({ ...c, [keyOf(p)]: "found" }));
  };
  return { people, state, keyOf, show, retry: () => setTick((n) => n + 1) };
}

/** "Upload / change photo" under a card — saved in the record and shown on the card straight away. */
function PhotoBar({ p, status, onShown }: { p: IdPerson; status: PhotoState | undefined; onShown: (data: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!p.onPhoto) return null;
  const pick = async (file?: File | null) => {
    if (!file || !p.onPhoto) return;
    setBusy(true);
    setErr("");
    const r = await p.onPhoto(file);
    setBusy(false);
    if (r.error) return setErr(r.error);
    onShown(r.data);
    toast("Photo saved — it now appears on the card");
  };
  return (
    <div className="flex w-full flex-wrap items-center justify-center gap-3 text-xs text-muted">
      <span>
        {status === "loading" ? "Looking for the photo…" : status === "none" ? "No photo found for this person." : "Photo is on the card."}
      </span>
      <label className={`cursor-pointer border px-3 py-1.5 text-[10.5px] uppercase tracking-[0.16em] transition ${busy ? "border-line text-muted" : "border-gold text-ink hover:bg-cream"}`}>
        {busy ? "Saving…" : p.photo ? "Change photo" : "Upload photo"}
        <input
          type="file"
          accept="image/*"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            void pick(f);
          }}
        />
      </label>
      {err && <span className="text-[#9a5a3a]">{err}</span>}
    </div>
  );
}

export function IdCardDialog({ people: raw, onClose }: { people: IdPerson[]; onClose: () => void }) {
  const { people, state, keyOf, show } = useIdPhotos(raw);
  const one = people.length === 1;
  const printable = (
    <div className="print-portal">
      <div className="idcard-sheet">
        {people.map((p) => (
          <div key={`${p.kind}-${p.id}`} className="idcard-pair">
            <IdFront p={p} />
            <IdBack p={p} />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      <Modal
        title={one ? `ID card — ${people[0].name}` : `ID cards (${people.length})`}
        wide
        onClose={onClose}
        footer={
          <>
            <Btn variant="line" onClick={onClose}>Close</Btn>
            <Btn onClick={() => window.print()}>Print {one ? "ID card" : `${people.length} ID cards`}</Btn>
          </>
        }
      >
        <p className="mb-4 text-sm text-muted">
          Standard card size (86 × 54 mm). Print on card stock or A4 and cut — front and back sit side by side. The photo uploaded in the record (Student Photograph / Photograph document) appears on the card automatically — or use “Upload photo” under a card.
        </p>
        <div className="space-y-6">
          {people.map((p) => (
            <div key={`${p.kind}-${p.id}`} className="flex flex-wrap items-start justify-center gap-5">
              <IdFront p={p} />
              <IdBack p={p} />
              <PhotoBar p={p} status={state[keyOf(p)]} onShown={(d) => show(p, d)} />
            </div>
          ))}
        </div>
      </Modal>
      {createPortal(printable, document.body)}
    </>
  );
}
