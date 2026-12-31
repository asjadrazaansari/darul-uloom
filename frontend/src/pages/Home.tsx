import { useState } from "react";
import { AnimatedLetters, Counter, GeometricFrame, HeroSlider, Reveal, SectionHead, Star } from "../components";
import { Logo } from "../logos";
import EventNotice from "../EventNotice";
import { useGalleryItems } from "../gallery";
import {
  ACTIVITIES,
  ADMISSION_STEPS,
  DOCUMENT_CHECKLIST,
  DOC_TAGS,
  FAQS,
  HERO_SLIDES,
  IMG,
  LEGACY_TABS,
  MARQUEE,
  ORG,
  PROGRAMMES,
  QUOTES,
  SLIP_NOTICE_SUB,
  STATS,
  type Navigate,
} from "../content";

const btnSolid =
  "inline-block bg-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep";
const btnLine =
  "inline-block border border-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-sage-deep transition hover:bg-sage hover:text-paper";

export default function Home({ onNavigate }: { onNavigate: Navigate }) {
  const gallery = useGalleryItems();
  const [tab, setTab] = useState(LEGACY_TABS[0].id);
  const current = LEGACY_TABS.find((t) => t.id === tab) ?? LEGACY_TABS[0];
  const [faq, setFaq] = useState<number | null>(0);
  const [quote, setQuote] = useState(0);
  const q = QUOTES[quote];

  return (
    <div>
      {/* upcoming event: first hero */}
      <EventNotice onNavigate={onNavigate} />

      <HeroSlider slides={HERO_SLIDES} onNavigate={onNavigate} />

      {/* marquee */}
      <div className="overflow-hidden border-y border-line bg-paper py-3">
        <div className="marquee-track">
          {[...MARQUEE, ...MARQUEE].map((item, i) => (
            <span key={i} className="mx-8 flex shrink-0 items-center gap-5 whitespace-nowrap text-sm text-muted">
              <Star className="h-4 w-4 text-gold" />
              <span
                className={item.lang === "ur" ? "urdu text-lg text-sage-deep" : "font-arabic text-xl text-sage-deep"}
                style={{ lineHeight: 1.9 }}
              >
                {item.ar}
              </span>
              <span className="italic">{item.en}</span>
            </span>
          ))}
        </div>
      </div>

      {/* welcome + both logos */}
      <section className="relative overflow-hidden px-5 py-24 lg:px-8">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-[1.05fr_1fr]">
          <Reveal variant="left">
            <p className="eyebrow">Welcome · Khush Aamdeed</p>
            <h2 className="mt-3 font-display text-4xl leading-tight text-ink md:text-5xl">{ORG.name}</h2>
            <p className="urdu mt-2 text-2xl text-sage-deep md:text-3xl">{ORG.nameUrdu}</p>
            <p className="mt-4 text-base leading-8 text-muted">
              An Islamic seminary run by <strong className="font-semibold text-ink">{ORG.trust}</strong>, located at{" "}
              {ORG.addressFull}. Children and youth learn the Holy Quran and the sacred sciences here with adab, love of
              the Prophet ﷺ and a spirit of service.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                ["Director General", ORG.directorGeneral],
                ["Academic Session", ORG.session],
                ["Campus", "Noori Colony, Kharpudi Road, Jalna"],
                ["Motto", "العلم نور — Knowledge is Light"],
              ].map(([k, v]) => (
                <div key={k} className="border-l-2 border-gold bg-paper/80 px-4 py-3">
                  <p className="text-[10.5px] uppercase tracking-[0.2em] text-sage">{k}</p>
                  <p className="mt-1 text-sm font-medium text-ink">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => onNavigate("about")} className={btnLine}>
                Read Our Story
              </button>
              <button onClick={() => onNavigate("admission")} className={btnSolid}>
                Admission {ORG.session}
              </button>
            </div>
          </Reveal>

          <Reveal variant="right" delay={120}>
            <div className="grid grid-cols-2 gap-4 sm:gap-6">
              <figure className="float-slow border border-line bg-paper p-4 shadow-[0_24px_60px_rgba(74,69,60,0.08)] sm:p-6">
                <Logo kind="darul" className="mx-auto h-auto w-full" />
                <figcaption className="mt-4 border-t border-line pt-3 text-center">
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-sage">Institution</span>
                  <span className="mt-1 block font-display text-base leading-tight text-ink sm:text-lg">
                    Darul Uloom Razvia Lateefia Misbahul Uloom
                  </span>
                </figcaption>
              </figure>
              <figure
                className="float-slow mt-14 border border-line bg-paper p-4 shadow-[0_24px_60px_rgba(74,69,60,0.08)] sm:p-6"
                style={{ animationDelay: "1.4s" }}
              >
                <Logo kind="society" className="mx-auto h-auto w-full" />
                <figcaption className="mt-4 border-t border-line pt-3 text-center">
                  <span className="block text-[10px] uppercase tracking-[0.2em] text-sage">Trust</span>
                  <span className="mt-1 block font-display text-base leading-tight text-ink sm:text-lg">
                    Aalahazrat Educational &amp; Welfare Society
                  </span>
                </figcaption>
              </figure>
            </div>
          </Reveal>
        </div>
      </section>

      {/* programmes */}
      <section className="bg-linen px-5 py-24 lg:px-8">
        <SectionHead
          kicker="Courses"
          title="Programmes of Study"
          sub="From the first letters of the Quran to Hifz and Alimiyat — a complete path of sacred knowledge."
        />
        <div className="mx-auto mt-14 grid max-w-7xl gap-6 sm:grid-cols-2 xl:grid-cols-4">
          {PROGRAMMES.map((p, i) => (
            <Reveal
              key={p.id}
              delay={i * 80}
              className={`book-card group relative overflow-hidden border bg-paper ${p.featured ? "border-gold" : "border-line"}`}
            >
              {p.featured && (
                <span className="absolute right-0 top-0 z-10 bg-gold px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-paper">
                  Admissions Open
                </span>
              )}
              <div className="aspect-[16/10] overflow-hidden">
                <img src={p.image} alt={p.title} className="h-full w-full object-cover" />
              </div>
              <div className="p-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-gold">{p.level}</p>
                  <p className="urdu text-base text-sage-deep" style={{ lineHeight: 1.8 }}>
                    {p.ar}
                  </p>
                </div>
                <h3 className="mt-2 font-display text-2xl text-ink">{p.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted">{p.text}</p>
                <button
                  onClick={() => onNavigate("admission", { program: p.title })}
                  className="draw-line mt-4 text-[11px] uppercase tracking-[0.22em] text-sage-deep"
                >
                  Apply for this course →
                </button>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* legacy tabs */}
      <section className="px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <Reveal variant="left">
            <div key={current.id} className="tab-panel img-blend aspect-[4/5] overflow-hidden md:aspect-[5/6]">
              <img src={current.image} alt="" className="h-full w-full object-cover" />
            </div>
          </Reveal>
          <div>
            <Reveal>
              <p className="eyebrow">Our Legacy</p>
              <h2 className="mt-3 font-display text-4xl text-ink md:text-5xl">Rooted in Love &amp; Knowledge</h2>
              <p className="urdu mt-1 text-2xl text-sage-deep">{ORG.trustUrdu}</p>
            </Reveal>
            <div className="mt-8 flex flex-wrap gap-2">
              {LEGACY_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-4 py-2 text-[11px] uppercase tracking-[0.18em] transition ${
                    tab === t.id ? "bg-sage text-paper" : "border border-line text-muted hover:border-gold"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div key={current.id} className="tab-panel mt-8">
              <h3 className="font-display text-3xl text-ink">{current.title}</h3>
              <p className="mt-4 text-base leading-8 text-muted">{current.text}</p>
            </div>
          </div>
        </div>
      </section>

      {/* admission */}
      <section className="relative overflow-hidden bg-parchment px-5 py-24 lg:px-8">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <div className="relative mx-auto max-w-7xl">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.05fr]">
            <Reveal variant="left">
              <p className="eyebrow">Admission · Session {ORG.session}</p>
              <h2 className="mt-3 font-display text-4xl leading-tight text-ink md:text-5xl">
                Apply Online &amp; Get Your Slip Instantly
              </h2>
              <p className="mt-4 text-base leading-8 text-muted">
                Fill the admission application in seven simple sections. You will receive an acknowledgement slip with
                your application number, both emblems and a QR code to check your status.
              </p>
              <div className="mt-8 space-y-5">
                {ADMISSION_STEPS.map((s, i) => (
                  <div key={s.title} className="flex gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center border border-gold font-display text-xl text-gold">
                      0{i + 1}
                    </span>
                    <div>
                      <h3 className="font-display text-xl text-ink">{s.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-muted">{s.text}</p>
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={() => onNavigate("admission")} className={`${btnSolid} mt-9`}>
                Start Application
              </button>
            </Reveal>
            <Reveal variant="right" className="h-fit border border-line bg-paper p-7 md:p-9">
              <div className="flex items-center justify-between gap-4">
                <p className="eyebrow">Documents Checklist</p>
                <span className="text-[11px] uppercase tracking-[0.16em] text-muted">{DOCUMENT_CHECKLIST.length} items</span>
              </div>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {DOCUMENT_CHECKLIST.map((d, i) => (
                  <li
                    key={d}
                    className="reveal in flex items-center gap-3 border-b border-line pb-3 text-sm text-ink"
                    style={{ transitionDelay: `${i * 60}ms` }}
                  >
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
              <div className="mt-6 border-l-2 border-gold bg-cream px-4 py-3 text-xs leading-6 text-muted">
                You upload every document (photo or PDF). Ration Card or Electricity Bill — any one is enough. At least
                one PAN card of Father or Mother is required. {SLIP_NOTICE_SUB}
              </div>
            </Reveal>
          </div>

          <div className="mt-16 grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((s, i) => (
              <Reveal key={s.label} delay={i * 80} className="bg-paper p-8">
                <p className="font-display text-5xl text-sage-deep">
                  <Counter to={s.n} suffix={s.suffix} plain={s.plain} />
                </p>
                <p className="mt-3 text-sm font-semibold tracking-[0.04em] text-ink">{s.label}</p>
                <p className="mt-1 text-xs text-muted">{s.note}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* activities */}
      <section className="px-5 py-24 lg:px-8">
        <SectionHead
          kicker="Activities"
          title="A Year Stitched with Remembrance"
          sub="From weekly Bazm-e-Talaba to the annual Jalsa-e-Dastar Bandi — gatherings that shape heart and character."
        />
        <div className="mx-auto mt-14 grid max-w-7xl gap-6 md:grid-cols-3">
          {ACTIVITIES.slice(0, 3).map((a, i) => (
            <Reveal key={a.title} delay={i * 90}>
              <button onClick={() => onNavigate("activities")} className="group w-full text-left">
                <div className="img-blend aspect-[16/11] overflow-hidden">
                  <img src={a.image} alt={a.title} className="h-full w-full object-cover" />
                </div>
                <p className="mt-4 text-[11px] uppercase tracking-[0.2em] text-gold">{a.place}</p>
                <h3 className="mt-1 font-display text-2xl text-ink group-hover:text-moss">{a.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{a.text}</p>
              </button>
            </Reveal>
          ))}
        </div>
        <div className="mt-10 text-center">
          <button onClick={() => onNavigate("activities")} className={btnLine}>
            All Activities
          </button>
        </div>
      </section>

      {/* quotes */}
      <section className="relative overflow-hidden bg-linen px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow">Words of Light</p>
            <GeometricFrame className="mt-3 h-8 w-40 text-gold" />
            <h2 className="font-display text-4xl text-ink md:text-5xl">Inspiring Words to Uplift Your Day</h2>
            <div key={quote} className="tab-panel mt-8 border-l-2 border-gold pl-6">
              <p
                className={q.lang === "ur" ? "urdu text-3xl text-sage-deep" : "font-arabic text-3xl leading-relaxed text-sage-deep"}
              >
                {q.ar}
              </p>
              <p className="mt-4 font-display text-2xl italic text-ink">{q.en}</p>
              <p className="mt-3 text-xs uppercase tracking-[0.22em] text-muted">{q.src}</p>
            </div>
            <div className="mt-8 flex gap-2">
              {QUOTES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setQuote(i)}
                  className={`h-1.5 transition-all ${i === quote ? "w-10 bg-sage" : "w-5 bg-line"}`}
                  aria-label={`Quote ${i + 1}`}
                />
              ))}
            </div>
          </Reveal>
          <Reveal variant="right" className="img-blend overflow-hidden">
            <img src={IMG.quranStand} alt="Quran on rehal" className="aspect-[4/3] w-full object-cover" />
          </Reveal>
        </div>
      </section>

      {/* gallery preview */}
      <section className="px-5 py-24 lg:px-8">
        <SectionHead kicker="Gallery" title="Moments of Light" sub="Worship, learning and service — a living album of the Darul Uloom." />
        <div className="mx-auto mt-14 grid max-w-7xl grid-cols-2 gap-3 md:grid-cols-4">
          {gallery.slice(0, 8).map((g, i) => {
            const big = i === 0 || i === 5;
            return (
              <Reveal key={g.src} delay={i * 50} className={`gal-item relative overflow-hidden ${big ? "md:col-span-2 md:row-span-2" : ""}`}>
                <button onClick={() => onNavigate("gallery")} className="block h-full w-full">
                  <img
                    src={g.src}
                    alt={g.title}
                    className={`w-full object-cover ${big ? "h-full min-h-[280px]" : "aspect-square"}`}
                  />
                  <span className="gal-veil absolute inset-0 flex items-end p-4">
                    <span className="text-left text-paper">
                      <span className="block text-[10px] uppercase tracking-[0.2em]">{g.cat}</span>
                      <span className="font-display text-xl">{g.title}</span>
                    </span>
                  </span>
                </button>
              </Reveal>
            );
          })}
        </div>
        <div className="mt-10 text-center">
          <button onClick={() => onNavigate("gallery")} className={btnLine}>
            Open Full Gallery
          </button>
        </div>
      </section>

      {/* support */}
      <section className="relative overflow-hidden bg-parchment px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <Reveal className="img-blend overflow-hidden">
            <img src={IMG.farman} alt="Farman-e-Mustafa" className="aspect-[4/3] w-full object-cover" />
          </Reveal>
          <Reveal variant="right">
            <p className="eyebrow">Support the Society</p>
            <h2 className="mt-3 font-display text-4xl text-ink md:text-5xl">Your Extra is Someone’s Need</h2>
            <p className="mt-5 text-base leading-8 text-muted">
              {ORG.trust} serves through education and welfare. Your support helps students of Hifz and Alimiyat, books
              and learning materials, and families in need.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-[#5c564c]">
              {[
                "Sponsor the education of a Hafiz or Aalim",
                "Books, stationery and learning materials",
                "Welfare support for needy families of Jalna",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <Star className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {t}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => onNavigate("donate")} className={btnSolid}>
                Donate Now
              </button>
              <button onClick={() => onNavigate("sadqa")} className={btnLine}>
                Request a Sadqa Box
              </button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* faq */}
      <section className="px-5 py-24 lg:px-8">
        <SectionHead
          kicker="Have Questions?"
          title="Frequently Asked Questions"
          sub="Admission, documents, programmes and how to reach us."
        />
        <div className="mx-auto mt-12 max-w-3xl">
          {FAQS.map((f, i) => (
            <Reveal key={f.q} delay={i * 40} className="border-b border-line">
              <button
                onClick={() => setFaq(faq === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 py-5 text-left"
              >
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

      {/* closing */}
      <section className="relative overflow-hidden border-t border-line px-5 py-20 text-center lg:px-8">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <Reveal className="relative">
          <div className="mx-auto flex w-fit items-center gap-5">
            <Logo kind="darul" className="h-16 w-16" />
            <span className="h-12 w-px bg-gold" />
            <Logo kind="society" className="h-16 w-16" />
          </div>
          <p className="mt-6 font-arabic text-4xl text-sage">العلم نور</p>
          <AnimatedLetters
            text="Knowledge is Light — Walk with Us"
            className="mt-3 block font-display text-3xl text-ink md:text-4xl"
            delay={0.1}
          />
          <button onClick={() => onNavigate("admission")} className={`${btnSolid} mt-8`}>
            Apply for {ORG.session}
          </button>
        </Reveal>
      </section>
    </div>
  );
}
