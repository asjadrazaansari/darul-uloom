import { PageHeader, Reveal, SectionHead, Star } from "../components";
import { Logo } from "../logos";
import { EMBLEMS, FACTS, IMG, NAME_MEANINGS, ORG, TRUSTEES, type Navigate } from "../content";

export default function About({ onNavigate }: { onNavigate: Navigate }) {
  return (
    <div>
      <PageHeader
        image={IMG.jamaArches}
        kicker="About Us"
        title="The Story of Light"
        urdu={ORG.nameUrdu}
        sub={`An Islamic seminary run by ${ORG.trust}, Jalna, Maharashtra.`}
      />

      {/* intro */}
      <section className="px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-14 lg:grid-cols-2">
          <Reveal variant="left" className="relative">
            <div className="clip-reveal img-blend aspect-[4/5] overflow-hidden">
              <img src={IMG.flagHoisting} alt="Students gathered around the flag" className="h-full w-full object-cover" />
            </div>
            <div className="absolute -bottom-8 -right-3 hidden gap-3 border border-line bg-paper p-4 shadow-[0_20px_50px_rgba(74,69,60,0.1)] md:flex">
              <Logo kind="darul" className="h-20 w-20" />
              <Logo kind="society" className="h-20 w-20" />
            </div>
          </Reveal>
          <Reveal variant="right">
            <p className="eyebrow">Who We Are</p>
            <h2 className="mt-3 font-display text-4xl leading-tight text-ink md:text-5xl">
              A Darul Uloom in the Razvi Tradition
            </h2>
            <p className="mt-6 text-base leading-8 text-muted">
              <strong className="font-semibold text-ink">{ORG.name}</strong> is run by{" "}
              <strong className="font-semibold text-ink">{ORG.trust}</strong> at {ORG.addressFull}.
            </p>
            <p className="mt-4 text-base leading-8 text-muted">
              Students begin with Nazra and Tajweed, memorise the Holy Quran, and progress to Alimiyat —
              while their modern schooling is kept in view. Adab, Salah with Jamaat and love of the Prophet ﷺ form the
              heart of daily life.
            </p>
            <div className="mt-8 grid grid-cols-2 gap-4">
              {[
                ["4", "Programmes"],
                ["2", "Sanad courses"],
                ["2026–27", "Admissions open"],
                ["431203", "Jalna, Maharashtra"],
              ].map(([n, l]) => (
                <div key={l} className="border border-line bg-paper p-5">
                  <p className="font-display text-3xl text-sage-deep">{n}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.16em] text-muted">{l}</p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* name meanings */}
      <section className="bg-linen px-5 py-24 lg:px-8">
        <SectionHead kicker="Our Name" title="Meaning Behind the Name" sub="Every word of our name is a promise we try to keep." />
        <div className="mx-auto mt-14 grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {NAME_MEANINGS.map((m, i) => (
            <Reveal key={m.word} delay={i * 90} className="pillar border border-line bg-paper p-7">
              <div className="pillar-icon text-gold">
                <Star className="h-7 w-7" />
              </div>
              <p className="urdu mt-4 text-2xl text-sage-deep" style={{ lineHeight: 2 }}>
                {m.ar}
              </p>
              <h3 className="font-display text-2xl text-ink">{m.word}</h3>
              <p className="mt-3 text-sm leading-7 text-muted">{m.meaning}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* emblems */}
      <section className="px-5 py-24 lg:px-8">
        <SectionHead
          kicker="Our Emblems"
          title="Two Emblems, One Mission"
          sub="The emblem of the Darul Uloom and the emblem of the Society that runs it."
        />
        <div className="mx-auto mt-14 grid max-w-6xl gap-8 lg:grid-cols-2">
          {EMBLEMS.map((em, i) => (
            <Reveal
              key={em.title}
              variant={i === 0 ? "left" : "right"}
              className="grid items-center gap-6 border border-line bg-paper p-7 sm:grid-cols-[180px_1fr]"
            >
              <div className="float-slow mx-auto w-40 sm:w-full" style={{ animationDelay: `${i * 1.2}s` }}>
                <Logo kind={em.kind} className="h-auto w-full" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-sage">{em.label}</p>
                <h3 className="mt-1 font-display text-2xl text-ink">{em.title}</h3>
                <ul className="mt-4 space-y-2.5">
                  {em.points.map((p) => (
                    <li key={p} className="flex gap-3 text-sm leading-6 text-muted">
                      <Star className="mt-1 h-3.5 w-3.5 shrink-0 text-gold" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* aala hazrat */}
      <section className="relative overflow-hidden bg-parchment px-5 py-24 lg:px-8">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <Reveal>
            <p className="eyebrow">Our Inspiration</p>
            <h2 className="mt-3 font-display text-4xl leading-tight text-ink md:text-5xl">
              Aala Hazrat Imam Ahmad Raza Khan
            </h2>
            <p className="mt-1 text-sm uppercase tracking-[0.2em] text-gold">1856 – 1921 · Bareilly Shareef</p>
            <p className="mt-6 text-base leading-8 text-muted">
              The Society is named after Aala Hazrat — the great jurist and scholar whose Kanz-ul-Iman, Fatawa-e-Razvia and
              Hadaiq-e-Bakhshish continue to guide millions. The word “Razvia” in our name joins us to this tradition of
              deep scholarship and intense love for the Beloved Prophet ﷺ.
            </p>
            <div className="mt-8 border-l-2 border-gold bg-paper/80 px-6 py-5">
              <p className="urdu text-3xl text-sage-deep">مصطفٰی جانِ رحمت پہ لاکھوں سلام</p>
              <p className="mt-2 font-display text-xl italic text-ink">
                Countless salutations upon Mustafa ﷺ, the soul of mercy.
              </p>
              <p className="mt-2 text-xs uppercase tracking-[0.2em] text-muted">Hadaiq-e-Bakhshish</p>
            </div>
          </Reveal>
          <Reveal variant="right" className="grid grid-cols-2 gap-3">
            <img src={IMG.dargah} alt="" className="col-span-2 aspect-[16/8] w-full object-cover object-[50%_30%]" />
            <img src={IMG.books} alt="" className="aspect-square w-full object-cover" />
            <img src={IMG.libraryBooks} alt="" className="aspect-square w-full object-cover" />
          </Reveal>
        </div>
      </section>

      {/* mission */}
      <section className="px-5 py-24 lg:px-8">
        <SectionHead kicker="Mission" title="Ilm · Tarbiyat · Khidmat" sub="Knowledge, character and service — the three pillars of our work." />
        <div className="mx-auto mt-14 grid max-w-7xl gap-6 md:grid-cols-3">
          {[
            {
              t: "Ilm — Knowledge",
              d: "Teach the Holy Quran and the sacred sciences — from Nazra to Alimiyat — with authenticity and care.",
              img: IMG.quranOpen,
            },
            {
              t: "Tarbiyat — Character",
              d: "Nurture adab, Salah, honesty and love of the Sunnah so that knowledge becomes a way of life.",
              img: IMG.teacherStudent,
            },
            {
              t: "Khidmat — Service",
              d: "Serve the community of Jalna through the welfare work of Aalahazrat Educational & Welfare Society.",
              img: IMG.studentsOutside,
            },
          ].map((c, i) => (
            <Reveal key={c.t} delay={i * 90} className="book-card overflow-hidden border border-line bg-paper">
              <div className="aspect-[16/10] overflow-hidden">
                <img src={c.img} alt={c.t} className="h-full w-full object-cover" />
              </div>
              <div className="p-7">
                <Star className="h-6 w-6 text-gold" />
                <h3 className="mt-4 font-display text-2xl text-ink">{c.t}</h3>
                <p className="mt-3 text-sm leading-7 text-muted">{c.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* facts */}
      <section className="bg-linen px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-[0.9fr_1.1fr]">
          <Reveal>
            <p className="eyebrow">Administration</p>
            <h2 className="mt-3 font-display text-4xl text-ink md:text-5xl">At a Glance</h2>
            <div className="mt-8 border border-line bg-paper p-7">
              <p className="text-[10px] uppercase tracking-[0.22em] text-sage">Administration</p>
              <p className="mt-2 font-display text-3xl text-ink">{ORG.directorGeneralLine}</p>
              <p className="mt-1 text-sm text-muted">{ORG.trust}</p>
              <p className="mt-5 text-sm leading-7 text-muted">
                Parents, well-wishers and scholars are welcome to visit the campus at Noori Colony, Kharpudi Road, Jalna.
              </p>
            </div>
          </Reveal>
          <Reveal variant="right" className="border border-line bg-paper">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {FACTS.map(([k, v]) => (
                  <tr key={k} className="border-b border-line last:border-b-0">
                    <td className="w-40 bg-cream px-5 py-4 align-top text-xs uppercase tracking-[0.14em] text-muted">{k}</td>
                    <td className="px-5 py-4 text-ink">{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>
        </div>
      </section>

      {/* trust members */}
      <section className="px-5 py-24 lg:px-8">
        <SectionHead
          kicker="Trust Members"
          title="Our Trustees"
          sub={`${ORG.trust} — Reg. No. ${ORG.regNo} · ${ORG.registeredNo}`}
        />
        <ol className="mx-auto mt-12 max-w-3xl divide-y divide-line border border-line bg-paper">
          {TRUSTEES.map((t, i) => (
            <li key={t.name}>
              <Reveal delay={(i % 5) * 60} className="flex items-center gap-4 px-5 py-4 sm:gap-6 sm:px-7">
                <span className="w-7 shrink-0 font-display text-2xl text-gold">{i + 1}</span>
                <span className="min-w-0 flex-1 font-display text-lg leading-snug text-ink sm:text-xl">{t.name}</span>
                {t.role && (
                  <span className="shrink-0 text-right">
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-sage">{t.role}</span>
                    <span className="urdu block text-lg text-sage-deep" style={{ lineHeight: 1.7 }}>
                      {t.roleUr}
                    </span>
                  </span>
                )}
              </Reveal>
            </li>
          ))}
        </ol>
      </section>

      <section className="px-5 py-24 text-center lg:px-8">
        <Reveal>
          <p className="font-arabic text-3xl text-sage">رَبَّنَا تَقَبَّلْ مِنَّا</p>
          <p className="mt-3 font-display text-2xl italic text-ink">Our Lord, accept from us.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => onNavigate("courses")}
              className="border border-sage px-8 py-3.5 text-[12px] uppercase tracking-[0.22em] text-sage-deep transition hover:bg-sage hover:text-paper"
            >
              View Courses
            </button>
            <button
              onClick={() => onNavigate("admission")}
              className="bg-sage px-8 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep"
            >
              Apply for Admission
            </button>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
