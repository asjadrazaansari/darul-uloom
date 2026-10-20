import { useEffect, useRef, useState } from "react";
import { AnimatedLetters, Footer, Navbar } from "./components";
import { Logo } from "./logos";
import { ORG, type NavOpts, type PageId } from "./content";
import ErrorBoundary from "./ErrorBoundary";
import { applyNoIndex, applySeo } from "./seo";
import Home from "./pages/Home";
import About from "./pages/About";
import Courses from "./pages/Courses";
import Admission from "./pages/Admission";
import Activities from "./pages/Activities";
import Gallery from "./pages/Gallery";
import Contact from "./pages/Contact";
import Donate from "./pages/Donate";
import SadqaBox from "./pages/SadqaBox";
import Dawat from "./pages/Dawat";
import PortalApp from "./portal/PortalApp";
import { useManifest } from "./pwa";
import { portalFromLocation, type PortalMode } from "./portalRoute";

type IntroState = "show" | "leaving" | "done";

const ROUTE_IDS: PageId[] = ["home", "about", "courses", "admission", "activities", "gallery", "donate", "sadqa", "dawat", "contact"];

/** Admin / teacher portals open from a sub-domain (admin.…), a path (/admin) or a hash (#admin); anything else is the public website. */
const portalFromHash = portalFromLocation;
const isPortalHash = () => portalFromLocation() !== null;

/** Never trust the address bar: a broken "%" sequence used to crash the whole app. */
function safeDecode(v: string): string {
  try {
    return decodeURIComponent(v).slice(0, 40).replace(/[^\w.-]/g, "");
  } catch {
    return "";
  }
}

function readStatusHash(): string {
  const m = window.location.hash.match(/^#status=(.+)$/);
  return m ? safeDecode(m[1]) : "";
}

function readSadqaHash(): string {
  const m = window.location.hash.match(/^#sadqa=(.+)$/);
  return m ? safeDecode(m[1]) : "";
}

/** "#/about" → about. Empty or unknown hash → home. Status links open their page. */
function pageFromHash(): PageId {
  const h = window.location.hash;
  if (h.startsWith("#status=")) return "admission";
  if (h.startsWith("#sadqa=")) return "sadqa";
  const m = h.match(/^#\/([a-z]+)$/);
  const id = m ? m[1] : "";
  return (ROUTE_IDS as string[]).includes(id) ? (id as PageId) : "home";
}

function readIntro(): IntroState {
  const h = window.location.hash;
  if (readStatusHash() || readSadqaHash() || isPortalHash()) return "done";
  if (/^#\/[a-z]+$/.test(h) && h !== "#/home") return "done"; // deep links skip the splash
  try {
    return sessionStorage.getItem("drlm_intro") ? "done" : "show";
  } catch {
    return "show";
  }
}

function Intro({ leaving, onSkip }: { leaving: boolean; onSkip: () => void }) {
  return (
    <div
      onClick={onSkip}
      className={`intro fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-cream px-6 text-center ${
        leaving ? "intro-out" : ""
      }`}
    >
      <div className="pattern-veil pointer-events-none absolute inset-0" />
      <div className="relative flex items-center gap-5 md:gap-8">
        <div className="intro-logo" style={{ animationDelay: "0.05s" }}>
          <Logo kind="darul" className="h-24 w-24 md:h-36 md:w-36" />
        </div>
        <span className="intro-line block h-20 w-px bg-gold md:h-28" />
        <div className="intro-logo" style={{ animationDelay: "0.25s" }}>
          <Logo kind="society" className="h-24 w-24 md:h-36 md:w-36" />
        </div>
      </div>
      <p className="urdu intro-fade relative mt-6 text-2xl text-sage-deep md:text-3xl" style={{ animationDelay: "0.5s" }}>
        {ORG.nameUrdu}
      </p>
      {/* a div, not an h1: every real page has exactly one h1 for search engines */}
      <div role="presentation" className="relative mt-1 max-w-3xl font-display text-2xl leading-snug text-ink md:text-4xl">
        <AnimatedLetters text={ORG.name} delay={0.6} step={0.026} />
      </div>
      <p
        className="intro-fade relative mt-4 text-[10px] uppercase tracking-[0.3em] text-muted md:text-[11px]"
        style={{ animationDelay: "1.5s" }}
      >
        {ORG.trustShort} · Jalna
      </p>
      <div className="intro-bar relative mt-8 h-px w-40 bg-line">
        <span className="block h-full bg-sage" />
      </div>
    </div>
  );
}

export default function App() {
  const [statusQuery, setStatusQuery] = useState(readStatusHash);
  const [sadqaQuery, setSadqaQuery] = useState(readSadqaHash);
  const [page, setPage] = useState<PageId>(pageFromHash);
  const [program, setProgram] = useState("");
  const [purpose, setPurpose] = useState("");
  const [wiping, setWiping] = useState(false);
  const [enterKey, setEnterKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const [intro, setIntro] = useState<IntroState>(readIntro);
  const [portal, setPortal] = useState<PortalMode | null>(portalFromHash);
  const pageRef = useRef(page);

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  // browser back / forward and pasted links
  useEffect(() => {
    const onHash = () => {
      const p = portalFromHash();
      setPortal(p);
      if (p) return;
      setStatusQuery(readStatusHash());
      setSadqaQuery(readSadqaHash());
      const next = pageFromHash();
      if (next !== pageRef.current || /^#(status|sadqa)=/.test(window.location.hash)) {
        setPage(next);
        setEnterKey((k) => k + 1);
      }
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // search-engine tags follow the page; the staff portal and personal status links are never indexed
  useEffect(() => {
    if (portal) {
      applyNoIndex();
      return;
    }
    applySeo(page, (page === "admission" && !!statusQuery) || (page === "sadqa" && !!sadqaQuery));
  }, [portal, page, statusQuery, sadqaQuery]);

  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      setProgress(max > 0 ? h.scrollTop / max : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [page]);

  const leaveIntro = () => {
    setIntro((s) => (s === "show" ? "leaving" : s));
    setEnterKey((k) => k + 1);
  };

  useEffect(() => {
    if (intro === "show") {
      const t = window.setTimeout(leaveIntro, 2700);
      return () => window.clearTimeout(t);
    }
    if (intro === "leaving") {
      const t = window.setTimeout(() => setIntro("done"), 950);
      return () => window.clearTimeout(t);
    }
    try {
      sessionStorage.setItem("drlm_intro", "1");
    } catch {
      /* ignore */
    }
    return undefined;
  }, [intro]);

  // each address installs as its own app (website / admin / teacher)
  useManifest(portal ?? "site");

  const navigate = (id: PageId, opts?: NavOpts) => {
    if (id === page && !opts?.program && !opts?.purpose) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setWiping(true);
    window.setTimeout(() => {
      setProgram(opts?.program ?? "");
      setPurpose(opts?.purpose ?? "");
      setStatusQuery("");
      setSadqaQuery("");
      setPage(id);
      setEnterKey((k) => k + 1);
      try {
        const target = `#/${id}`;
        if (window.location.hash !== target) window.history.pushState(null, "", target);
      } catch {
        /* sandboxed frame: the address cannot change, but the page still switches */
      }
      window.scrollTo(0, 0);
    }, 380);
    window.setTimeout(() => setWiping(false), 980);
  };

  if (portal) {
    return (
      <ErrorBoundary resetKey={`portal-${portal}`}>
        <PortalApp key={portal} mode={portal} />
      </ErrorBoundary>
    );
  }

  return (
    <div className="min-h-screen bg-cream text-ink">
      {intro !== "done" && <Intro leaving={intro === "leaving"} onSkip={leaveIntro} />}

      <div className="scroll-progress" style={{ transform: `scaleX(${progress})` }} />
      <div className={`page-wipe ${wiping ? "active" : ""}`} aria-hidden>
        <div className="panel" />
        <div className="panel panel-2" />
      </div>

      <Navbar page={page} onNavigate={navigate} />

      <main key={enterKey} className="page-enter">
        <ErrorBoundary resetKey={`${page}-${enterKey}`}>
          {page === "home" && <Home onNavigate={navigate} />}
          {page === "about" && <About onNavigate={navigate} />}
          {page === "courses" && <Courses onNavigate={navigate} />}
          {page === "admission" && (
            <Admission onNavigate={navigate} initialProgram={program} initialStatus={statusQuery} />
          )}
          {page === "activities" && <Activities onNavigate={navigate} />}
          {page === "gallery" && <Gallery />}
          {page === "donate" && <Donate onNavigate={navigate} initialPurpose={purpose} />}
          {page === "sadqa" && <SadqaBox onNavigate={navigate} initialStatus={sadqaQuery} />}
          {page === "dawat" && <Dawat onNavigate={navigate} />}
          {page === "contact" && <Contact onNavigate={navigate} />}
        </ErrorBoundary>
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
