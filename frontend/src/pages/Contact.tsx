import { useState, type FormEvent } from "react";
import { PageHeader, Reveal, SectionHead, Star } from "../components";
import { Logo } from "../logos";
import { IMG, ORG, type Navigate } from "../content";

/** exact Google Maps pin of the Darul Uloom (19.8278351, 75.9315401) */
const MAP_SRC = "https://maps.google.com/maps?q=19.8278351,75.9315401&hl=en&z=17&output=embed";
const MAP_LINK = "https://maps.app.goo.gl/oof8sM3rdNyov74N9";

export default function Contact({ onNavigate }: { onNavigate: Navigate }) {
  const [sent, setSent] = useState(false);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  const info: [string, string][] = [
    ["Address", ORG.addressFull],
    ["Phone", ORG.phone],
    ["Email", ORG.email],
    ["Website", ORG.website],
    ["Director General", ORG.directorGeneral],
  ];

  return (
    <div>
      <PageHeader
        image={IMG.madarsaAerial}
        kicker="Contact"
        title="Write to Us"
        urdu="رابطہ"
        sub="For admission, application status, support and visits — we will reply with care."
      />

      <section className="px-5 py-20 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-5">
          <Reveal className="lg:col-span-2">
            <div className="flex items-center gap-4">
              <div className="border border-line bg-paper p-2">
                <Logo kind="darul" className="h-20 w-20" />
              </div>
              <div className="border border-line bg-paper p-2">
                <Logo kind="society" className="h-20 w-20" />
              </div>
            </div>
            <h2 className="mt-6 font-display text-3xl leading-tight text-ink">{ORG.name}</h2>
            <p className="mt-1 text-sm text-muted">{ORG.trust}</p>
            <div className="mt-8 space-y-5">
              {info.map(([k, v]) => (
                <div key={k} className="flex gap-3 border-b border-line pb-4">
                  <Star className="mt-1 h-4 w-4 shrink-0 text-gold" />
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.2em] text-sage">{k}</p>
                    <p className="mt-1 break-words text-sm text-ink">
                      {k === "Phone" ? (
                        <a href={`tel:${v.replace(/[^+\d]/g, "")}`} className="draw-line">{v}</a>
                      ) : k === "Email" ? (
                        <a href={`mailto:${v}`} className="draw-line">{v}</a>
                      ) : (
                        v
                      )}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal variant="right" className="border border-line bg-paper p-7 md:p-10 lg:col-span-3">
            {sent ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center text-center">
                <span className="grid h-14 w-14 place-items-center bg-sage text-2xl text-paper">✓</span>
                <h3 className="mt-5 font-display text-3xl text-ink">Received with gratitude</h3>
                <p className="mt-3 max-w-sm text-sm leading-7 text-muted">
                  Your message has been noted. The office will get back to you, In sha Allah.
                </p>
                <button
                  onClick={() => setSent(false)}
                  className="mt-6 text-[11px] uppercase tracking-[0.2em] text-sage-deep"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
                <p className="eyebrow sm:col-span-2">Send a Message</p>
                <label className="text-xs uppercase tracking-[0.16em] text-muted">
                  Full name
                  <input required className="field mt-2" name="name" />
                </label>
                <label className="text-xs uppercase tracking-[0.16em] text-muted">
                  Mobile number
                  <input required inputMode="numeric" maxLength={10} className="field mt-2" name="mobile" />
                </label>
                <label className="text-xs uppercase tracking-[0.16em] text-muted sm:col-span-2">
                  Email
                  <input type="email" className="field mt-2" name="email" />
                </label>
                <label className="text-xs uppercase tracking-[0.16em] text-muted sm:col-span-2">
                  Subject
                  <select className="field mt-2" name="subject" defaultValue="Admission Enquiry">
                    <option>Admission Enquiry</option>
                    <option>Application Status</option>
                    <option>Support / Donation</option>
                    <option>Visit the Campus</option>
                    <option>General</option>
                  </select>
                </label>
                <label className="text-xs uppercase tracking-[0.16em] text-muted sm:col-span-2">
                  Message
                  <textarea required rows={6} className="field mt-2 resize-y" name="message" />
                </label>
                <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
                  <button
                    type="submit"
                    className="bg-sage px-8 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep"
                  >
                    Send Message
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate("admission")}
                    className="text-[11px] uppercase tracking-[0.2em] text-sage-deep"
                  >
                    Or apply online →
                  </button>
                </div>
              </form>
            )}
          </Reveal>
        </div>
      </section>

      <section className="bg-linen px-5 py-24 lg:px-8">
        <SectionHead kicker="Location" title="Find Us in Jalna" sub={ORG.addressFull} />
        <Reveal className="mx-auto mt-12 max-w-7xl border border-line bg-paper p-2">
          <iframe
            title="Darul Uloom location map"
            src={MAP_SRC}
            loading="lazy"
            className="h-[380px] w-full border-0"
            style={{ filter: "grayscale(0.35) sepia(0.12) brightness(1.03)" }}
            referrerPolicy="no-referrer-when-downgrade"
          />
        </Reveal>
        <div className="mt-5 text-center">
          <a
            href={MAP_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block border border-sage px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-sage-deep transition hover:bg-sage hover:text-paper"
          >
            Open in Google Maps
          </a>
        </div>
      </section>

      <section className="px-5 py-24 lg:px-8">
        <SectionHead
          kicker="Support"
          title="Your Extra is Someone’s Need"
          sub={`Support the education and welfare work of ${ORG.trustShort}.`}
        />
        <div className="mx-auto mt-12 grid max-w-5xl gap-5 md:grid-cols-3">
          {[
            ["Education", "Sponsor a student of Hifz or Alimiyat."],
            ["Books", "Books, stationery and learning materials."],
            ["Welfare", "Help for needy families of the community."],
          ].map(([t, d], i) => (
            <Reveal key={t} delay={i * 80} className="pillar border border-line bg-paper p-8 text-center">
              <div className="pillar-icon mx-auto w-fit text-gold">
                <Star className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-2xl text-ink">{t}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}
