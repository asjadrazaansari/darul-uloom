import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { GeometricFrame, PageHeader, Reveal, SectionHead, Star } from "../components";
import {
  IMG,
  ORG,
  SADQA_FAQS,
  SADQA_FREQUENCIES,
  SADQA_HADITH,
  SADQA_LOCATIONS,
  SADQA_STEPS,
  SADQA_TIMES,
  SADQA_TIPS,
  type Navigate,
} from "../content";
import { SadqaSlip } from "../forms/Receipt";
import { Check, Field, Toggle } from "../forms/ui";
import { findSadqa, nextSadqaNo, onlyDigits, saveSadqa, stampDate, type SadqaRequest } from "../forms/store";

type Errors = Record<string, string>;

const btnSolid =
  "inline-block bg-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep";

const STAR = "M0 -9 L2.6 -2.6 L9 0 L2.6 2.6 L0 9 L-2.6 2.6 L-9 0 L-2.6 -2.6 Z";

function BoxIllustration() {
  return (
    <svg viewBox="0 0 340 360" className="mx-auto h-auto w-full max-w-[380px]" role="img" aria-label="Sadqa box with stars dropping in">
      <defs>
        <linearGradient id="sb-front" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8aa07a" />
          <stop offset="1" stopColor="#6f8262" />
        </linearGradient>
      </defs>

      {/* shadow */}
      <ellipse cx="170" cy="334" rx="120" ry="9" fill="#d9ccb4" opacity="0.7" />

      {/* falling stars (behind the box top so they vanish into the slot) */}
      {[
        { x: 160, d: "0s" },
        { x: 182, d: "1.4s" },
        { x: 172, d: "2.8s" },
      ].map((s) => (
        <g key={s.d} transform={`translate(${s.x} 112)`}>
          <g className="drop-star" style={{ animationDelay: s.d }}>
            <path d={STAR} fill="#c4a574" />
          </g>
        </g>
      ))}

      <g className="box-bounce">
        {/* right side */}
        <polygon points="262,150 302,120 302,300 262,330" fill="#66775a" />
        {/* front */}
        <rect x="78" y="150" width="184" height="180" fill="url(#sb-front)" />
        {/* top */}
        <polygon points="78,150 118,120 302,120 262,150" fill="#9bb08b" />
        {/* slot */}
        <polygon points="146,134 196,134 206,126 156,126" fill="#5c6b52" />
        {/* gold band */}
        <rect x="78" y="150" width="184" height="11" fill="#c4a574" />
        <polygon points="262,150 302,120 302,131 262,161" fill="#b39264" />

        {/* label */}
        <rect x="98" y="182" width="144" height="116" fill="#fffdf8" stroke="#c4a574" strokeWidth="1.5" />
        <rect x="104" y="188" width="132" height="104" fill="none" stroke="#e4d9c5" strokeWidth="1" />
        <path d="M170 196 L174 207 L185 211 L174 215 L170 226 L166 215 L155 211 L166 207 Z" fill="#c4a574" fillOpacity="0.85" />
        <text
          x="170"
          y="252"
          textAnchor="middle"
          fontFamily="'Noto Naskh Arabic', 'Noto Nastaliq Urdu', serif"
          fontWeight="700"
          fontSize="22"
          fill="#5c6b52"
        >
          صدقہ باکس
        </text>
        <text
          x="170"
          y="276"
          textAnchor="middle"
          fontFamily="Oswald, 'Arial Narrow', Arial, sans-serif"
          fontWeight="600"
          fontSize="13"
          letterSpacing="3"
          fill="#7a7368"
        >
          SADQA BOX
        </text>
      </g>
    </svg>
  );
}

import { SERVER, errorText } from "../api/client";
import { requestBoxRemote } from "../api/public";
import { toast } from "../portal/ui";
import ServerStatusCheck from "./ServerStatusCheck";

/** server mode: a status look-up needs the number AND the registered mobile; demo mode keeps the local look-up */
function StatusCheck(props: { initial: string; onOpen: (r: SadqaRequest) => void }) {
  return SERVER ? <ServerStatusCheck kind="sadqa" initial={props.initial} /> : <LocalStatusCheck {...props} />;
}

function LocalStatusCheck({ initial, onOpen }: { initial: string; onOpen: (r: SadqaRequest) => void }) {
  const [q, setQ] = useState(initial);
  const [res, setRes] = useState<SadqaRequest | "none" | null>(() => (initial ? (findSadqa(initial) ?? "none") : null));

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setRes(findSadqa(q) ?? "none");
  };

  return (
    <section id="sadqa-status" className="scroll-mt-24 px-5 py-24 lg:px-8">
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 overflow-hidden border border-line bg-paper p-7 md:p-12 lg:grid-cols-2">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <Reveal className="relative">
          <p className="eyebrow">Track Your Request</p>
          <h2 className="mt-3 font-display text-4xl text-ink">Check Request Status</h2>
          <p className="mt-4 text-sm leading-7 text-muted">
            Enter the request number printed on your slip (for example <span className="text-ink">SBX-2026-000001</span>) or
            scan the QR code on the slip.
          </p>
        </Reveal>
        <div className="relative">
          <form onSubmit={check} className="flex flex-col gap-3 sm:flex-row">
            <input
              className="field flex-1 uppercase"
              placeholder="SBX-2026-000001"
              value={q}
              onChange={(e) => setQ(e.target.value.toUpperCase())}
            />
            <button className="bg-sage px-7 py-3 text-[12px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep">
              Check
            </button>
          </form>
          {res === "none" && (
            <div className="tab-panel mt-5 border-l-2 border-clay bg-cream px-4 py-3 text-sm leading-6 text-muted">
              No request with this number was found on this device. Please check the number or contact the office at{" "}
              <span className="text-ink">{ORG.email}</span>.
            </div>
          )}
          {res && res !== "none" && (
            <div className="tab-panel mt-5 border border-line bg-paper">
              <div className="flex items-center justify-between gap-3 bg-sage-deep px-4 py-2.5 text-paper">
                <span className="text-sm font-semibold tracking-wide">{res.no}</span>
                <span className="stamp bg-[#f3e7cf] px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a6a3b]">
                  {res.status}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-line text-sm">
                {[
                  ["Requester", res.name],
                  ["Boxes", String(res.boxes)],
                  ["Place", `${res.locationType} · ${res.city}`],
                  ["Submitted", stampDate(res.createdAt)],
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
                View Request Slip →
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function validate(f: {
  name: string;
  mobile: string;
  email: string;
  locationType: string;
  address: string;
  city: string;
  pin: string;
  agree: boolean;
}): Errors {
  const e: Errors = {};
  if (!f.name.trim()) e.name = "Please enter your full name";
  if (onlyDigits(f.mobile).length !== 10) e.mobile = "Enter a 10-digit mobile number";
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email address";
  if (!f.locationType) e.locationType = "Please select where the box will be kept";
  if (!f.address.trim()) e.address = "Address is required";
  if (!f.city.trim()) e.city = "City is required";
  if (onlyDigits(f.pin).length !== 6) e.pin = "Enter a 6-digit PIN code";
  if (!f.agree) e.agree = "Please accept the declaration";
  return e;
}

export default function SadqaBox({ onNavigate, initialStatus = "" }: { onNavigate: Navigate; initialStatus?: string }) {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [locationType, setLocationType] = useState("Home");
  const [placeName, setPlaceName] = useState("");
  const [address, setAddress] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("Jalna");
  const [pin, setPin] = useState("");
  const [boxes, setBoxes] = useState(1);
  const [frequency, setFrequency] = useState(SADQA_FREQUENCIES[0]);
  const [contactTime, setContactTime] = useState(SADQA_TIMES[3]);
  const [note, setNote] = useState("");
  const [agree, setAgree] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState<SadqaRequest | null>(null);
  const [faq, setFaq] = useState<number | null>(0);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialStatus) return;
    const t = window.setTimeout(
      () => document.getElementById("sadqa-status")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      700
    );
    return () => window.clearTimeout(t);
  }, [initialStatus]);

  const goForm = () => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const openSlip = (r: SadqaRequest) => {
    setRec(r);
    window.setTimeout(() => window.scrollTo({ top: 380, behavior: "smooth" }), 60);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validate({ name, mobile, email, locationType, address, city, pin, agree });
    setErrors(errs);
    if (Object.keys(errs).length) {
      window.setTimeout(() => {
        document.querySelector("[data-err='1']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return;
    }
    setBusy(true);
    window.setTimeout(() => {
      const r: SadqaRequest = {
        no: SERVER ? "" : nextSadqaNo(), // server mode: the server issues the number
        createdAt: new Date().toISOString(),
        status: "Request Received",
        name: name.trim(),
        mobile: onlyDigits(mobile),
        email: email.trim(),
        locationType,
        placeName: placeName.trim(),
        address: address.trim(),
        area: area.trim(),
        city: city.trim(),
        pin: onlyDigits(pin),
        boxes,
        frequency,
        contactTime,
        note: note.trim(),
      };
      if (SERVER) {
        // the request is stored on the server, which returns the request number shown on the slip
        requestBoxRemote(r)
          .then((rc) => openSlip({ ...r, no: rc.requestNo, createdAt: rc.createdAt }))
          .catch((e) => toast(errorText(e), "warn"))
          .finally(() => setBusy(false));
        return;
      }
      saveSadqa(r);
      setBusy(false);
      openSlip(r);
    }, 1100);
  };

  const fresh = () => {
    setRec(null);
    setAgree(false);
    setNote("");
    window.setTimeout(goForm, 80);
  };

  return (
    <div>
      <PageHeader
        image={IMG.foodAid2}
        kicker="Sadqa Box"
        title="Request for a Sadqa Box"
        urdu="صدقہ باکس کی درخواست"
        sub="Keep a Sadqa Box at your home, shop or masjid — and make giving a daily habit."
      />

      {rec ? (
        <section className="px-4 py-16 sm:px-5 lg:px-8">
          <div className="mx-auto mb-8 flex max-w-[940px] flex-col gap-5 border border-line bg-paper p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center bg-sage text-xl text-paper">✓</span>
              <div>
                <p className="eyebrow">Request Submitted</p>
                <p className="mt-1 font-display text-2xl leading-snug text-ink">
                  JazakAllah Khair — your request number is <span className="whitespace-nowrap text-sage-deep">{rec.no}</span>
                </p>
                <p className="mt-1 text-xs text-muted">The office will contact you on {rec.mobile}.</p>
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
                onClick={fresh}
                className="border border-line px-5 py-3 text-[11px] uppercase tracking-[0.2em] text-muted transition hover:border-gold"
              >
                New Request
              </button>
            </div>
          </div>
          <div className="clip-up">
            <SadqaSlip rec={rec} />
          </div>
          {createPortal(
            <div className="print-portal">
              <SadqaSlip rec={rec} />
            </div>,
            document.body
          )}
        </section>
      ) : (
        <>
          {/* intro with animated box */}
          <section className="relative overflow-hidden px-5 py-24 lg:px-8">
            <div className="pattern-veil pointer-events-none absolute inset-0" />
            <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">
              <Reveal variant="left">
                <p className="eyebrow">Small Drops · Big Reward</p>
                <h2 className="mt-3 font-display text-4xl leading-tight text-ink md:text-5xl">A Little Sadqa, Every Single Day</h2>
                <p className="mt-5 text-base leading-8 text-muted">
                  A Sadqa Box is a small collection box kept at your home, shop or masjid. Family members drop small
                  amounts daily. The office collects the box on a schedule, records it against the box number and uses it
                  for education and welfare.
                </p>
                <div className="mt-8 border-l-2 border-gold bg-paper/80 px-6 py-5">
                  <p className="font-arabic text-3xl leading-relaxed text-sage-deep">{SADQA_HADITH.ar}</p>
                  <p className="mt-2 font-display text-2xl italic text-ink">{SADQA_HADITH.en}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.22em] text-muted">{SADQA_HADITH.src}</p>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <button onClick={goForm} className={btnSolid}>
                    Request a Box
                  </button>
                  <button
                    onClick={() => onNavigate("donate")}
                    className="border border-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-sage-deep transition hover:bg-sage hover:text-paper"
                  >
                    Donate Instead
                  </button>
                </div>
              </Reveal>
              <Reveal variant="right">
                <div className="border border-line bg-paper p-8 shadow-[0_24px_60px_rgba(74,69,60,0.08)]">
                  <BoxIllustration />
                  <p className="mt-2 text-center text-[11px] uppercase tracking-[0.26em] text-sage">Drop · Collect · Distribute</p>
                </div>
              </Reveal>
            </div>
          </section>

          {/* steps */}
          <section className="bg-linen px-5 py-24 lg:px-8">
            <SectionHead kicker="How it Works" title="From Request to Collection" sub="Four clear steps." />
            <div className="mx-auto mt-14 grid max-w-7xl gap-5 md:grid-cols-2 lg:grid-cols-4">
              {SADQA_STEPS.map((s, i) => (
                <Reveal key={s.title} delay={i * 90} className="pillar relative border border-line bg-paper p-7">
                  <span className="pillar-icon block font-display text-5xl text-gold/70">0{i + 1}</span>
                  <h3 className="mt-3 font-display text-2xl text-ink">{s.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted">{s.text}</p>
                  {i < SADQA_STEPS.length - 1 && <span className="absolute -right-4 top-1/2 z-10 hidden h-px w-8 bg-gold lg:block" />}
                </Reveal>
              ))}
            </div>
          </section>

          {/* guidelines */}
          <section className="px-5 py-24 lg:px-8">
            <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
              <Reveal variant="left" className="img-blend overflow-hidden">
                <img src={IMG.dropInBox} alt="A hand placing a note in a donation box" className="aspect-[5/4] w-full object-cover" />
              </Reveal>
              <Reveal variant="right">
                <p className="eyebrow">Guidelines</p>
                <h2 className="mt-3 font-display text-4xl text-ink md:text-5xl">Keeping Your Sadqa Box</h2>
                <ul className="mt-7 space-y-4">
                  {SADQA_TIPS.map((t, i) => (
                    <Reveal key={t} delay={i * 60} className="flex gap-3 text-sm leading-7 text-muted">
                      <Star className="mt-1.5 h-4 w-4 shrink-0 text-gold" />
                      <span>{t}</span>
                    </Reveal>
                  ))}
                </ul>
              </Reveal>
            </div>
          </section>

          {/* form */}
          <section className="relative overflow-hidden bg-parchment px-4 py-24 sm:px-5 lg:px-8">
            <div className="pattern-veil pointer-events-none absolute inset-0" />
            <div ref={formRef} className="relative scroll-mt-24">
              <SectionHead
                kicker="Request Form"
                title="Request Your Sadqa Box"
                sub="Fields marked * are required. You will receive a request slip right after submitting."
              />
              <form onSubmit={submit} noValidate className="relative mx-auto mt-12 max-w-4xl border border-line bg-paper p-6 md:p-10">
                {busy && (
                  <div className="absolute inset-0 z-10 grid place-items-center bg-paper/92 backdrop-blur-sm">
                    <div className="text-center">
                      <div className="mx-auto h-12 w-12 animate-spin border-2 border-line border-t-sage" />
                      <p className="mt-6 font-display text-2xl text-ink">Preparing your request slip…</p>
                    </div>
                  </div>
                )}

                <p className="eyebrow">1 · Your Details</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div data-err={errors.name ? "1" : undefined} className="sm:col-span-2">
                    <Field label="Full Name" required error={errors.name}>
                      <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
                    </Field>
                  </div>
                  <div data-err={errors.mobile ? "1" : undefined}>
                    <Field label="Mobile Number" required error={errors.mobile}>
                      <input
                        className="field"
                        inputMode="numeric"
                        maxLength={10}
                        value={mobile}
                        onChange={(e) => setMobile(onlyDigits(e.target.value))}
                        placeholder="10-digit mobile"
                      />
                    </Field>
                  </div>
                  <div data-err={errors.email ? "1" : undefined}>
                    <Field label="Email Address" error={errors.email}>
                      <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                    </Field>
                  </div>
                </div>

                <p className="eyebrow mt-10">2 · Where Will the Box Be Kept?</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2" data-err={errors.locationType ? "1" : undefined}>
                    <Field label="Location Type" required group error={errors.locationType}>
                      <Toggle options={SADQA_LOCATIONS} value={locationType} onChange={setLocationType} />
                    </Field>
                  </div>
                  {locationType !== "Home" && (
                    <Field label={`Name of ${locationType === "Masjid" ? "Masjid" : "Place"} (optional)`} className="sm:col-span-2">
                      <input
                        className="field"
                        value={placeName}
                        onChange={(e) => setPlaceName(e.target.value)}
                        placeholder={locationType === "Masjid" ? "e.g. Masjid-e-Noori" : "e.g. shop or office name"}
                      />
                    </Field>
                  )}
                  <div className="sm:col-span-2" data-err={errors.address ? "1" : undefined}>
                    <Field label="Address" required error={errors.address}>
                      <input className="field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House / shop no., street" />
                    </Field>
                  </div>
                  <Field label="Mohalla / Area">
                    <input className="field" value={area} onChange={(e) => setArea(e.target.value)} placeholder="e.g. Noori Colony" />
                  </Field>
                  <div data-err={errors.city ? "1" : undefined}>
                    <Field label="City" required error={errors.city}>
                      <input className="field" value={city} onChange={(e) => setCity(e.target.value)} />
                    </Field>
                  </div>
                  <div data-err={errors.pin ? "1" : undefined}>
                    <Field label="PIN Code" required error={errors.pin}>
                      <input
                        className="field"
                        inputMode="numeric"
                        maxLength={6}
                        value={pin}
                        onChange={(e) => setPin(onlyDigits(e.target.value))}
                        placeholder="e.g. 431203"
                      />
                    </Field>
                  </div>
                </div>

                <p className="eyebrow mt-10">3 · Box Preferences</p>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <Field label="Number of Boxes" group>
                    <div className="inline-flex items-stretch border border-line">
                      <button
                        type="button"
                        onClick={() => setBoxes((b) => Math.max(1, b - 1))}
                        className="w-11 text-xl text-muted transition hover:bg-cream"
                        aria-label="Fewer boxes"
                      >
                        −
                      </button>
                      <span className="grid w-14 place-items-center border-x border-line font-display text-2xl text-ink">{boxes}</span>
                      <button
                        type="button"
                        onClick={() => setBoxes((b) => Math.min(5, b + 1))}
                        className="w-11 text-xl text-muted transition hover:bg-cream"
                        aria-label="More boxes"
                      >
                        +
                      </button>
                    </div>
                  </Field>
                  <Field label="Best Time to Call" group>
                    <Toggle options={SADQA_TIMES} value={contactTime} onChange={setContactTime} />
                  </Field>
                  <Field label="Collection" group className="sm:col-span-2">
                    <Toggle options={SADQA_FREQUENCIES} value={frequency} onChange={setFrequency} />
                  </Field>
                  <Field label="Remarks (optional)" className="sm:col-span-2">
                    <textarea
                      className="field resize-y"
                      rows={3}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Anything the office should know — landmark, timing, etc."
                    />
                  </Field>
                </div>

                <div className="mt-8" data-err={errors.agree ? "1" : undefined}>
                  <Check checked={agree} onChange={setAgree}>
                    I will keep the box in a safe and respectful place, will not open it myself, and will hand it over to the
                    office team for collection.
                  </Check>
                  {errors.agree && <p className="mt-2 text-xs text-clay">{errors.agree}</p>}
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-line pt-6">
                  <button
                    type="submit"
                    disabled={busy}
                    className="bg-gold px-8 py-4 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-[#b39264]"
                  >
                    Submit Request
                  </button>
                  <p className="text-xs leading-6 text-muted">A request does not guarantee allotment — the office will confirm after verification.</p>
                </div>
              </form>
            </div>
          </section>
        </>
      )}

      <StatusCheck initial={initialStatus} onOpen={openSlip} />

      {/* faq */}
      <section className="bg-linen px-5 py-24 lg:px-8">
        <SectionHead kicker="Questions" title="Sadqa Box FAQs" />
        <div className="mx-auto mt-12 max-w-3xl">
          {SADQA_FAQS.map((f, i) => (
            <Reveal key={f.q} delay={i * 40} className="border-b border-line">
              <button onClick={() => setFaq(faq === i ? null : i)} className="flex w-full items-center justify-between gap-4 py-5 text-left">
                <span className="font-display text-xl text-ink">{f.q}</span>
                <span className={`text-xl text-gold transition-transform duration-300 ${faq === i ? "rotate-45" : ""}`}>+</span>
              </button>
              <div className={`acc-body ${faq === i ? "open" : ""}`}>
                <div>
                  <p className="pb-5 text-sm leading-7 text-muted">{f.a}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="px-5 py-20 text-center lg:px-8">
        <Reveal>
          <GeometricFrame className="mx-auto h-8 w-44 text-gold" />
          <h2 className="mt-2 font-display text-4xl text-ink">Prefer to give directly?</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted">
            You can also pledge Zakat, Sadqa or Lillah right now and receive a reference slip.
          </p>
          <button onClick={() => onNavigate("donate")} className={`${btnSolid} mt-8`}>
            Go to Donate
          </button>
        </Reveal>
      </section>
    </div>
  );
}
