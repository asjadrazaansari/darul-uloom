import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/* ------------------------------------------------------------------ */
/*  Home page event notice                                             */
/*  Jalsa ke baad apne aap hat jata hai (HIDE_AFTER).                  */
/*  Pehle hatana ho to SHOW_EVENT = false kar dein.                    */
/* ------------------------------------------------------------------ */
const SHOW_EVENT = true;
const HIDE_AFTER = new Date("2027-01-11T00:00:00+05:30"); // 10 Jan ki raat 12 baje (IST)

const EVENT = {
  titleUrdu: "تاجدارِ بغداد کانفرنس",
  title: "Jashn-e-Dastar-e-Hifz",
  day: "10",
  month: "January 2027",
  when: "Sunday, after Maghrib namaz",
  where: "Darul Uloom campus, Kharpudi Road, Jalna",
  poster: "/images/event-poster.jpg",
};

const SEEN_KEY = "event-popup-2027-01-10";

export default function EventBanner() {
  // pehli baar site khulne par poster apne aap dikhta hai (ek visit me ek hi baar)
  const [open, setOpen] = useState(() => {
    try {
      return !sessionStorage.getItem(SEEN_KEY);
    } catch {
      return false;
    }
  });
  const active = SHOW_EVENT && Date.now() < HIDE_AFTER.getTime();

  const close = () => {
    setOpen(false);
    try {
      sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    if (!open || !active) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, active]);

  if (!active) return null;

  return (
    <>
      {/* top padding = fixed navbar ki height */}
      <section className="bg-cream px-3 pb-3 pt-[84px] lg:px-8">
        <button
          onClick={() => setOpen(true)}
          className="mx-auto flex w-full max-w-7xl items-stretch overflow-hidden border-2 border-[#d9a930] bg-[#0b4a3b] text-left text-white"
        >
          <span className="flex shrink-0 flex-col items-center justify-center bg-[#8c1239] px-3 py-3 sm:px-6">
            <span className="font-display text-4xl font-semibold leading-none text-[#ffd54a] sm:text-5xl">{EVENT.day}</span>
            <span className="mt-1 text-[11px] sm:text-sm">{EVENT.month}</span>
          </span>
          <span className="min-w-0 flex-1 px-3 py-2 text-center">
            <span className="urdu block text-2xl text-[#ffd54a] sm:text-3xl" dir="rtl" style={{ textAlign: "center", lineHeight: 2 }}>
              {EVENT.titleUrdu}
            </span>
            <span className="block font-display text-lg leading-tight sm:text-2xl">{EVENT.title}</span>
            <span className="mt-1 block text-xs text-white/85 sm:text-sm">
              {EVENT.when}
              <span className="hidden sm:inline">, {EVENT.where}</span>
            </span>
          </span>
          <span className="hidden shrink-0 items-center pr-5 md:flex">
            <span className="bg-[#ffd54a] px-5 py-2.5 text-sm font-semibold text-[#3d2a00]">View poster</span>
          </span>
        </button>
      </section>

      {open &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={EVENT.title}
            onClick={close}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4"
          >
            <div onClick={(e) => e.stopPropagation()} className="relative border-2 border-[#d9a930] bg-[#0b4a3b]">
              <button
                onClick={close}
                aria-label="Close"
                className="absolute -right-3 -top-3 h-10 w-10 rounded-full bg-white text-2xl leading-none text-black shadow-lg"
              >
                ×
              </button>
              <img
                src={EVENT.poster}
                alt={`${EVENT.title}, ${EVENT.day} ${EVENT.month}`}
                className="block max-h-[85vh] w-auto max-w-full"
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
