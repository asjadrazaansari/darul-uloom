import { PageHeader, Reveal, SectionHead, Star } from "../components";
import { IMG, ORG, PROGRAMMES, SUBJECTS, type Navigate } from "../content";

export default function Courses({ onNavigate }: { onNavigate: Navigate }) {
  const jump = (id: string) =>
    document.getElementById(`prog-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div>
      <PageHeader
        image={IMG.hallRows}
        kicker="Courses"
        title="Programmes of Study"
        urdu="العلم نور"
        sub="Nazra Quran, Hifz e Quran and Alimiyat — a complete path of Quranic and Islamic education."
      />

      <section className="px-5 py-16 lg:px-8">
        <Reveal className="mx-auto max-w-3xl text-center">
          <p className="text-base leading-8 text-muted">
            Choose a programme below to read more. Admissions for Session {ORG.session} are open — you can apply for any
            programme directly from its section.
          </p>
        </Reveal>
        <div className="mx-auto mt-8 flex max-w-5xl flex-wrap justify-center gap-2">
          {PROGRAMMES.map((p) => (
            <button
              key={p.id}
              onClick={() => jump(p.id)}
              className={`filter-chip text-[11px] uppercase tracking-[0.16em] ${p.featured ? "border-gold text-ink" : ""}`}
            >
              {p.title}
            </button>
          ))}
        </div>
      </section>

      {PROGRAMMES.map((p, i) => {
        const flip = i % 2 === 1;
        return (
          <section key={p.id} id={`prog-${p.id}`} className={`scroll-mt-24 px-5 py-16 lg:px-8 ${flip ? "bg-linen" : ""}`}>
            <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
              <Reveal variant={flip ? "right" : "left"} className={`relative ${flip ? "lg:order-2" : ""}`}>
                <div className="img-blend overflow-hidden">
                  <img src={p.image} alt={p.title} className={`${p.id === "alimiyat" ? "aspect-[20/9]" : "aspect-[5/4]"} w-full object-cover`} />
                </div>
                <span className="absolute left-0 top-0 bg-paper/90 px-4 py-2 font-display text-3xl text-gold">
                  0{i + 1}
                </span>
                {p.featured && (
                  <span className="absolute bottom-0 right-0 bg-gold px-4 py-2 text-[10px] uppercase tracking-[0.22em] text-paper">
                    Admissions Open
                  </span>
                )}
              </Reveal>
              <Reveal variant={flip ? "left" : "right"}>
                <p className="eyebrow">{p.level}</p>
                <h2 className="mt-3 font-display text-4xl text-ink md:text-5xl">{p.title}</h2>
                <p className="urdu mt-1 text-2xl text-sage-deep">{p.ar}</p>
                <p className="mt-4 text-base leading-8 text-muted">{p.text}</p>
                <ul className="mt-6 grid grid-cols-2 gap-3">
                  {p.points.map((pt) => (
                    <li key={pt} className="flex items-center gap-2 text-sm text-[#5c564c]">
                      <Star className="h-4 w-4 shrink-0 text-gold" />
                      {pt}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => onNavigate("admission", { program: p.title })}
                  className="mt-8 bg-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep"
                >
                  Apply for {p.title}
                </button>
              </Reveal>
            </div>
          </section>
        );
      })}

      <section className="px-5 py-24 lg:px-8">
        <SectionHead kicker="Curriculum" title="Other Subjects" sub="Along with Deeni education, students also study these subjects." />
        <div className="mx-auto mt-12 grid max-w-6xl grid-cols-2 gap-px bg-line md:grid-cols-3">
          {SUBJECTS.map((s, i) => (
            <Reveal key={s.en} delay={i * 50} className="pillar bg-paper p-6 text-center">
              <p className="urdu text-2xl text-sage-deep" style={{ lineHeight: 2 }}>
                {s.ar}
              </p>
              <p className="mt-1 font-display text-xl text-ink">{s.en}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="bg-parchment px-5 py-24 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
          <Reveal className="img-blend overflow-hidden">
            <img src={IMG.classroom} alt="Students at school" className="aspect-[5/4] w-full object-cover" />
          </Reveal>
          <Reveal variant="right">
            <p className="eyebrow">Deeni + Asri</p>
            <h2 className="mt-3 font-display text-4xl text-ink md:text-5xl">Modern Schooling in View</h2>
            <p className="mt-5 text-base leading-8 text-muted">
              The admission form records each student's modern education — whether they studied in a school, the school
              name, medium, standard / class and TC or marksheet — so that the student's schooling is kept in view along
              with madrasa education.
            </p>
            <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
              {["School name", "Medium (e.g. Urdu)", "Standard / Class", "TC / Marksheet"].map((t) => (
                <div key={t} className="border-l-2 border-gold bg-paper px-4 py-3 text-ink">
                  {t}
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      <section className="px-5 py-20 text-center lg:px-8">
        <Reveal>
          <h2 className="font-display text-4xl text-ink">Ready to begin?</h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted">
            Apply online and receive your acknowledgement slip with your application number instantly.
          </p>
          <button
            onClick={() => onNavigate("admission")}
            className="mt-8 bg-gold px-8 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-[#b39264]"
          >
            Go to Admission
          </button>
        </Reveal>
      </section>
    </div>
  );
}
