import { createContext, useContext, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Logo } from "../logos";
import {
  DOCUMENTS,
  IMPORTANT_INFO,
  ORG,
  PARENT_TERMS,
  PROGRAMMES,
  SLIP_NOTICE,
  SLIP_NOTICE_SUB,
  STUDENT_TERMS,
  SUBJECTS,
  TERMS_VERSION,
} from "../content";
import {
  calcAge,
  docStatus,
  fmtDate,
  fmtDob,
  fmtStamp,
  fmtTime,
  formatINR,
  hasDoc,
  maskAadhaar,
  maskPan,
  type Application,
} from "./data";

/** true while the blank (empty) admission form is being drawn — fields become write-in lines */
const BlankCtx = createContext(false);

function Head({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3 bg-sage-deep px-4 py-2.5 text-paper">
      <span className="grid h-6 w-6 place-items-center bg-paper/15 text-[11px] font-semibold">{n}</span>
      <h4 className="text-[13px] font-semibold tracking-[0.05em]">{title}</h4>
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  const blank = useContext(BlankCtx);
  return (
    <table className="w-full border-collapse text-[12.5px]">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k} className="border-b border-line last:border-b-0">
            <td className={`w-[44%] bg-cream/70 px-3 align-top text-muted ${blank ? "py-2" : "py-1.5"}`}>{k}</td>
            <td className={`px-3 align-top font-medium text-ink ${blank ? "py-2" : "py-1.5"}`}>{v || (blank ? "" : "—")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Sub({ children, tone = "sage" }: { children: ReactNode; tone?: "sage" | "gold" }) {
  return (
    <p
      className={`px-3 py-1.5 text-[12.5px] font-semibold ${
        tone === "sage" ? "bg-[#e8ede1] text-sage-deep" : "bg-[#f3e7cf] text-[#8a6a3b]"
      }`}
    >
      {children}
    </p>
  );
}

function Check({ on }: { on: boolean }) {
  return (
    <span
      className={`grid h-4 w-4 shrink-0 place-items-center text-[9px] ${
        on ? "bg-sage text-paper" : "border border-line text-muted"
      }`}
    >
      {on ? "✓" : "–"}
    </span>
  );
}

const YN = "[    ] Yes     [    ] No";

export default function Slip({ app, blank = false }: { app: Application; blank?: boolean }) {
  const dv = (x: string) => (blank ? "" : x);
  const prog = PROGRAMMES.find((p) => p.title === app.program);
  const statusUrl = `${window.location.origin}${window.location.pathname}#status=${app.appNo}`;
  const panSubmitted = !!(app.father.pan || app.mother.pan);
  const e = app.education;
  const modernYes = e.modern === "Yes";
  const half = Math.ceil(DOCUMENTS.length / 2);

  return (
    <BlankCtx.Provider value={blank}>
    <article className="admission-sheet relative mx-auto w-full max-w-[940px] overflow-hidden border border-line bg-paper text-ink shadow-[0_30px_80px_rgba(74,69,60,0.08)] print:max-w-none print:border-0 print:shadow-none">
      <div className="pattern-veil pointer-events-none absolute inset-0" />
      <div className="relative p-4 sm:p-6 md:p-8 print:p-1">
        {/* header */}
        <header className="flex items-center gap-3 border-b border-line pb-5 sm:gap-5">
          <Logo kind="darul" className="h-16 w-16 shrink-0 sm:h-24 sm:w-24" />
          <div className="min-w-0 flex-1 text-center">
            <h2 className="font-display text-xl font-semibold leading-tight text-ink sm:text-3xl">{ORG.name}</h2>
            <p className="mt-1 font-display text-base text-sage-deep sm:text-xl">{ORG.trust}</p>
            <p className="mt-1 text-[11.5px] text-muted sm:text-[13px]">{ORG.addressShort}</p>
            <p className="text-[11.5px] text-muted sm:text-[13px]">Director General: {ORG.secretary}</p>
          </div>
          <Logo kind="society" className="h-16 w-16 shrink-0 sm:h-24 sm:w-24" />
        </header>

        {/* title */}
        <div className="mt-5 bg-sage px-4 py-3 text-center text-paper">
          <h3 className="text-[13px] font-semibold tracking-[0.1em] sm:text-lg">
            {blank ? "ADMISSION APPLICATION FORM" : "ADMISSION APPLICATION ACKNOWLEDGEMENT / SUBMISSION SLIP"}
          </h3>
          <p className="urdu text-base sm:text-lg" style={{ lineHeight: 2 }}>
            {blank ? "درخواست داخلہ فارم" : "درخواست داخلہ کی رسید"}
          </p>
        </div>

        {/* info bar */}
        <div className="mt-4 grid grid-cols-2 border-l border-t border-line md:grid-cols-5 print:grid-cols-5">
          {[
            ["Application Number", dv(app.appNo)],
            ["Submission Date", dv(fmtDate(app.submittedAt))],
            ["Submission Time", dv(fmtTime(app.submittedAt))],
            ["Academic Session", ORG.session],
          ].map(([k, v]) => (
            <div key={k} className="border-b border-r border-line px-3 py-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{k}</p>
              <p className={`mt-1 text-[13.5px] font-semibold text-ink ${blank ? "min-h-[20px]" : ""}`}>{v}</p>
            </div>
          ))}
          <div className="col-span-2 border-b border-r border-line bg-[#f3e7cf] px-3 py-3 md:col-span-1 print:col-span-1">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Application Status</p>
            <p className={`stamp mt-1 min-h-[20px] text-[14px] font-bold uppercase tracking-[0.08em] ${app.status === "Approved" ? "text-sage-deep" : app.status === "Declined" ? "text-[#9a5a3a]" : "text-[#8a6a3b]"}`}>{app.status}</p>
          </div>
        </div>

        {/* 1 & 2 */}
        <div className="mt-4 grid gap-4 print:break-inside-avoid md:grid-cols-2 print:grid-cols-2">
          <section className="border border-line print:break-inside-avoid">
            <Head n={1} title="Applicant / Student Information" />
            <div className="flex gap-3 p-3">
              <div className="min-w-0 flex-1">
                <Rows
                  rows={[
                    ["Full Name", app.student.fullName],
                    ["Date of Birth", dv(fmtDob(app.student.dob))],
                    ["Age", calcAge(app.student.dob)],
                    ["Gender", blank ? "[    ] Male" : app.student.gender],
                    ["Contact Number", app.student.contact],
                    ["Email Address", app.student.email],
                  ]}
                />
              </div>
              <div className="h-[124px] w-[98px] shrink-0 overflow-hidden border border-line bg-cream">
                {app.student.photo ? (
                  <img src={app.student.photo} alt="Student" className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full place-items-center px-2 text-center text-[10px] uppercase tracking-[0.12em] text-muted">
                    {blank ? "Paste passport size photo" : "Photo"}
                  </div>
                )}
              </div>
            </div>
          </section>
          <section className="border border-line">
            <Head n={2} title="Address Information" />
            <div className="p-3">
              <Rows
                rows={[
                  ["Address", app.address.address],
                  ["Mohalla / Area", app.address.mohalla],
                  ["Corporation / Municipality", app.address.corporation],
                  ["City", app.address.city],
                  ["Taluqa", app.address.taluqa],
                  ["District", app.address.district],
                  ["State", app.address.state],
                  ["PIN Code", app.address.pin],
                ]}
              />
            </div>
          </section>
        </div>

        {/* 3 & 4 */}
        <div className="mt-4 grid gap-4 print:break-inside-avoid md:grid-cols-2 print:grid-cols-2">
          <section className="border border-line">
            <Head n={3} title="Parents / Guardian Information" />
            <div className="grid gap-3 p-3 sm:grid-cols-2 print:grid-cols-2">
              <div className="border border-line">
                <Sub>Father's Details</Sub>
                <Rows
                  rows={[
                    ["Full Name", app.father.fullName],
                    ["Occupation", app.father.occupation],
                    ["Qualification", app.father.qualification],
                    ["Annual Income", dv(formatINR(app.father.income))],
                    ["Mobile Number", app.father.mobile],
                    ["Aadhaar Number", dv(maskAadhaar(app.father.aadhaar))],
                    ["PAN Number", dv(maskPan(app.father.pan))],
                  ]}
                />
              </div>
              <div className="flex flex-col gap-3">
                <div className="border border-line">
                  <Sub tone="gold">Mother's Details</Sub>
                  <Rows
                    rows={[
                      ["Full Name", app.mother.fullName],
                      ["Occupation", app.mother.occupation],
                      ["Qualification (Optional)", app.mother.qualification],
                      ["Mobile Number", app.mother.mobile],
                      ["Aadhaar Number", dv(maskAadhaar(app.mother.aadhaar))],
                      ["PAN Number", dv(maskPan(app.mother.pan))],
                    ]}
                  />
                </div>
                <p className="flex items-start gap-2 border-l-2 border-gold bg-[#f7efdf] px-3 py-2 text-[11.5px] leading-5 text-[#7d6340]">
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center border border-current text-[9px]">!</span>
                  {blank
                    ? "At least one PAN card of Father or Mother is required."
                    : panSubmitted
                    ? "At least one PAN card of Father or Mother has been submitted."
                    : "PAN card of Father or Mother is pending."}
                </p>
              </div>
            </div>
          </section>
          <section className="border border-line">
            <Head n={4} title="Educational Details" />
            <div className="grid gap-3 p-3">
              <div className="border border-line">
                <Sub>Previous Madrasa Education</Sub>
                <table className="w-full border-collapse text-[12.5px]">
                  <tbody>
                    {(
                      [
                        ["Studied in Madrasa?", blank ? YN : e.hasMadrasa],
                        ["Previous Madrasa Name", e.prevMadrasa],
                        ["Year Last Attended", e.yearLast],
                        ["Course / Study Details", e.course],
                      ] as [string, string][]
                    ).map(([k, v]) => (
                      <tr key={k} className="border-b border-line">
                        <td className="w-[44%] bg-cream/70 px-3 py-1.5 text-muted">{k}</td>
                        <td className={`px-3 font-medium ${blank ? "py-2" : "py-1.5"}`}>{v || (blank ? "" : "—")}</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="w-[44%] bg-cream/70 px-3 py-1.5 align-top text-muted">Certificates Submitted</td>
                      <td className="px-3 py-1.5">
                        <div className="flex flex-wrap gap-x-3 gap-y-1">
                          {["Hifz", "Alimiyat", "Fazilat", "Iftaa"].map((c) => (
                            <span key={c} className="flex items-center gap-1.5 text-[12px]">
                              <Check on={e.certificates.includes(c)} />
                              {c}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <div className="border border-line">
                <Sub>Modern Education</Sub>
                <Rows
                  rows={[
                    ["Studied in Modern School?", blank ? YN : e.modern],
                    ["School Name", blank ? "" : modernYes ? e.schoolName : "—"],
                    ["Medium", blank ? "" : modernYes ? e.medium : "—"],
                    ["Standard / Class", blank ? "" : modernYes ? e.standard : "—"],
                    ["TC / Marksheet", blank ? "[    ] Submitted     [    ] Not Submitted" : modernYes ? e.tc : "—"],
                  ]}
                />
              </div>
            </div>
          </section>
        </div>

        {/* 5 & 6 */}
        <div className="mt-4 grid gap-4 print:break-inside-avoid md:grid-cols-[0.85fr_1.15fr] print:grid-cols-[0.85fr_1.15fr]">
          <section className="border border-line">
            <Head n={5} title="Selected Program" />
            <div className="p-3">
              <div className="flex h-full gap-4 border border-sage/40 bg-[#eef2e8] p-4">
                <div className="grid h-14 w-14 shrink-0 place-items-center border border-sage/50 bg-paper text-sage-deep">
                  <svg viewBox="0 0 48 48" className="h-9 w-9" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <path d="M24 6 L27 12 L21 12 Z" fill="currentColor" />
                    <path d="M16 20 Q16 12 24 12 Q32 12 32 20 Z" />
                    <path d="M14 20 H34 V24 H14 Z" />
                    <path d="M6 28 Q15 25 24 30 Q33 25 42 28 V40 Q33 37 24 42 Q15 37 6 40 Z" />
                    <path d="M24 30 V42" />
                  </svg>
                </div>
                <div className="min-w-0">
                  {blank ? (
                    <ul className="space-y-1.5">
                      {PROGRAMMES.map((p) => (
                        <li key={p.id} className="flex items-center gap-2 text-[13px] text-ink">
                          <Check on={false} />
                          <span className="font-display text-base font-semibold text-sage-deep">{p.title}</span>
                          <span className="urdu text-sm" style={{ lineHeight: 1.7 }}>{p.ar}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <>
                      <p className="font-display text-xl font-semibold text-sage-deep">{app.program}</p>
                      {prog && (
                        <>
                          <p className="urdu text-base text-ink" style={{ lineHeight: 1.9 }}>
                            {prog.ar}
                          </p>
                          <p className="text-[12px] leading-5 text-muted">{prog.text}</p>
                        </>
                      )}
                    </>
                  )}
                  <p className="mt-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                    Other Subjects (Compulsory)
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {SUBJECTS.map((x) => (
                      <span key={x.en} className="flex items-center gap-1 border border-sage/40 bg-paper px-2 py-0.5 text-[11.5px] text-ink">
                        <span className="text-sage-deep">✓</span>
                        {x.en}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
          <section className="border border-line">
            <Head n={6} title="Documents Checklist" />
            <div className="grid gap-x-5 p-3 sm:grid-cols-2 print:grid-cols-2">
              {[DOCUMENTS.slice(0, half), DOCUMENTS.slice(half)].map((col, ci) => (
                <ul key={ci}>
                  {col.map((doc) => {
                    const on = hasDoc(app, doc);
                    const st = docStatus(app, doc);
                    return (
                      <li key={doc} className="flex items-center justify-between gap-2 border-b border-line py-1.5 text-[12px]">
                        <span className="flex items-center gap-2 text-ink">
                          <Check on={blank ? false : on} />
                          {doc}
                        </span>
                        <span className={on ? "text-sage-deep" : st === "Not Submitted" ? "text-clay" : "text-muted"}>{blank ? "[   ]" : st}</span>
                      </li>
                    );
                  })}
                </ul>
              ))}
            </div>
          </section>
        </div>

        {/* 7 — full declarations (page 2 when printed) */}
        <div className="mt-4">
          <section className="border border-line">
            <Head n={7} title="Declarations" />
            <div className="grid gap-3 p-3 md:grid-cols-2 print:grid-cols-2">
              {(
                [
                  ["Student Declaration", "Student", STUDENT_TERMS, app.declarations.studentAt, "sage"],
                  ["Parent / Guardian Declaration", "Parent / Guardian", PARENT_TERMS, app.declarations.parentAt, "gold"],
                ] as const
              ).map(([title, label, terms, at, tone]) => (
                <div key={title} className="border border-line">
                  <Sub tone={tone}>
                    {title} · Terms &amp; Conditions
                  </Sub>
                  <div className="p-3 text-[11.5px] leading-5 text-muted print:text-[10.5px] print:leading-[1.35]">
                    <ol className="list-decimal space-y-1 pl-5 print:space-y-0.5">
                      {terms.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ol>
                    <p className="mt-3 border-t border-line pt-2 text-ink">
                      I have read and understood the {label} Terms &amp; Conditions and agree to abide by them.
                    </p>
                    <p className="mt-2 text-ink">
                      <span className="font-semibold">Accepted On:</span> {blank ? "____________________" : fmtStamp(at)}
                    </p>
                    <p className="text-ink">
                      <span className="font-semibold">Version:</span> {TERMS_VERSION}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 8 */}
        <div className="mt-4">
          <section className="border border-line print:break-inside-avoid">
            <Head n={8} title="Important Information" />
            <div className="flex gap-3 p-3">
              <ol className="flex-1 list-decimal space-y-1.5 pl-5 text-[12px] leading-5 text-muted">
                {IMPORTANT_INFO.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ol>
              {!blank && (
                <div className="w-[118px] shrink-0 border border-line bg-paper p-2 text-center">
                  <QRCodeSVG value={statusUrl} size={100} bgColor="#fffdf8" fgColor="#4a453c" level="M" className="mx-auto h-auto w-full" />
                  <p className="mt-1.5 text-[10px] font-semibold leading-tight text-ink">Scan to Check Application Status</p>
                  <p className="mt-1 text-[9.5px] text-muted">{app.appNo}</p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* notice */}
        <div className="mt-4 flex items-start gap-3 border border-gold bg-[#f6ecd9] px-4 py-3 print:break-inside-avoid">
          <span className="grid h-7 w-7 shrink-0 place-items-center border border-[#9a6a4a] font-bold text-[#9a6a4a]">!</span>
          <div>
            <p className="text-[12.5px] font-bold uppercase leading-5 tracking-[0.04em] text-[#8a5a3c]">{SLIP_NOTICE}</p>
            <p className="mt-0.5 text-[12px] leading-5 text-muted">{SLIP_NOTICE_SUB}</p>
          </div>
        </div>

        {/* signatures */}
        <div className={`grid grid-cols-2 gap-10 px-2 text-center text-[12px] text-muted print:break-inside-avoid ${blank ? "mt-12 print:mt-8" : "mt-10 print:mt-6"}`}>
          {["Applicant / Student Signature", "Parent / Guardian Signature"].map((s) => (
            <div key={s}>
              <div className="mx-auto h-px w-4/5 bg-ink/40" />
              <p className="mt-2 text-ink">{s}</p>
              <p>{blank ? "(Name & Date)" : "(For Record)"}</p>
            </div>
          ))}
        </div>

        {/* footer */}
        <footer className="mt-6 print:mt-3 flex flex-col gap-3 border-t border-line pt-4 text-[11.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-ink">{ORG.name}</p>
            <p>{ORG.addressShort}</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <span>☎ {ORG.phone}</span>
            <span>✉ {ORG.email}</span>
            <span>⌂ {ORG.website}</span>
          </div>
        </footer>
      </div>
    </article>
    </BlankCtx.Provider>
  );
}
