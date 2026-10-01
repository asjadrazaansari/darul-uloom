import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Counter, PageHeader, Reveal, SectionHead, Star } from "../components";
import {
  ADMISSION_STEPS,
  DOCUMENTS,
  DOC_RULE_NOTE,
  DOC_TAGS,
  IMG,
  IMPORTANT_INFO,
  ORG,
  PROGRAMMES,
  SLIP_NOTICE,
  SLIP_NOTICE_SUB,
  type Navigate,
} from "../content";
import AdmissionForm from "../admission/AdmissionForm";
import Slip from "../admission/Slip";
import { findApplication, fmtDate, type Application } from "../admission/data";

function SlipView({ app, onNew }: { app: Application; onNew: () => void }) {
  return (
    <section className="px-4 py-16 sm:px-5 lg:px-8">
      <div className="mx-auto mb-8 flex max-w-[940px] flex-col gap-5 border border-line bg-paper p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center bg-sage text-xl text-paper">✓</span>
          <div>
            <p className="eyebrow">Application Submitted</p>
            <p className="mt-1 font-display text-2xl leading-snug text-ink">
              JazakAllah Khair — your application number is{" "}
              <span className="whitespace-nowrap text-sage-deep">{app.appNo}</span>
            </p>
            <p className="mt-1 text-xs text-muted">Please print or save this slip for future reference.</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button
            onClick={() => window.print()}
            className="bg-sage px-5 py-3 text-[11px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep"
          >
            Print / Save PDF
          </button>
          <button
            onClick={onNew}
            className="border border-line px-5 py-3 text-[11px] uppercase tracking-[0.2em] text-muted transition hover:border-gold"
          >
            New Application
          </button>
        </div>
      </div>
      <div className="clip-up">
        <Slip app={app} />
      </div>
      {createPortal(
        <div className="print-portal">
          <Slip app={app} />
        </div>,
        document.body
      )}
    </section>
  );
}

import { SERVER } from "../api/client";
import ServerStatusCheck from "./ServerStatusCheck";

/** server mode: a status look-up needs the number AND the registered mobile; demo mode keeps the local look-up */
function StatusCheck(props: { initial: string; onOpen: (a: Application) => void }) {
  return SERVER ? <ServerStatusCheck kind="application" initial={props.initial} /> : <LocalStatusCheck {...props} />;
}

function LocalStatusCheck({ initial, onOpen }: { initial: string; onOpen: (a: Application) => void }) {
  const [q, setQ] = useState(initial);
  const [res, setRes] = useState<Application | "none" | null>(() =>
    initial ? (findApplication(initial) ?? "none") : null
  );

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setRes(findApplication(q) ?? "none");
  };

  return (
    <section id="status" className="scroll-mt-24 px-5 py-24 lg:px-8">
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 overflow-hidden border border-line bg-paper p-7 md:p-12 lg:grid-cols-2">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <Reveal className="relative">
          <p className="eyebrow">Track Your Application</p>
          <h2 className="mt-3 font-display text-4xl text-ink">Check Application Status</h2>
          <p className="mt-4 text-sm leading-7 text-muted">
            Enter the application number printed on your acknowledgement slip (for example{" "}
            <span className="text-ink">DRLM-2026-000123</span>) or scan the QR code on the slip.
          </p>
        </Reveal>
        <div className="relative">
          <form onSubmit={check} className="flex flex-col gap-3 sm:flex-row">
            <input
              className="field flex-1 uppercase"
              placeholder="DRLM-2026-000123"
              value={q}
              onChange={(e) => setQ(e.target.value.toUpperCase())}
            />
            <button className="bg-sage px-7 py-3 text-[12px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep">
              Check
            </button>
          </form>
          {res === "none" && (
            <div className="tab-panel mt-5 border-l-2 border-clay bg-cream px-4 py-3 text-sm leading-6 text-muted">
              No application with this number was found on this device. Please check the number or contact the office at{" "}
              <span className="text-ink">{ORG.email}</span>.
            </div>
          )}
          {res && res !== "none" && (
            <div className="tab-panel mt-5 border border-line bg-paper">
              <div className="flex items-center justify-between gap-3 bg-sage-deep px-4 py-2.5 text-paper">
                <span className="text-sm font-semibold tracking-wide">{res.appNo}</span>
                <span className="stamp bg-[#f3e7cf] px-2 py-0.5 text-[11px] font-bold tracking-[0.12em] text-[#8a6a3b]">
                  {res.status.toUpperCase()}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-line text-sm">
                {[
                  ["Student", res.student.fullName],
                  ["Programme", res.program],
                  ["Submitted", fmtDate(res.submittedAt)],
                  ["Session", ORG.session],
                ].map(([k, v]) => (
                  <div key={k} className="bg-paper px-4 py-3">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{k}</p>
                    <p className="mt-1 font-medium text-ink">{v}</p>
                  </div>
                ))}
              </div>
              {res.remarks && (
                <p className="border-t border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
                  <span className="font-semibold text-ink">Office remarks:</span> {res.remarks}
                </p>
              )}
              <button
                onClick={() => onOpen(res)}
                className="w-full border-t border-line py-3 text-[11px] uppercase tracking-[0.2em] text-sage-deep transition hover:bg-cream"
              >
                View Acknowledgement Slip →
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default function Admission({
  onNavigate,
  initialProgram = "",
  initialStatus = "",
}: {
  onNavigate: Navigate;
  initialProgram?: string;
  initialStatus?: string;
}) {
  const [slip, setSlip] = useState<Application | null>(null);

  useEffect(() => {
    const target = initialStatus ? "status" : initialProgram ? "apply" : "";
    if (!target) return;
    const t = window.setTimeout(() => {
      document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 700);
    return () => window.clearTimeout(t);
  }, [initialProgram, initialStatus]);

  const openSlip = (a: Application) => {
    setSlip(a);
    window.setTimeout(() => window.scrollTo({ top: 380, behavior: "smooth" }), 60);
  };

  const newApplication = () => {
    setSlip(null);
    window.setTimeout(() => document.getElementById("apply")?.scrollIntoView({ behavior: "smooth" }), 80);
  };

  return (
    <div>
      <PageHeader
        image={IMG.nabawi}
        kicker={`Admission · Session ${ORG.session}`}
        title="Admissions Open"
        urdu="درخواست داخلہ"
        sub={`Apply online to ${ORG.name}, Jalna and receive your acknowledgement slip instantly.`}
      />

      {slip ? (
        <SlipView app={slip} onNew={newApplication} />
      ) : (
        <>
          {/* at a glance */}
          <section className="px-5 pt-16 lg:px-8">
            <div className="mx-auto grid max-w-7xl gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
              {[
                { n: PROGRAMMES.length, s: "", l: "Programmes to choose from", plain: false },
                { n: 7, s: "", l: "Simple form sections", plain: false },
                { n: DOCUMENTS.length, s: "", l: "Documents to upload", plain: false },
                { n: 2026, s: "–27", l: "Academic session", plain: true },
              ].map((x, i) => (
                <Reveal key={x.l} delay={i * 80} className="bg-paper p-8">
                  <p className="font-display text-5xl text-sage-deep">
                    <Counter to={x.n} suffix={x.s} plain={x.plain} />
                  </p>
                  <p className="mt-2 text-sm text-muted">{x.l}</p>
                </Reveal>
              ))}
            </div>
          </section>

          {/* process */}
          <section className="px-5 py-24 lg:px-8">
            <SectionHead kicker="How it Works" title="Admission Process" sub="Four clear steps from application to confirmation." />
            <div className="mx-auto mt-14 grid max-w-7xl gap-5 md:grid-cols-2 lg:grid-cols-4">
              {ADMISSION_STEPS.map((s, i) => (
                <Reveal key={s.title} delay={i * 90} className="pillar relative border border-line bg-paper p-7">
                  <span className="pillar-icon block font-display text-5xl text-gold/70">0{i + 1}</span>
                  <h3 className="mt-3 font-display text-2xl text-ink">{s.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted">{s.text}</p>
                  {i < ADMISSION_STEPS.length - 1 && (
                    <span className="absolute -right-4 top-1/2 z-10 hidden h-px w-8 bg-gold lg:block" />
                  )}
                </Reveal>
              ))}
            </div>
          </section>

          {/* documents + important info */}
          <section className="bg-parchment px-5 py-24 lg:px-8">
            <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2">
              <Reveal variant="left" className="border border-line bg-paper p-7 md:p-9">
                <p className="eyebrow">Documents Checklist</p>
                <h3 className="mt-2 font-display text-3xl text-ink">Keep These Ready to Upload</h3>
                <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                  {DOCUMENTS.map((d) => (
                    <li key={d} className="flex items-center gap-3 border-b border-line pb-3 text-sm text-ink">
                      <span className="grid h-5 w-5 shrink-0 place-items-center bg-sage text-[10px] text-paper">✓</span>
                      <span className="flex-1">{d}</span>
                      {DOC_TAGS[d] && (
                        <span className="bg-linen px-2 py-0.5 text-[9px] uppercase tracking-[0.14em] text-muted">
                          {DOC_TAGS[d]}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-5 border-l-2 border-gold bg-cream px-4 py-3 text-xs leading-6 text-muted">
                  {DOC_RULE_NOTE} At least one PAN card of Father or Mother is required.
                </p>
              </Reveal>
              <Reveal variant="right" className="border border-line bg-paper p-7 md:p-9">
                <p className="eyebrow">Important Information</p>
                <h3 className="mt-2 font-display text-3xl text-ink">Please Note</h3>
                <ol className="mt-6 space-y-4">
                  {IMPORTANT_INFO.map((t, i) => (
                    <li key={t} className="flex gap-4 text-sm leading-6 text-muted">
                      <span className="grid h-7 w-7 shrink-0 place-items-center border border-gold font-display text-gold">
                        {i + 1}
                      </span>
                      {t}
                    </li>
                  ))}
                </ol>
                <div className="mt-6 flex gap-3 border border-gold bg-[#f6ecd9] px-4 py-3">
                  <Star className="mt-0.5 h-4 w-4 shrink-0 text-clay" />
                  <p className="text-xs leading-6 text-[#7d5a40]">
                    <span className="font-semibold uppercase">{SLIP_NOTICE}</span> {SLIP_NOTICE_SUB}
                  </p>
                </div>
              </Reveal>
            </div>
          </section>

          {/* form */}
          <section id="apply" className="scroll-mt-20 bg-linen px-4 py-24 sm:px-5 lg:px-8">
            <SectionHead
              kicker="Online Application"
              title="Admission Application Form"
              sub="Fields marked * are required. Your acknowledgement slip is generated as soon as you submit."
            />
            <div className="mx-auto mt-12 max-w-6xl">
              <AdmissionForm initialProgram={initialProgram} onSubmitted={openSlip} />
            </div>
          </section>
        </>
      )}

      <StatusCheck initial={initialStatus} onOpen={openSlip} />

      {!slip && (
        <section className="px-5 pb-24 text-center lg:px-8">
          <Reveal>
            <p className="text-sm text-muted">
              Questions about admission?{" "}
              <button onClick={() => onNavigate("contact")} className="draw-line text-sage-deep">
                Contact the office
              </button>
            </p>
          </Reveal>
        </section>
      )}
    </div>
  );
}
