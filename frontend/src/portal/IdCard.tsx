import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { readDocument } from "../admission/data";
import { SERVER } from "../api/client";
import { ORG } from "../content";
import { Logo } from "../logos";
import { fmtD, roomName, teacherName, uid, update, useDb, type Student, type Teacher } from "./db";
import { getFile, putFile } from "./files";
import { addStudentDoc, loadStudentDocs, studentDocKey } from "./studentDocStore";
import { addSupportDoc, supportDocKey, type SStaff } from "./supportStore";
import { Btn, Modal, toast } from "./ui";

type State = ReturnType<typeof useDb>;

/** Everything an ID card needs, so students and teachers share one layout. */
export type IdPerson = {
  kind: "student" | "teacher" | "helper";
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

// palette sampled from the reference card: deep emerald, gold, cool off-white
const GREEN = "#013328";
const GREEN_MID = "#0a4a35";
const GREEN_TEXT = "#0b4f3a";
const GOLD = "#cea853";
const GOLD_LIGHT = "#dcbf73";
const GOLD_PALE = "#f7e38d";
const INK = "#23201b";
const PAPER = "#f6f7f2";
const SERIF = "'Lora', 'Source Serif 4', 'Noto Serif', Georgia, serif";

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

/** temporary helper (function / event volunteer): name, duty, mobile, event and how long the card is valid */
export function supportToId(x: SStaff): IdPerson {
  return {
    kind: "helper",
    id: x.id,
    name: x.name,
    photo: "",
    photoKeys: newestFirst(x.docs.filter((d) => isPhotoDoc(d.label, ["Photograph"]))).map((d) => supportDocKey(x.id, d.id)),
    title: "TEMPORARY HELPER PASS",
    rows: [
      ["Duty", x.role],
      ["Event", x.eventName],
      ["Mobile", x.mobile],
      ["Valid till", x.validTill ? fmtD(x.validTill) : ""],
    ],
    back: [
      ["Event", x.eventName],
      ["Issued on", x.joinedAt ? fmtD(x.joinedAt) : ""],
      ["Valid till", x.validTill ? fmtD(x.validTill) : ""],
    ],
    mobile: x.mobile,
    address: x.address,
    validTill: x.validTill ? fmtD(x.validTill) : "",
    onPhoto: async (file) => {
      try {
        const doc = await readDocument(file);
        const error = await addSupportDoc(x, "Photograph", file);
        return { error, data: error ? "" : doc.data };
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
  background: `radial-gradient(circle at 78% 62%, rgba(1,51,40,0.05) 0, rgba(1,51,40,0) 38%), linear-gradient(180deg, ${PAPER} 0%, #eef2e9 100%)`,
  borderRadius: "3.2mm",
  color: INK,
  fontFamily: "Roboto, system-ui, -apple-system, 'Segoe UI', sans-serif",
  boxSizing: "border-box",
  breakInside: "avoid",
  boxShadow: "0 0 0 0.15mm #cfd6c6",
};

const goldRule: CSSProperties = { height: "0.7mm", background: `linear-gradient(90deg, ${GOLD_LIGHT}, ${GOLD_PALE} 50%, ${GOLD_LIGHT})` };

function Footer({ children }: { children: ReactNode }) {
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
      <div style={goldRule} />
      <div style={{ background: `linear-gradient(90deg, #002a20 0%, #004d39 50%, #002f25 100%)`, height: "6.4mm", display: "grid", placeItems: "center", position: "relative" }}>
        {children}
      </div>
    </div>
  );
}

function Header({ title }: { title: string }) {
  const badge: CSSProperties = { width: "10mm", height: "10mm", background: "#fffdf8", borderRadius: "50%", display: "grid", placeItems: "center", flexShrink: 0, boxShadow: `0 0 0 0.45mm ${GOLD_LIGHT}, 0 0 0 0.8mm #8a6d2c` };
  const words = ORG.name.split(" ");
  return (
    <div>
      <div style={{ background: `linear-gradient(90deg, ${GREEN} 0%, ${GREEN_MID} 50%, ${GREEN} 100%)`, color: "#fff", display: "flex", alignItems: "center", gap: "1.6mm", padding: "1.2mm 3mm", height: "13mm", boxSizing: "border-box" }}>
        <div style={badge}>
          <Logo kind="society" className="h-[8.4mm] w-[8.4mm]" />
        </div>
        <div style={{ minWidth: 0, flex: 1, lineHeight: 1.15, textAlign: "center" }}>
          <div style={{ fontSize: "5.3pt", fontWeight: 800, letterSpacing: "0.01em", textTransform: "uppercase", whiteSpace: "nowrap" }}>
            {words.slice(0, 3).join(" ")} <span style={{ color: GOLD_LIGHT }}>{words.slice(3).join(" ")}</span>
          </div>
          <div style={{ fontSize: "4.6pt", opacity: 0.92, marginTop: "0.2mm" }}>{ORG.trustShort}</div>
          <div style={{ display: "inline-block", marginTop: "0.6mm", padding: "0.25mm 0.5mm", background: `linear-gradient(180deg, ${GOLD_PALE}, ${GOLD})`, clipPath: "polygon(1.2mm 0, calc(100% - 1.2mm) 0, 100% 50%, calc(100% - 1.2mm) 100%, 1.2mm 100%, 0 50%)" }}>
            <div style={{ background: "#012c23", color: GOLD_LIGHT, fontSize: "4.6pt", fontWeight: 700, letterSpacing: "0.08em", padding: "0.3mm 4mm", clipPath: "polygon(1.1mm 0, calc(100% - 1.1mm) 0, 100% 50%, calc(100% - 1.1mm) 100%, 1.1mm 100%, 0 50%)" }}>{title}</div>
          </div>
        </div>
        <div style={badge}>
          <Logo kind="darul" className="h-[8.4mm] w-[8.4mm]" />
        </div>
      </div>
      <div style={goldRule} />
    </div>
  );
}

export function IdFront({ p }: { p: IdPerson }) {
  return (
    <div style={card}>
      <Header title={p.title} />
      <div style={{ display: "flex", gap: "3mm", padding: "2.2mm 3mm 0 2.6mm" }}>
        <div style={{ width: "17.5mm", flexShrink: 0 }}>
          <div style={{ width: "17.5mm", height: "21.5mm", padding: "0.5mm", background: `linear-gradient(135deg, ${GOLD_PALE}, ${GOLD} 55%, #b8933f)`, boxSizing: "border-box" }}>
            <div style={{ width: "100%", height: "100%", border: "0.2mm solid #fff", background: "#e4e6e1", overflow: "hidden", display: "grid", placeItems: "center", boxSizing: "border-box" }}>
              {p.photo ? (
                <img src={p.photo} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 20%" }} />
              ) : (
                <span style={{ fontSize: "16pt", color: "#8d928c", fontFamily: SERIF }}>{p.name.trim().charAt(0).toUpperCase() || "?"}</span>
              )}
            </div>
          </div>
          <div style={{ margin: "1.1mm auto 0", width: "17.5mm", padding: "0.3mm", background: `linear-gradient(180deg, ${GOLD_PALE}, ${GOLD})`, borderRadius: "1.6mm", boxSizing: "border-box" }}>
            <div style={{ background: "#00382b", color: GOLD_PALE, textAlign: "center", fontSize: "5pt", fontWeight: 700, letterSpacing: "0.03em", borderRadius: "1.4mm", padding: "0.5mm 0", whiteSpace: "nowrap" }}>{p.id}</div>
          </div>
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: "10pt", fontWeight: 700, lineHeight: 1.1, color: INK, fontFamily: SERIF, wordBreak: "break-word" }}>{p.name}</div>
          <div style={{ height: "0.35mm", margin: "1mm 0 1.2mm", width: "23mm", background: `linear-gradient(90deg, ${GOLD}, rgba(206,168,83,0.15))` }} />
          <dl style={{ margin: 0, display: "grid", rowGap: "0.9mm" }}>
            {p.rows.map(([k, v]) => (
              <div key={k} style={{ display: "grid", gridTemplateColumns: "17mm 1fr", columnGap: "1.2mm", fontSize: "5.6pt", lineHeight: 1.2 }}>
                <dt style={{ color: GREEN_TEXT, textTransform: "uppercase", fontWeight: 500, fontSize: "5pt" }}>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 500, color: INK, wordBreak: "break-word" }}>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div style={{ position: "absolute", right: "3mm", bottom: "8.6mm", width: "26mm", borderTop: "0.2mm solid #3a3a36", paddingTop: "0.4mm", textAlign: "center", fontSize: "4.6pt", color: INK }}>Principal Signature</div>
      <Footer>
        <span style={{ fontFamily: SERIF, fontStyle: "italic", color: GOLD_LIGHT, fontSize: "7pt" }}>{ORG.mottoEn}</span>
      </Footer>
    </div>
  );
}

export function IdBack({ p }: { p: IdPerson }) {
  const lbl: CSSProperties = { color: GREEN_TEXT, textTransform: "uppercase", fontWeight: 500, fontSize: "5pt" };
  return (
    <div style={card}>
      <div>
        <div style={{ background: `linear-gradient(90deg, ${GREEN} 0%, ${GREEN_MID} 50%, ${GREEN} 100%)`, color: GOLD_LIGHT, textAlign: "center", fontSize: "5.4pt", letterSpacing: "0.14em", height: "7mm", display: "grid", placeItems: "center", fontWeight: 700 }}>
          {p.kind === "student" ? "STUDENT" : p.kind === "helper" ? "HELPER" : "STAFF"} · {p.name.toUpperCase()}
        </div>
        <div style={goldRule} />
      </div>
      <div style={{ display: "flex", gap: "2.5mm", padding: "2.2mm 3mm 0" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <dl style={{ margin: 0, display: "grid", rowGap: "0.9mm" }}>
            {p.back.map(([k, v]) => (
              <div key={k} style={{ display: "grid", gridTemplateColumns: "17mm 1fr", fontSize: "5.6pt", lineHeight: 1.2 }}>
                <dt style={lbl}>{k}</dt>
                <dd style={{ margin: 0, fontWeight: 500 }}>{v || "—"}</dd>
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "17mm 1fr", fontSize: "5.6pt", lineHeight: 1.25 }}>
              <dt style={lbl}>Address</dt>
              <dd style={{ margin: 0, fontWeight: 500, wordBreak: "break-word" }}>{p.address || "—"}</dd>
            </div>
          </dl>
        </div>
        <div style={{ width: "18mm", flexShrink: 0, textAlign: "center" }}>
          <div style={{ padding: "0.5mm", background: `linear-gradient(135deg, ${GOLD_PALE}, ${GOLD})`, width: "16mm", margin: "0 auto" }}>
            <QRCodeSVG value={`https://${ORG.website}`} size={56} bgColor="#fbfcf8" fgColor={GREEN} style={{ width: "15mm", height: "15mm", display: "block" }} />
          </div>
          <div style={{ fontSize: "3.9pt", color: GREEN_TEXT, fontWeight: 600, marginTop: "0.5mm", whiteSpace: "nowrap" }}>{ORG.website}</div>
        </div>
      </div>

      <div style={{ position: "absolute", left: "3mm", right: "3mm", bottom: "10.4mm", display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: "4.6pt", color: INK }}>
        <span style={{ borderTop: "0.2mm solid #3a3a36", paddingTop: "0.4mm", width: "26mm", textAlign: "center" }}>
          {p.kind === "student" ? "Student signature" : "Holder signature"}
        </span>
        <span style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "30mm" }}>
          {/* empty space where the office stamp is pressed */}
          <span style={{ width: "21mm", height: "11mm", border: "0.2mm dashed #9aa39b", borderRadius: "1mm", boxSizing: "border-box" }} />
          <span style={{ borderTop: "0.2mm solid #3a3a36", paddingTop: "0.4mm", width: "100%", textAlign: "center", marginTop: "0.6mm" }}>Official Stamp</span>
        </span>
      </div>

      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <div style={goldRule} />
        <div style={{ background: `linear-gradient(90deg, #002a20 0%, #004d39 50%, #002f25 100%)`, color: "#e8efe9", padding: "0.9mm 3mm", fontSize: "4.4pt", lineHeight: 1.3, textAlign: "center", height: "8.4mm", boxSizing: "border-box" }}>
          <div style={{ fontWeight: 600, color: GOLD_LIGHT }}>If found, please return to: {ORG.addressFull}</div>
          <div>{ORG.email} · {ORG.website}</div>
        </div>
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
