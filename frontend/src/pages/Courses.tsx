import { PageHeader, Reveal, Star } from "../components";
import { IMG, ORG, PROGRAMMES, SUBJECTS, type Navigate } from "../content";

export default function Courses({ onNavigate }: { onNavigate: Navigate }) {
  // "Other Subjects" is shown exactly like the other programmes (image, text, points, apply button)
  const ALL = [
    ...PROGRAMMES,
    {
      id: "other",
      title: "Other Subjects",
      level: "Along with Deeni education",
      ar: "دیگر مضامین",
      text: "Along with Deeni education, students also study modern subjects so that their schooling goes hand in hand with madrasa education.",
      image: IMG.hallBenches,
      featured: false,
      points: SUBJECTS.map((x) => x.en),
    },
  ];
  const jump = (id: string) =>
    document.getElementById(`prog-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div>
      <PageHeader
        image={IMG.hallRows}
        kicker="Courses"
        title="Programmes of Study"
        urdu="العلم نور"
        sub="Nazra Quran, Hifz e Quran, Qirat e Quran and Alimiyat — a complete path of Quranic and Islamic education."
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
          <button
            onClick={() => jump("other")}
            className="filter-chip text-[11px] uppercase tracking-[0.16em]"
          >
            Other Subjects
          </button>
        </div>
      </section>

      {ALL.map((p, i) => {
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
                {p.id !== "other" && (
                <button
                  onClick={() => onNavigate("admission", { program: p.title })}
                  className="mt-8 bg-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep"
                >
                  Apply for {p.title}
                </button>
                )}
              </Reveal>
            </div>
          </section>
        );
      })}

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
