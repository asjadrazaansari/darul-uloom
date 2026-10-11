import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { GeometricFrame, PageHeader, Reveal, SectionHead, Star } from "../components";
import {
  DONATE_AMOUNTS,
  DONATE_FAQS,
  DONATE_PURPOSES,
  DONATE_STEPS,
  IMG,
  ORG,
  PAYMENT,
  PAY_MODES,
  SADQA_HADITH,
  type Navigate,
} from "../content";
import { DonationSlip } from "../forms/Receipt";
import { Check, Field, Toggle } from "../forms/ui";
import { inr, nextDonationNo, onlyDigits, saveDonation, type DonationRecord } from "../forms/store";

import { SERVER, errorText } from "../api/client";
import { pledgeRemote } from "../api/public";
import { toast } from "../portal/ui";

type Errors = Record<string, string>;

const btnSolid =
  "inline-block bg-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep";

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  const copy = () => {
    navigator.clipboard
      ?.writeText(text)
      .then(() => {
        setDone(true);
        window.setTimeout(() => setDone(false), 1500);
      })
      .catch(() => {});
  };
  return (
    <button
      type="button"
      onClick={copy}
      className="ml-2 shrink-0 border border-line px-2 py-0.5 align-middle text-[10px] uppercase tracking-[0.14em] text-muted transition hover:border-gold"
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function PaymentCard() {
  // [label, value, show a copy button]
  const rows: [string, string, boolean?][] = [
    ["Account Name", PAYMENT.accountName],
    ["Bank", PAYMENT.bank],
    ["Account Number", PAYMENT.accountNo, true],
    ["IFSC Code", PAYMENT.ifsc, true],
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Reveal variant="left" className="border border-line bg-paper">
        <div className="bg-sage-deep px-6 py-3 text-paper">
          <p className="text-[11px] uppercase tracking-[0.22em]">Bank Transfer · NEFT / IMPS / RTGS</p>
        </div>
        <table className="w-full border-collapse text-sm">
          <tbody>
            {rows.map(([k, v, copy]) => (
              <tr key={k} className="border-b border-line last:border-b-0">
                <td className="w-28 bg-cream px-3 py-3.5 align-top text-[11px] uppercase tracking-[0.14em] text-muted sm:w-40 sm:px-5">{k}</td>
                <td className="break-words px-3 py-3.5 font-medium text-ink sm:px-5">
                  {v}
                  {copy && <CopyBtn text={v} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="border-t border-line bg-cream px-5 py-3 text-xs leading-6 text-muted">
          If you have a pledge reference number, please write it in the payment remark.
        </p>
      </Reveal>

      <Reveal variant="right" className="border border-line bg-paper">
        <div className="bg-sage-deep px-6 py-3 text-paper">
          <p className="text-[11px] uppercase tracking-[0.22em]">UPI · Cash · Cheque / DD</p>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-[180px_1fr] sm:p-6">
          <div className="mx-auto w-full max-w-[220px] sm:max-w-none">
            <img src={PAYMENT.qr} alt="UPI QR code of the Trust" className="aspect-square w-full border border-line bg-white" />
            <a
              href={PAYMENT.qr}
              download="Aalahazrat-Society-UPI-QR.png"
              className="mt-2 block text-center text-[10px] uppercase tracking-[0.16em] text-sage-deep underline underline-offset-4"
            >
              Save QR image
            </a>
          </div>
          <div className="min-w-0 space-y-3 text-sm leading-7 text-muted">
            <p>
              <span className="font-semibold text-ink">UPI ID:</span> <span className="break-all">{PAYMENT.upi}</span>
              <CopyBtn text={PAYMENT.upi} />
            </p>
            <p>
              <span className="font-semibold text-ink">In person:</span> {ORG.addressShort}. A written receipt is given on the spot.
            </p>
            <p>
              <span className="font-semibold text-ink">Cheque / DD:</span> in favour of “{ORG.trust}”.
            </p>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

function validate(f: {
  purpose: string;
  amount: number;
  name: string;
  mobile: string;
  email: string;
  city: string;
  mode: string;
}): Errors {
  const e: Errors = {};
  if (!f.purpose) e.purpose = "Please select where you want to give";
  if (!f.amount || f.amount < 10) e.amount = "Enter an amount of at least ₹ 10";
  if (f.amount > 10000000) e.amount = "Please enter a smaller amount or contact the office";
  if (!f.name.trim()) e.name = "Please enter your full name";
  if (onlyDigits(f.mobile).length !== 10) e.mobile = "Enter a 10-digit mobile number";
  if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "Enter a valid email address";
  if (!f.city.trim()) e.city = "City is required";
  if (!f.mode) e.mode = "Please select a payment mode";
  return e;
}

export default function Donate({ onNavigate, initialPurpose = "" }: { onNavigate: Navigate; initialPurpose?: string }) {
  const [purpose, setPurpose] = useState(initialPurpose);
  const [amount, setAmount] = useState<number>(1000);
  const [custom, setCustom] = useState("");
  const [mode, setMode] = useState("UPI");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [esaal, setEsaal] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState<DonationRecord | null>(null);
  const [faq, setFaq] = useState<number | null>(0);
  // the pledge form sits behind a button; it opens straight away when a purpose was picked elsewhere
  const [showForm, setShowForm] = useState(!!initialPurpose);
  const formRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!initialPurpose) return;
    const t = window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 700);
    return () => window.clearTimeout(t);
  }, [initialPurpose]);

  const chosen = DONATE_PURPOSES.find((p) => p.id === purpose);

  const pickPurpose = (id: string) => {
    setPurpose(id);
    setErrors((x) => ({ ...x, purpose: "" }));
  };

  const pickAmount = (n: number) => {
    setAmount(n);
    setCustom("");
    setErrors((x) => ({ ...x, amount: "" }));
  };

  const onCustom = (v: string) => {
    const d = onlyDigits(v).slice(0, 8);
    setCustom(d);
    setAmount(d ? Number(d) : 0);
    setErrors((x) => ({ ...x, amount: "" }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validate({ purpose, amount, name, mobile, email, city, mode });
    setErrors(errs);
    if (Object.keys(errs).length) {
      window.setTimeout(() => {
        document.querySelector("[data-err='1']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return;
    }
    setBusy(true);
    window.setTimeout(() => {
      const r: DonationRecord = {
        no: SERVER ? "" : nextDonationNo(PAYMENT.donatePrefix), // server mode: the server issues the number
        createdAt: new Date().toISOString(),
        status: "Awaiting Payment",
        purpose: chosen?.title ?? purpose,
        purposeUrdu: chosen?.ur ?? "",
        amount,
        mode,
        name: name.trim(),
        mobile: onlyDigits(mobile),
        email: email.trim(),
        city: city.trim(),
        anonymous,
        esaal: esaal.trim(),
        note: note.trim(),
      };
      if (SERVER) {
        // the pledge is stored on the server, which returns the reference number shown on the slip
        pledgeRemote(r)
          .then((rc) => {
            setRec({ ...r, no: rc.referenceNo, createdAt: rc.createdAt });
            window.setTimeout(() => window.scrollTo({ top: 380, behavior: "smooth" }), 60);
          })
          .catch((e) => toast(errorText(e), "warn"))
          .finally(() => setBusy(false));
        return;
      }
      saveDonation(r);
      setBusy(false);
      setRec(r);
      window.setTimeout(() => window.scrollTo({ top: 380, behavior: "smooth" }), 60);
    }, 1100);
  };

  const again = () => {
    setRec(null);
    setNote("");
    setEsaal("");
    setShowForm(true);
    window.setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };

  const paymentSection = (bg: string) => (
    <section className={`${bg} px-5 py-24 lg:px-8`}>
      <SectionHead
        kicker="Payment Details"
        title="Where to Send Your Donation"
        sub="Pay directly by UPI or bank transfer. If you make a pledge below, quote its reference number in the payment remark."
      />
      <div className="mx-auto mt-12 max-w-6xl">
        <PaymentCard />
      </div>
    </section>
  );

  return (
    <div>
      <PageHeader
        image={IMG.donationCentre}
        kicker="Donate"
        title="Your Extra is Someone’s Need"
        urdu="صدقہ و خیرات"
        sub="Support education and welfare through Zakat, Sadqa and Lillah — every gift is a trust."
      />

      {rec ? (
        <section className="px-4 py-16 sm:px-5 lg:px-8">
          <div className="mx-auto mb-8 flex max-w-[940px] flex-col gap-5 border border-line bg-paper p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-4">
              <span className="grid h-12 w-12 shrink-0 place-items-center bg-sage text-xl text-paper">✓</span>
              <div>
                <p className="eyebrow">Pledge Recorded</p>
                <p className="mt-1 font-display text-2xl leading-snug text-ink">
                  JazakAllah Khair — your reference is <span className="whitespace-nowrap text-sage-deep">{rec.no}</span>
                </p>
                <p className="mt-1 text-xs text-muted">
                  Now send {inr(rec.amount)} using {rec.mode} and quote this number.
                </p>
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
                onClick={again}
                className="border border-line px-5 py-3 text-[11px] uppercase tracking-[0.2em] text-muted transition hover:border-gold"
              >
                New Pledge
              </button>
            </div>
          </div>
          <div className="clip-up">
            <DonationSlip rec={rec} />
          </div>
          {createPortal(
            <div className="print-portal">
              <DonationSlip rec={rec} />
            </div>,
            document.body
          )}
        </section>
      ) : (
        <>
          {/* hadith */}
          <section className="px-5 py-20 lg:px-8">
            <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
              <Reveal variant="left">
                <p className="eyebrow">Sadqa · Zakat · Lillah</p>
                <h2 className="mt-3 font-display text-4xl leading-tight text-ink md:text-5xl">
                  Give with Sincerity, Give with Hope
                </h2>
                <p className="mt-5 text-base leading-8 text-muted">
                  {ORG.trust} serves through Islamic education and welfare in Jalna. Your contribution helps students of
                  Hifz and Alimiyat, books and learning materials, and needy families of the community.
                </p>
                <div className="mt-8 border-l-2 border-gold bg-paper px-6 py-5">
                  <p className="font-arabic text-3xl leading-relaxed text-sage-deep">{SADQA_HADITH.ar}</p>
                  <p className="mt-2 font-display text-2xl italic text-ink">{SADQA_HADITH.en}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.22em] text-muted">{SADQA_HADITH.src}</p>
                </div>
                <div className="mt-8 flex flex-wrap gap-3">
                  <a
                    href="#give"
                    onClick={(e) => {
                      e.preventDefault();
                      formRef.current?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={btnSolid}
                  >
                    Donate Now
                  </a>
                  <button
                    onClick={() => onNavigate("sadqa")}
                    className="border border-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-sage-deep transition hover:bg-sage hover:text-paper"
                  >
                    Request a Sadqa Box
                  </button>
                </div>
              </Reveal>
              <Reveal variant="right" className="grid grid-cols-2 gap-3">
                <div className="img-blend col-span-2 overflow-hidden">
                  <img src={IMG.foodAid} alt="Volunteers with a food aid box" className="aspect-[16/9] w-full object-cover" />
                </div>
                <div className="img-blend overflow-hidden">
                  <img src={IMG.foodAid2} alt="Food distribution" className="aspect-square w-full object-cover" />
                </div>
                <div className="img-blend overflow-hidden">
                  <img src={IMG.volunteers} alt="Volunteers preparing donations" className="aspect-square w-full object-cover" />
                </div>
              </Reveal>
            </div>
          </section>

          {/* purposes */}
          <section className="bg-linen px-5 py-24 lg:px-8">
            <SectionHead kicker="Ways to Give" title="Where Would You Like to Give?" sub="Choose a purpose — it will be selected in the form below." />
            <div className="mx-auto mt-14 grid max-w-7xl gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {DONATE_PURPOSES.map((p, i) => (
                <Reveal key={p.id} delay={i * 70}>
                  <button
                    onClick={() => {
                      pickPurpose(p.id);
                      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className={`book-card group relative h-full w-full overflow-hidden border bg-paper text-left ${
                      purpose === p.id ? "border-sage" : "border-line"
                    }`}
                  >
                    <div className="aspect-[16/10] overflow-hidden">
                      <img src={p.image} alt={p.title} className="h-full w-full object-cover" />
                    </div>
                    <div className="p-6">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-2xl text-ink">{p.title}</h3>
                        <span className="urdu text-lg text-sage-deep" style={{ lineHeight: 1.8 }}>
                          {p.ur}
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-7 text-muted">{p.text}</p>
                      <span className="draw-line mt-4 inline-block text-[11px] uppercase tracking-[0.22em] text-sage-deep">
                        {purpose === p.id ? "Selected ✓" : "Give for this →"}
                      </span>
                    </div>
                  </button>
                </Reveal>
              ))}
            </div>
          </section>

          {/* steps */}
          <section className="px-5 py-24 lg:px-8">
            <SectionHead kicker="How it Works" title="Simple, Transparent, Trusted" sub="Four steps from pledge to confirmation." />
            <div className="mx-auto mt-14 grid max-w-7xl gap-5 md:grid-cols-2 lg:grid-cols-4">
              {DONATE_STEPS.map((s, i) => (
                <Reveal key={s.title} delay={i * 90} className="pillar relative border border-line bg-paper p-7">
                  <span className="pillar-icon block font-display text-5xl text-gold/70">0{i + 1}</span>
                  <h3 className="mt-3 font-display text-2xl text-ink">{s.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-muted">{s.text}</p>
                  {i < DONATE_STEPS.length - 1 && <span className="absolute -right-4 top-1/2 z-10 hidden h-px w-8 bg-gold lg:block" />}
                </Reveal>
              ))}
            </div>
          </section>

          {/* payment details — before the form */}
          {paymentSection("bg-linen")}

          {/* form */}
          <section id="give" className="relative scroll-mt-20 overflow-hidden bg-parchment px-4 py-24 sm:px-5 lg:px-8">
            <div className="pattern-veil pointer-events-none absolute inset-0" />
            <div ref={formRef} className="relative scroll-mt-24">
              <SectionHead kicker="Donation Pledge" title="Make Your Pledge" sub="Fields marked * are required. You will receive a reference slip right after submitting." />
              {!showForm && (
                <div className="mt-10 text-center">
                  <button type="button" onClick={() => setShowForm(true)} className={btnSolid}>
                    Make a Pledge
                  </button>
                </div>
              )}
              {showForm && (
              <form onSubmit={submit} noValidate className="mx-auto mt-12 grid max-w-6xl gap-8 lg:grid-cols-[1fr_320px]">
                <div className="relative border border-line bg-paper p-6 md:p-10">
                  {busy && (
                    <div className="absolute inset-0 z-10 grid place-items-center bg-paper/92 backdrop-blur-sm">
                      <div className="text-center">
                        <div className="mx-auto h-12 w-12 animate-spin border-2 border-line border-t-sage" />
                        <p className="mt-6 font-display text-2xl text-ink">Preparing your pledge slip…</p>
                      </div>
                    </div>
                  )}

                  {/* purpose */}
                  <div data-err={errors.purpose ? "1" : undefined}>
                    <p className="eyebrow">1 · Purpose</p>
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {DONATE_PURPOSES.map((p) => (
                        <button
                          type="button"
                          key={p.id}
                          onClick={() => pickPurpose(p.id)}
                          className={`border px-3 py-3 text-left transition ${
                            purpose === p.id ? "border-sage bg-sage/10" : "border-line bg-paper hover:border-gold"
                          }`}
                        >
                          <span className="block text-sm font-semibold leading-tight text-ink">{p.title}</span>
                          <span className="urdu block text-sm text-sage-deep" style={{ lineHeight: 1.8 }}>
                            {p.ur}
                          </span>
                        </button>
                      ))}
                    </div>
                    {errors.purpose && <p className="mt-2 text-xs text-clay">{errors.purpose}</p>}
                  </div>

                  {/* amount */}
                  <div className="mt-10" data-err={errors.amount ? "1" : undefined}>
                    <p className="eyebrow">2 · Amount (₹)</p>
                    <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {DONATE_AMOUNTS.map((n) => (
                        <button
                          type="button"
                          key={n}
                          onClick={() => pickAmount(n)}
                          className={`amount-chip ${!custom && amount === n ? "on" : ""}`}
                        >
                          ₹ {n.toLocaleString("en-IN")}
                        </button>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center border border-line bg-paper focus-within:border-gold">
                      <span className="px-4 font-display text-2xl text-gold">₹</span>
                      <input
                        inputMode="numeric"
                        value={custom}
                        onChange={(e) => onCustom(e.target.value)}
                        placeholder="Or enter any amount"
                        className="w-full bg-transparent py-3.5 pr-4 text-lg text-ink outline-none placeholder:text-[#b3aa9b]"
                      />
                    </div>
                    {errors.amount && <p className="mt-2 text-xs text-clay">{errors.amount}</p>}
                  </div>

                  {/* donor */}
                  <div className="mt-10">
                    <p className="eyebrow">3 · Your Details</p>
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
                      <div data-err={errors.city ? "1" : undefined}>
                        <Field label="City" required error={errors.city}>
                          <input className="field" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Jalna" />
                        </Field>
                      </div>
                      <div data-err={errors.email ? "1" : undefined} className="sm:col-span-2">
                        <Field label="Email Address" error={errors.email}>
                          <input type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
                        </Field>
                      </div>
                      <Field label="Esaal-e-Sawab For (optional)" className="sm:col-span-2">
                        <input
                          className="field"
                          value={esaal}
                          onChange={(e) => setEsaal(e.target.value)}
                          placeholder="Name of a deceased relative or loved one"
                        />
                      </Field>
                      <Field label="Note (optional)" className="sm:col-span-2">
                        <textarea className="field resize-y" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
                      </Field>
                      <div className="sm:col-span-2">
                        <Check checked={anonymous} onChange={setAnonymous}>
                          Keep my name private — do not display it publicly.
                        </Check>
                      </div>
                    </div>
                  </div>

                  {/* mode */}
                  <div className="mt-10" data-err={errors.mode ? "1" : undefined}>
                    <p className="eyebrow">4 · How Will You Pay?</p>
                    <div className="mt-4">
                      <Toggle options={PAY_MODES} value={mode} onChange={setMode} />
                    </div>
                    <p className="mt-3 text-xs leading-6 text-muted">
                      This form records your pledge only. You will send the amount using this mode, quoting your reference
                      number.
                    </p>
                    {errors.mode && <p className="mt-2 text-xs text-clay">{errors.mode}</p>}
                  </div>

                  <div className="mt-10 border-t border-line pt-6">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full bg-gold px-7 py-4 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-[#b39264] sm:w-auto"
                    >
                      Submit Pledge {amount >= 10 ? `· ${inr(amount)}` : ""}
                    </button>
                  </div>
                </div>

                {/* summary */}
                <aside className="h-fit border border-line bg-paper lg:sticky lg:top-28">
                  <div className="bg-sage-deep px-5 py-3 text-paper">
                    <p className="text-[11px] uppercase tracking-[0.22em]">Your Pledge</p>
                  </div>
                  <div className="p-5">
                    <p className="font-display text-5xl text-sage-deep">{amount >= 10 ? inr(amount) : "₹ —"}</p>
                    <dl className="mt-5 space-y-3 text-sm">
                      {[
                        ["Purpose", chosen ? `${chosen.title}` : "Not selected"],
                        ["Mode", mode],
                        ["Donor", anonymous ? "Anonymous" : name || "—"],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between gap-4 border-b border-line pb-2">
                          <dt className="text-[11px] uppercase tracking-[0.16em] text-muted">{k}</dt>
                          <dd className="text-right font-medium text-ink">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="mt-5 flex gap-3 border-l-2 border-gold bg-cream px-3 py-3 text-xs leading-6 text-muted">
                      <Star className="mt-1 h-3.5 w-3.5 shrink-0 text-gold" />
                      Make your niyyat for the sake of Allah alone, and keep your giving sincere.
                    </div>
                  </div>
                </aside>
              </form>
              )}
            </div>
          </section>
        </>
      )}

      {/* after a pledge the slip is shown instead of the page, so the payment details follow it */}
      {rec && paymentSection("")}

      {/* faq */}
      <section className="bg-linen px-5 py-24 lg:px-8">
        <SectionHead kicker="Questions" title="Donation FAQs" />
        <div className="mx-auto mt-12 max-w-3xl">
          {DONATE_FAQS.map((f, i) => (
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
          <h2 className="mt-2 font-display text-4xl text-ink">Give a little, every day</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted">
            A Sadqa Box at home or at your shop makes daily giving a habit. Request one and our office will get in touch.
          </p>
          <button onClick={() => onNavigate("sadqa")} className={`${btnSolid} mt-8`}>
            Request a Sadqa Box
          </button>
        </Reveal>
      </section>
    </div>
  );
}
