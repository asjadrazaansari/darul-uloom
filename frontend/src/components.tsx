import { useEffect, useRef, useState, type ReactNode } from "react";
import { NAV, ORG, type Navigate, type PageId, type Slide } from "./content";
import { Logo } from "./logos";

export function Star({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path
        d="M32 2 L38 26 L62 32 L38 38 L32 62 L26 38 L2 32 L26 26 Z"
        stroke="currentColor"
        strokeWidth="1.5"
        fill="currentColor"
        fillOpacity="0.12"
      />
    </svg>
  );
}

export function GeometricFrame({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 40" fill="none" aria-hidden>
      <path d="M10 20 H78" stroke="currentColor" strokeWidth="1" />
      <path
        d="M100 6 L108 20 L100 34 L92 20 Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="currentColor"
        fillOpacity="0.15"
      />
      <path d="M122 20 H190" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

/** Letter-by-letter reveal that never breaks a word across lines. */
export function AnimatedLetters({
  text,
  className = "",
  delay = 0,
  step = 0.036,
}: {
  text: string;
  className?: string;
  delay?: number;
  step?: number;
}) {
  const words = text.split(" ");
  let n = 0;
  return (
    <span className={className} aria-label={text}>
      {words.map((word, wi) => (
        <span key={`${word}-${wi}`}>
          <span className="inline-block whitespace-nowrap" aria-hidden="true">
            {Array.from(word).map((ch, ci) => {
              const i = n++;
              return (
                <span key={ci} className="letter" style={{ animationDelay: `${delay + i * step}s` }}>
                  {ch}
                </span>
              );
            })}
          </span>
          {wi < words.length - 1 ? " " : null}
        </span>
      ))}
    </span>
  );
}

export function Reveal({
  children,
  className = "",
  delay = 0,
  variant = "up",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  variant?: "up" | "left" | "right";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setOn(true);
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const base = variant === "left" ? "reveal-left" : variant === "right" ? "reveal-right" : "reveal";

  return (
    <div ref={ref} className={`${base} ${on ? "in" : ""} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

export function Counter({ to, suffix = "", plain = false }: { to: number; suffix?: string; plain?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [val, setVal] = useState(0);
  const started = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || started.current) return;
        started.current = true;
        const dur = 1600;
        const t0 = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - p, 3);
          setVal(Math.round(to * eased));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      },
      { threshold: 0.4 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [to]);

  return (
    <span ref={ref} className="stat-num">
      {plain ? String(val) : val.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

export function Navbar({ page, onNavigate }: { page: PageId; onNavigate: Navigate }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [page]);

  return (
    <header
      className={`fixed left-0 right-0 top-0 z-50 transition-all duration-500 ${
        scrolled || open
          ? "bg-paper/95 shadow-[0_8px_30px_rgba(74,69,60,0.06)] backdrop-blur-md"
          : "bg-transparent"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-5 lg:px-8">
        <button onClick={() => onNavigate("home")} className="flex min-w-0 items-center gap-3 text-left">
          <Logo kind="darul" className="h-12 w-12 shrink-0 sm:h-14 sm:w-14" />
          <span className="min-w-0 leading-none">
            <span className="block truncate font-display text-[16px] font-semibold tracking-wide text-ink sm:text-xl">
              Darul Uloom Razvia Lateefia
            </span>
            <span className="mt-1.5 block text-[9.5px] uppercase tracking-[0.26em] text-sage sm:text-[10px]">
              Misbahul Uloom · Jalna
            </span>
          </span>
        </button>

        <nav className="hidden items-center gap-4 xl:flex 2xl:gap-6">
          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`nav-link whitespace-nowrap text-[11px] uppercase tracking-[0.1em] 2xl:text-[12px] 2xl:tracking-[0.15em] ${
                page === item.id ? "active text-moss" : "text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-3">
          <button
            onClick={() => onNavigate("admission")}
            className="hidden border border-gold bg-gold px-5 py-2.5 text-[11px] uppercase tracking-[0.2em] text-paper transition hover:bg-[#b39264] sm:inline-block"
          >
            Apply Now
          </button>
          <button
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
            className="grid h-10 w-10 place-items-center border border-line bg-paper/70 text-ink xl:hidden"
          >
            <span className="flex w-4 flex-col gap-1">
              <span className={`h-px w-full bg-current transition ${open ? "translate-y-[5px] rotate-45" : ""}`} />
              <span className={`h-px w-full bg-current transition ${open ? "opacity-0" : ""}`} />
              <span className={`h-px w-full bg-current transition ${open ? "-translate-y-[5px] -rotate-45" : ""}`} />
            </span>
          </button>
        </div>
      </div>

      {open && (
        <div className="mobile-panel border-t border-line bg-paper px-5 py-4 xl:hidden">
          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`block w-full border-b border-linen py-3 text-left text-sm uppercase tracking-[0.18em] ${
                page === item.id ? "text-moss" : "text-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            onClick={() => onNavigate("admission")}
            className="mt-4 w-full bg-gold py-3 text-[12px] uppercase tracking-[0.2em] text-paper sm:hidden"
          >
            Apply Now
          </button>
        </div>
      )}
    </header>
  );
}

export function Footer({ onNavigate }: { onNavigate: Navigate }) {
  return (
    <footer className="relative overflow-hidden border-t border-line bg-linen">
      <div className="pattern-veil pointer-events-none absolute inset-0" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-5 py-16 lg:grid-cols-[1.4fr_0.7fr_1fr] lg:px-8">
        <div>
          <div className="flex items-center gap-4">
            <div className="border border-line bg-paper p-2">
              <Logo kind="darul" className="h-20 w-20" />
            </div>
            <div className="border border-line bg-paper p-2">
              <Logo kind="society" className="h-20 w-20" />
            </div>
          </div>
          <h3 className="mt-6 font-display text-2xl leading-tight text-ink">{ORG.name}</h3>
          <p className="urdu mt-1 text-xl text-sage-deep">{ORG.nameUrdu}</p>
          <p className="mt-1 text-sm text-muted">Run by {ORG.trust}</p>
          <p className="mt-5 font-arabic text-2xl text-sage">بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ</p>
        </div>
        <div>
          <p className="eyebrow">Explore</p>
          <div className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-1">
            {NAV.map((n) => (
              <button
                key={n.id}
                onClick={() => onNavigate(n.id)}
                className="w-fit text-left text-sm text-muted transition hover:text-moss"
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow">Visit &amp; Contact</p>
          <address className="mt-4 text-sm not-italic leading-7 text-muted">
            {ORG.address.map((l) => (
              <span key={l} className="block">
                {l}
              </span>
            ))}
          </address>
          <p className="mt-3 text-sm leading-7 text-muted">
            <span className="block">Phone: {ORG.phone}</span>
            <span className="block">Email: {ORG.email}</span>
            <span className="block">Web: {ORG.website}</span>
          </p>
          <p className="mt-3 border-l-2 border-gold pl-3 text-sm text-ink">
            Secretary: <span className="font-semibold">{ORG.secretary}</span>
          </p>
        </div>
      </div>
      <div className="relative flex flex-col items-center justify-center gap-2 border-t border-line px-5 py-5 text-center text-[11px] uppercase tracking-[0.16em] text-muted sm:flex-row sm:gap-6">
        <span>
          © {new Date().getFullYear()} {ORG.name} · {ORG.trustShort}
        </span>
        <a
          href="#admin"
          target="_blank"
          rel="noopener noreferrer"
          className="border border-line bg-paper/70 px-3 py-1.5 text-sage-deep transition hover:border-gold"
        >
          Admin Login ↗
        </a>
        <a
          href="#teacher"
          target="_blank"
          rel="noopener noreferrer"
          className="border border-line bg-paper/70 px-3 py-1.5 text-sage-deep transition hover:border-gold"
        >
          Teacher Login ↗
        </a>
      </div>
    </footer>
  );
}

export function SectionHead({ kicker, title, sub }: { kicker: string; title: string; sub?: string }) {
  return (
    <Reveal className="mx-auto max-w-3xl text-center">
      <p className="eyebrow">{kicker}</p>
      <GeometricFrame className="mx-auto mt-3 h-8 w-44 text-gold" />
      <h2 className="mt-2 font-display text-4xl font-medium leading-tight text-ink md:text-5xl">{title}</h2>
      {sub && <p className="mt-4 text-base leading-7 text-muted">{sub}</p>}
    </Reveal>
  );
}

export function PageHeader({
  image,
  kicker,
  title,
  urdu,
  sub,
}: {
  image: string;
  kicker: string;
  title: string;
  urdu?: string;
  sub?: string;
}) {
  return (
    <header className="relative h-[62vh] min-h-[440px] overflow-hidden">
      <img src={image} alt="" className="kenburns h-full w-full object-cover" />
      <div className="hero-wash absolute inset-0" />
      <div className="absolute inset-0 bg-gradient-to-t from-cream via-cream/55 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-5 pb-12 lg:px-8">
        <p className="eyebrow caption-swap" style={{ animationDelay: "0.3s" }}>
          {kicker}
        </p>
        <h1 className="mt-3 font-display text-5xl leading-[1.05] text-ink md:text-7xl">
          <AnimatedLetters text={title} delay={0.4} />
        </h1>
        {urdu && (
          <p className="urdu caption-swap mt-1 text-2xl text-sage-deep md:text-3xl" style={{ animationDelay: "0.7s" }}>
            {urdu}
          </p>
        )}
        {sub && (
          <p
            className="caption-swap mt-2 max-w-2xl text-base leading-8 text-[#5c564c]"
            style={{ animationDelay: "0.85s" }}
          >
            {sub}
          </p>
        )}
      </div>
    </header>
  );
}

export function HeroSlider({ slides, onNavigate }: { slides: Slide[]; onNavigate: Navigate }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setI((x) => (x + 1) % slides.length), 6000);
    return () => clearInterval(t);
  }, [slides.length]);

  const slide = slides[i];

  return (
    <section className="relative h-[92vh] min-h-[660px] overflow-hidden">
      {slides.map((s, idx) => (
        <div key={s.image} className={`blend-layer absolute inset-0 ${idx === i ? "opacity-100" : "opacity-0"}`}>
          <img src={s.image} alt="" className={`h-full w-full object-cover ${idx === i ? "kenburns" : ""}`} />
        </div>
      ))}
      <div className="hero-wash absolute inset-0" />
      <div className="absolute inset-0 bg-gradient-to-r from-cream/85 via-cream/40 to-transparent" />

      <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-end px-5 pb-20 pt-32 lg:justify-center lg:px-8 lg:pb-0">
        <p key={`k-${i}`} className="caption-swap eyebrow">
          {slide.kicker}
        </p>
        <h1 className="mt-4 max-w-3xl font-display text-5xl leading-[1.05] text-ink sm:text-6xl md:text-7xl">
          <AnimatedLetters key={`t-${i}`} text={slide.title} />
        </h1>
        <p
          key={`p-${i}`}
          className="caption-swap mt-6 max-w-xl text-base leading-8 text-[#5c564c] md:text-lg"
          style={{ animationDelay: "0.25s" }}
        >
          {slide.text}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <button
            onClick={() => onNavigate("admission")}
            className="bg-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep"
          >
            Apply for Admission
          </button>
          <button
            onClick={() => onNavigate("courses")}
            className="border border-gold bg-paper/50 px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-muted transition hover:bg-gold hover:text-paper"
          >
            Explore Courses
          </button>
        </div>

        <div className="mt-12 flex gap-2">
          {slides.map((_, idx) => (
            <button
              key={idx}
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setI(idx)}
              className={`h-1 transition-all duration-500 ${idx === i ? "w-12 bg-sage" : "w-6 bg-line"}`}
            />
          ))}
        </div>
      </div>

      <div className="absolute bottom-8 right-8 hidden max-w-sm items-center gap-4 border border-line bg-paper/85 p-4 backdrop-blur-sm lg:flex">
        <Logo kind="society" className="h-16 w-16 shrink-0" />
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-sage">Run by</p>
          <p className="font-display text-lg leading-snug text-ink">{ORG.trust}</p>
          <p className="urdu text-sm text-sage-deep" style={{ lineHeight: 1.9 }}>
            {ORG.trustUrdu}
          </p>
        </div>
      </div>
    </section>
  );
}
