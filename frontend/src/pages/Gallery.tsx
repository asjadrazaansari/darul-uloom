import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { PageHeader, Reveal, SectionHead } from "../components";
import { useGalleryItems } from "../gallery";

export default function Gallery() {
  const all = useGalleryItems();
  const CATS = useMemo(() => ["All", ...Array.from(new Set(all.map((g) => g.cat)))], [all]);
  const [cat, setCat] = useState("All");
  const [open, setOpen] = useState<number | null>(null);

  const items = useMemo(
    () => (cat === "All" ? all : all.filter((g) => g.cat === cat)),
    [cat, all]
  );

  const current = open !== null ? items[open] : null;

  // lock the page behind the lightbox, close on Escape
  const lightboxOpen = open !== null;
  useEffect(() => {
    if (!lightboxOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [lightboxOpen]);

  return (
    <div>
      <PageHeader
        image="https://images.pexels.com/photos/15129291/pexels-photo-15129291.jpeg?auto=compress&cs=tinysrgb&w=1800"
        kicker="Gallery"
        title="Images of Light"
        urdu="تصاویر"
        sub="Moments of worship, learning and service at the Darul Uloom."
      />

      <section className="px-5 py-16 lg:px-8">
        <SectionHead kicker="Collection" title="A Living Album" sub="Filter by theme. Hover to blend. Open to linger." />

        <div className="mx-auto mt-10 flex max-w-7xl flex-wrap justify-center gap-2">
          {CATS.map((c) => (
            <button
              key={c}
              onClick={() => {
                setCat(c);
                setOpen(null);
              }}
              className={`filter-chip text-[11px] tracking-[0.18em] uppercase ${cat === c ? "on" : ""}`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="mx-auto mt-12 columns-1 gap-3 sm:columns-2 lg:columns-3 max-w-7xl">
          {items.map((g, i) => (
            <Reveal key={`${g.src}-${cat}`} delay={(i % 6) * 50} className="mb-3 break-inside-avoid">
              <button
                onClick={() => setOpen(i)}
                className="gal-item relative block w-full overflow-hidden"
              >
                <img
                  src={g.src}
                  alt={g.title}
                  loading="lazy"
                  className="block h-auto w-full"
                />
                <span className="gal-veil absolute inset-0 flex items-end p-4">
                  <span className="text-left text-[#fffdf8]">
                    <span className="block text-[10px] tracking-[0.2em] uppercase">{g.cat}</span>
                    <span className="font-[family-name:var(--font-display)] text-xl">{g.title}</span>
                  </span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      {current && open !== null && createPortal(
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#f7f2e8]/88 p-4 backdrop-blur-sm"
          onClick={() => setOpen(null)}
        >
          <div
            className="lightbox-in relative max-h-[88vh] w-full max-w-5xl overflow-hidden border border-[#e4d9c5] bg-[#fffdf8]"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={current.src} alt={current.title} className="max-h-[72vh] w-full bg-[#f3ece0] object-contain" />
            <div className="flex items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="text-[11px] tracking-[0.2em] text-[#c4a574] uppercase">{current.cat}</p>
                <p className="font-[family-name:var(--font-display)] text-2xl text-[#4a453c]">{current.title}</p>
              </div>
              <div className="flex gap-2">
                <button
                  className="border border-[#e4d9c5] px-3 py-2 text-xs tracking-[0.16em] uppercase"
                  onClick={() => setOpen((open - 1 + items.length) % items.length)}
                >
                  Prev
                </button>
                <button
                  className="border border-[#e4d9c5] px-3 py-2 text-xs tracking-[0.16em] uppercase"
                  onClick={() => setOpen((open + 1) % items.length)}
                >
                  Next
                </button>
                <button
                  className="bg-[#7f9170] px-3 py-2 text-xs tracking-[0.16em] text-[#fffdf8] uppercase"
                  onClick={() => setOpen(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
