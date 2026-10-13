import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Application } from "../admission/data";
import { calcAge, docStatus, emptyApplication, fmtDob, fmtSize, formatINR, hasDoc } from "../admission/data";
import Slip from "../admission/Slip";
import { FORM_LANG_OPTIONS, type FormLang } from "../admission/formLang";
import { DOCUMENTS, SUBJECTS } from "../content";
import { decideApplication, fmtD, fmtDT, useDb, type PageProps } from "./db";
import { Avatar, Badge, Btn, Empty, KV, Modal, Panel, SearchBox, Seg, TableWrap, td, th, toast, type Tone } from "./ui";
import { FileViewer } from "./viewer";

const tone = (s: string): Tone => (s === "Approved" ? "sage" : s === "Declined" ? "clay" : "gold");

import { SERVER, errorText } from "../api/client";
import { loadApplicationFull } from "../api/server";

function Detail({ app: initial, who, onClose }: { app: Application; who: string; onClose: () => void }) {
  const [app, setApp] = useState<Application>(initial);
  const [remarks, setRemarks] = useState(initial.remarks ?? "");

  // server mode: the list only has a summary — load the full application (Aadhaar / PAN, documents) when it is opened
  useEffect(() => {
    if (!SERVER) return undefined;
    let alive = true;
    loadApplicationFull(initial.appNo)
      .then((f) => {
        if (!alive) return;
        setApp(f);
        setRemarks(f.remarks ?? "");
      })
      .catch((e) => {
        if (alive) toast(errorText(e), "warn");
      });
    return () => {
      alive = false;
    };
  }, [initial.appNo]);
  const [view, setView] = useState<{ key?: string; data?: string; name: string; type: string } | null>(null);
  const decide = (status: string) => {
    if (status === "Declined" && !remarks.trim()) {
      toast("Please write a reason in remarks before declining", "warn");
      return;
    }
    decideApplication(app.appNo, status, remarks.trim(), who);
    toast(status === "Approved" ? `Approved — student record created for ${app.student.fullName}` : `Application marked as ${status}`);
    onClose();
  };
  const p = (who: "father" | "mother") => app[who];

  return (
    <Modal
      wide
      title={`${app.appNo} · ${app.student.fullName}`}
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Close</Btn>
          {app.status !== "Under Review" && <Btn variant="line" onClick={() => decide("Under Review")}>Move back to review</Btn>}
          {app.status !== "Declined" && <Btn variant="danger" onClick={() => decide("Declined")}>Decline</Btn>}
          {app.status !== "Approved" && <Btn onClick={() => decide("Approved")}>Approve &amp; enrol</Btn>}
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={app.student.fullName} photo={app.student.photo} size={84} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-3">
              <h4 className="font-display text-3xl text-ink">{app.student.fullName}</h4>
              <Badge tone={tone(app.status)}>{app.status}</Badge>
            </div>
            <p className="text-sm text-muted">
              Applied for <span className="text-ink">{app.program}</span> · submitted {fmtDT(app.submittedAt)}
            </p>
            {app.decidedAt && <p className="text-xs text-muted">Decision recorded {fmtDT(app.decidedAt)}</p>}
          </div>
        </div>

        <div>
          <p className="eyebrow mb-2">Student</p>
          <KV rows={[["Date of birth", `${fmtDob(app.student.dob)} (${calcAge(app.student.dob)})`], ["Gender", app.student.gender], ["Contact", app.student.contact], ["Email", app.student.email]]} />
        </div>
        <div>
          <p className="eyebrow mb-2">Address</p>
          <KV rows={[["Address", app.address.address], ["Mohalla / Area", app.address.mohalla], ["City", app.address.city], ["Taluqa / District", `${app.address.taluqa || "—"} / ${app.address.district}`], ["State", app.address.state], ["PIN", app.address.pin]]} />
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <p className="eyebrow mb-2">Father / Guardian</p>
            <KV rows={[["Name", p("father").fullName], ["Occupation", p("father").occupation], ["Qualification", p("father").qualification], ["Annual income", formatINR(p("father").income)], ["Mobile", p("father").mobile], ["Aadhaar", p("father").aadhaar], ["PAN", p("father").pan]]} />
          </div>
          <div>
            <p className="eyebrow mb-2">Mother</p>
            <KV rows={[["Name", p("mother").fullName], ["Occupation", p("mother").occupation], ["Qualification", p("mother").qualification], ["Mobile", p("mother").mobile], ["Aadhaar", p("mother").aadhaar], ["PAN", p("mother").pan]]} />
          </div>
        </div>
        <div>
          <p className="eyebrow mb-2">Education</p>
          <KV
            rows={[
              ["Previous madrasa", `${app.education.prevMadrasa || "—"} (${app.education.yearLast || "—"})`],
              ["Course / certificates", `${app.education.course || "—"} · ${app.education.certificates.join(", ") || "none"}`],
              ["Modern school", app.education.modern === "Yes" ? `${app.education.schoolName}, ${app.education.standard} (${app.education.medium})` : app.education.modern],
              ["TC / Marksheet", app.education.tc],
            ]}
          />
        </div>

        <div>
          <p className="eyebrow mb-2">Compulsory subjects (auto-selected)</p>
          <p className="text-sm text-ink">{SUBJECTS.map((x) => x.en).join(" · ")}</p>
        </div>

        <div>
          <p className="eyebrow mb-2">Documents</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {DOCUMENTS.map((d) => {
              const st = docStatus(app, d);
              const f = app.documents[d];
              const isPhoto = d === "Student Photograph";
              return (
                <li key={d} className="flex items-center justify-between gap-3 border border-line px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-ink">{d}</p>
                    <p className="truncate text-xs text-muted">{f ? `${f.name} · ${fmtSize(f.size)}` : isPhoto && app.student.photo ? "Uploaded with form" : "—"}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone={st === "Submitted" ? "sage" : st === "Not Submitted" ? "clay" : "muted"}>{st}</Badge>
                    {hasDoc(app, d) && (
                      <Btn
                        size="sm"
                        variant="line"
                        onClick={() =>
                          isPhoto
                            ? setView({ data: app.student.photo, name: "Student Photograph", type: "image/jpeg" })
                            : setView({ key: `app:${app.appNo}:${d}`, name: f?.name ?? d, type: f?.type ?? "" })
                        }
                      >
                        View
                      </Btn>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>

        <div>
          <p className="eyebrow mb-2">Declarations</p>
          <KV rows={[["Student accepted", fmtDT(app.declarations.studentAt)], ["Parent / guardian accepted", fmtDT(app.declarations.parentAt)]]} />
        </div>

        <label className="block text-[11px] uppercase tracking-[0.16em] text-muted">
          Office remarks (visible to the applicant on the status page)
          <textarea className="field mt-2 resize-y" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Please bring original documents on 10 June. / Reason for decline…" />
        </label>
      </div>
      {view && <FileViewer fileKey={view.key} data={view.data} name={view.name} type={view.type} onClose={() => setView(null)} />}
    </Modal>
  );
}

export default function Applications({ who }: PageProps) {
  const s = useDb();
  const [pickLang, setPickLang] = useState(false);
  const [printBlank, setPrintBlank] = useState<FormLang | null>(null);
  // print the empty form, then remove it from the page again
  useEffect(() => {
    if (!printBlank) return undefined;
    const done = () => setPrintBlank(null);
    window.addEventListener("afterprint", done);
    const t = window.setTimeout(() => window.print(), 250);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("afterprint", done);
    };
  }, [printBlank]);
  const [tab, setTab] = useState("Under Review");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const count = (st: string) => s.apps.filter((a) => a.status === st).length;
  const list = s.apps.filter(
    (a) =>
      (tab === "All" || a.status === tab) &&
      `${a.appNo} ${a.student.fullName} ${a.father.fullName} ${a.program} ${a.student.contact}`.toLowerCase().includes(q.toLowerCase())
  );
  const current = s.apps.find((a) => a.appNo === open) ?? null;

  return (
    <Panel
      title="Admission applications"
      sub="Review each application, check documents, then approve or decline."
      action={
        <div className="flex flex-wrap items-center gap-2">
          <Btn variant="line" onClick={() => setPickLang(true)}>
            Download blank admission form
          </Btn>
          <SearchBox value={q} onChange={setQ} placeholder="Search name, number, mobile…" />
        </div>
      }
      flush
    >
      <div className="border-b border-line px-5 py-3">
        <Seg
          value={tab}
          onChange={setTab}
          items={[
            { id: "Under Review", label: "Under review", count: count("Under Review") },
            { id: "Approved", label: "Approved", count: count("Approved") },
            { id: "Declined", label: "Declined", count: count("Declined") },
            { id: "All", label: "All", count: s.apps.length },
          ]}
        />
      </div>
      {list.length === 0 ? (
        <Empty text={s.apps.length ? "No applications match this filter." : "No applications yet. They appear here as soon as someone submits the online admission form on this device's website."} />
      ) : (
        <TableWrap>
          <thead>
            <tr>
              <th className={th}>Application</th>
              <th className={th}>Student</th>
              <th className={th}>Programme</th>
              <th className={th}>Submitted</th>
              <th className={th}>Status</th>
              <th className={th} />
            </tr>
          </thead>
          <tbody>
            {list.map((a) => (
              <tr key={a.appNo} className="transition hover:bg-cream/50">
                <td className={`${td} font-medium`}>{a.appNo}</td>
                <td className={td}>
                  <div className="flex items-center gap-3">
                    <Avatar name={a.student.fullName} photo={a.student.photo} size={36} />
                    <div>
                      <p className="font-medium">{a.student.fullName}</p>
                      <p className="text-xs text-muted">{a.father.fullName} · {a.student.contact}</p>
                    </div>
                  </div>
                </td>
                <td className={td}>{a.program}</td>
                <td className={`${td} text-muted`}>{fmtD(a.submittedAt)}</td>
                <td className={td}><Badge tone={tone(a.status)}>{a.status}</Badge></td>
                <td className={`${td} text-right`}>
                  <Btn size="sm" variant={a.status === "Under Review" ? "solid" : "line"} onClick={() => setOpen(a.appNo)}>
                    {a.status === "Under Review" ? "Review" : "View"}
                  </Btn>
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
      {pickLang && (
        <Modal title="Download blank admission form" onClose={() => setPickLang(false)} footer={<Btn variant="line" onClick={() => setPickLang(false)}>Cancel</Btn>}>
          <p className="mb-4 text-sm text-muted">Which language should the blank form be in? It opens the print dialog — choose “Save as PDF” to download it.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {FORM_LANG_OPTIONS.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => {
                  setPickLang(false);
                  setPrintBlank(o.id);
                }}
                className="border border-line bg-paper px-4 py-3 text-left transition hover:border-sage hover:bg-cream"
              >
                <span className={`block text-base text-ink ${o.id === "ur" || o.id === "enur" ? "urdu" : ""}`}>{o.label}</span>
                <span className="mt-0.5 block text-[11px] text-muted">{o.hint}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {printBlank &&
        createPortal(
          <div className="print-portal">
            <Slip app={emptyApplication()} blank lang={printBlank} />
          </div>,
          document.body
        )}
      {current && <Detail key={current.appNo} app={current} who={who} onClose={() => setOpen(null)} />}
    </Panel>
  );
}
