import { useEffect, useState } from "react";
import { PageHeader, Reveal, SectionHead } from "../components";
import { ACTIVITIES, IMG, type Navigate } from "../content";

export default function Activities({ onNavigate }: { onNavigate: Navigate }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const f = ACTIVITIES[active];

  useEffect(() => {
    if (paused) return;
    const t = window.setInterval(() => setActive((a) => (a + 1) % ACTIVITIES.length), 6000);
    return () => window.clearInterval(t);
  }, [paused]);

  const pick = (i: number) => {
    setActive(i);
    setPaused(true);
    document.getElementById("featured")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div>
      <PageHeader
        image={IMG.jalsa}
        kicker="Activities"
        title="Gatherings of Knowledge"
        urdu="محافل و سرگرمیاں"
        sub="Weekly, monthly and annual programmes of the Darul Uloom and the Society."
      />

      <section id="featured" className="px-5 py-20 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-2">
          <div className="relative overflow-hidden">
            <div key={f.title} className="clip-reveal img-blend aspect-[16/11]">
              <img src={f.image} alt={f.title} className="kenburns h-full w-full object-cover" />
            </div>
            <span className="absolute left-0 top-0 bg-paper/90 px-4 py-2 font-display text-2xl text-gold">
              {String(active + 1).padStart(2, "0")} / {String(ACTIVITIES.length).padStart(2, "0")}
            </span>
          </div>
          <div key={`t-${f.title}`} className="tab-panel">
            <p className="text-[11px] uppercase tracking-[0.22em] text-gold">{f.place}</p>
            <h2 className="mt-2 font-display text-4xl text-ink md:text-5xl">{f.title}</h2>
            <p className="mt-5 text-base leading-8 text-muted">{f.text}</p>
            <p className="mt-4 text-sm leading-7 text-muted">
              Every gathering is arranged with adab — Tilawat, Naat, a word of guidance and a closing dua that travels home
              with every guest.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-2">
              {ACTIVITIES.map((_, i) => (
                <button
                  key={i}
                  onClick={() => pick(i)}
                  className={`h-1.5 transition-all ${i === active ? "w-10 bg-sage" : "w-4 bg-line"}`}
                  aria-label={`Activity ${i + 1}`}
                />
              ))}
              <button
                onClick={() => setPaused((p) => !p)}
                className="ml-3 text-[10px] uppercase tracking-[0.2em] text-muted hover:text-ink"
              >
                {paused ? "Play" : "Pause"}
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-linen px-5 py-24 lg:px-8">
        <SectionHead
          kicker="Calendar"
          title="Through the Year"
          sub="From weekly Bazm-e-Talaba to the annual Jalsa-e-Dastar Bandi."
        />
        <div className="mx-auto mt-14 grid max-w-7xl gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {ACTIVITIES.map((a, i) => (
            <Reveal key={a.title} delay={(i % 4) * 70}>
              <button
                onClick={() => pick(i)}
                className={`book-card group h-full w-full overflow-hidden border bg-paper text-left ${
                  i === active ? "border-gold" : "border-line"
                }`}
              >
                <div className="aspect-[16/11] overflow-hidden">
                  <img src={a.image} alt={a.title} className="h-full w-full object-cover" />
                </div>
                <div className="p-5">
                  <p className="text-[10.5px] uppercase tracking-[0.18em] text-gold">{a.place}</p>
                  <h3 className="mt-1 font-display text-xl text-ink group-hover:text-moss">{a.title}</h3>
                  <p className="mt-2 text-[13px] leading-6 text-muted">{a.text}</p>
                </div>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="px-5 py-20 text-center lg:px-8">
        <Reveal>
          <h2 className="font-display text-4xl text-ink">Join a gathering</h2>
          <p className="mx-auto mt-4 max-w-lg text-sm leading-7 text-muted">
            Parents, well-wishers and the community are welcome. Contact the office for programme dates.
          </p>
          <button
            onClick={() => onNavigate("contact")}
            className="mt-8 border border-sage px-8 py-3.5 text-[12px] uppercase tracking-[0.22em] text-sage-deep transition hover:bg-sage hover:text-paper"
          >
            Contact the Office
          </button>
        </Reveal>
      </section>
    </div>
  );
}
