import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { ORG } from "../content";
import { Logo } from "../logos";
import { fmtD, roomName, teacherName, useDb, type Student, type Teacher } from "./db";
import { Btn, Modal } from "./ui";

type State = ReturnType<typeof useDb>;

/** Everything an ID card needs, so students and teachers share one layout. */
export type IdPerson = {
  kind: "student" | "teacher";
  id: string;
  name: string;
  photo: string;
  title: string; // card heading
  rows: [string, string][]; // front side details
  back: [string, string][]; // back side details
  mobile: string;
  address: string;
  validTill: string;
};

const SAGE = "#66775a";
const GOLD = "#c4a574";
const INK = "#4a453c";
const CREAM = "#f7f2e8";

export function studentToId(s: State, x: Student): IdPerson {
  return {
    kind: "student",
    id: x.id,
    name: x.name,
    photo: x.photo,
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
  };
}

export function teacherToId(t: Teacher): IdPerson {
  return {
    kind: "teacher",
    id: t.id,
    name: t.name,
    photo: "",
    title: "STAFF IDENTITY CARD",
    rows: [
      ["Designation", "Teacher"],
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
  return (
    <div style={{ background: SAGE, color: "#fffdf8", display: "flex", alignItems: "center", gap: "2mm", padding: "1.4mm 2.5mm", height: "11mm", boxSizing: "border-box" }}>
      <div style={{ width: "8mm", height: "8mm", background: "#fffdf8", borderRadius: "50%", display: "grid", placeItems: "center", flexShrink: 0 }}>
        <Logo kind="darul" className="h-[7mm] w-[7mm]" />
      </div>
      <div style={{ minWidth: 0, flex: 1, lineHeight: 1.15 }}>
        <div style={{ fontSize: "5.6pt", fontWeight: 700, letterSpacing: "0.02em" }}>{ORG.name}</div>
        <div style={{ fontSize: "4.6pt", opacity: 0.9 }}>{ORG.trustShort}</div>
        <div style={{ fontSize: "4.4pt", color: "#f1dfb9", letterSpacing: "0.12em", marginTop: "0.3mm" }}>{title}</div>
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
              <img src={p.photo} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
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
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: CREAM, borderTop: `0.3mm solid ${GOLD}`, display: "flex", justifyContent: "space-between", padding: "0.8mm 2.5mm", fontSize: "4.8pt" }}>
        <span>Valid till: <b>{p.validTill}</b></span>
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
        <div style={{ width: "15mm", flexShrink: 0, textAlign: "center" }}>
          <QRCodeSVG value={`${ORG.name} | ${p.kind} | ${p.id} | ${p.name}`} size={56} style={{ width: "15mm", height: "15mm" }} />
          <div style={{ fontSize: "4pt", color: "#8a8478", marginTop: "0.5mm" }}>Scan to verify</div>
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

/** Preview + print dialog for one or many ID cards (front and back). */
export function IdCardDialog({ people, onClose }: { people: IdPerson[]; onClose: () => void }) {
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
          Standard card size (86 × 54 mm). Print on card stock or A4 and cut — front and back sit side by side. Add a photo in the student&apos;s record for it to appear on the card.
        </p>
        <div className="max-h-[65vh] space-y-6 overflow-y-auto">
          {people.map((p) => (
            <div key={`${p.kind}-${p.id}`} className="flex flex-wrap items-start justify-center gap-5">
              <IdFront p={p} />
              <IdBack p={p} />
            </div>
          ))}
        </div>
      </Modal>
      {createPortal(printable, document.body)}
    </>
  );
}
