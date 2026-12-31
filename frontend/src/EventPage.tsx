import { useEffect, useState } from "react";

/* ------------------------------------------------------------------ */
/*  Jalsa tak home page yahi dikhega, baad me purana home apne aap.    */
/*  Pehle hatana ho to SHOW_EVENT = false kar dein.                    */
/* ------------------------------------------------------------------ */
const SHOW_EVENT = true;
const START = new Date("2027-01-10T18:15:00+05:30").getTime(); // baad Maghrib (IST)
const END = new Date("2027-01-11T06:00:00+05:30").getTime();
const POSTER = "/images/event-poster.jpg";

export const isEventLive = () => SHOW_EVENT && Date.now() < END;

type Person = { role: string; name: string; from?: string };

const PEOPLE: Person[] = [
  { role: "Naqeeb", name: "حضرت مولانا حافظ و قاری پیر نواز اشرفی صاحب", from: "Pune" },
  { role: "Naat Khwan", name: "حضرت مولانا سہیل رضا جعفر آبادی صاحب", from: "Balrampur, UP" },
  { role: "Mehman-e-Khususi, Khateeb", name: "مفتی عارف حسین اشرفی جامعی صاحب" },
  { role: "Mehman-e-Khususi, Naat Khwan", name: "حضرت حافظ و قاری عبدالرشید صاحب", from: "Nanded" },
];

const ALSO = [
  "سید جمیل احمد", "غلام نبی امجدی", "رضوان قادری", "ضیاء الرحمٰن", "فیاض عالم",
  "تصور رضا", "مبارک حسین", "محمد سمیر احمد",
];

const GRADUATES = [
  "حافظ محمد تحسین قادری", "حافظ محمد کاشف", "حافظ محمد ارباز", "حافظ محمد حسن رضا",
];

function Ur({ children, className = "" }: { children: string; className?: string }) {
  return (
    <p className={`urdu ${className}`} dir="rtl" style={{ textAlign: "center", lineHeight: 2.1 }}>
      {children}
    </p>
  );
}

function Countdown() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const left = Math.floor((START - now) / 1000);
  if (left <= 0) return <p className="mt-5 text-xl font-semibold text-[#ffd54a]">Jalsa jari hai</p>;

  const parts = [
    ["Din", Math.floor(left / 86400)],
    ["Ghante", Math.floor(left / 3600) % 24],
    ["Minute", Math.floor(left / 60) % 60],
    ["Second", left % 60],
  ] as const;

  return (
    <div className="mx-auto mt-5 grid max-w-md grid-cols-4 gap-2">
      {parts.map(([label, v]) => (
        <div key={label} className="border border-[#d9a930] bg-[#8c1239] py-2">
          <p className="font-display text-3xl tabular-nums text-[#ffd54a] sm:text-4xl">{String(v).padStart(2, "0")}</p>
          <p className="text-xs">{label}</p>
        </div>
      ))}
    </div>
  );
}

const heading = "mb-4 text-center font-display text-2xl text-[#0b4a3b]";

export default function EventPage() {
  return (
    <div className="pt-[76px]">
      <section className="bg-[#0b4a3b] px-4 py-8 text-center text-white">
        <Ur className="text-4xl text-[#ffd54a] sm:text-6xl">تاجدارِ بغداد کانفرنس</Ur>
        <Ur className="text-2xl sm:text-3xl">جشنِ دستارِ حفظ</Ur>
        <h1 className="mt-2 font-display text-2xl sm:text-3xl">Jashn-e-Dastar-e-Hifz</h1>
        <p className="mt-3 text-lg font-semibold">Itwar, 10 January 2027, baad Namaz-e-Maghrib</p>
        <p className="text-sm text-white/85">Darul Uloom campus (maidan), Kharpudi Road, Jalna</p>
        <Countdown />
        <div className="mt-5 flex flex-wrap justify-center gap-3 text-sm font-semibold">
          <a
            href="https://www.google.com/maps/search/?api=1&query=Darul+Uloom+Razvia+Lateefia+Misbahul+Uloom+Kharpudi+Road+Jalna"
            target="_blank"
            rel="noreferrer"
            className="bg-[#ffd54a] px-5 py-2.5 text-[#3d2a00]"
          >
            Rasta dekhein
          </a>
          <a href="tel:+919423652786" className="border border-[#d9a930] px-5 py-2.5">9423652786</a>
          <a href="tel:+918421752786" className="border border-[#d9a930] px-5 py-2.5">8421752786</a>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-10 px-4 py-10">
        <section className="border-2 border-[#d9a930] bg-paper p-5 text-center">
          <h2 className={heading}>Khususi Aamad aur Khitab</h2>
          <Ur className="text-3xl text-[#8c1239] sm:text-4xl">سید محمد محمود اشرف صاحب</Ur>
          <Ur className="text-base text-muted">اشرفی جیلانی، سجادہ نشین، کچھوچھہ شریف (یوپی)</Ur>
        </section>

        <section>
          <h2 className={heading}>Mukarrir aur Naat Khwan</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {PEOPLE.map((p) => (
              <div key={p.name} className="border border-line bg-paper p-4 text-center">
                <p className="text-sm font-semibold text-[#8c1239]">{p.role}</p>
                <Ur className="text-xl text-ink">{p.name}</Ur>
                {p.from && <p className="text-xs text-muted">{p.from}</p>}
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap justify-center gap-2" dir="rtl">
            {ALSO.map((n) => (
              <span key={n} className="urdu border border-line bg-paper px-4 text-lg">{n}</span>
            ))}
          </div>
        </section>

        <section className="grid gap-4 text-center sm:grid-cols-2">
          <div className="border border-line bg-paper p-4">
            <p className="text-sm font-semibold text-[#8c1239]">Zer-e-Saya Karam-e-Ruhani</p>
            <Ur className="text-xl">عبدالحمید نوری علیہ الرحمہ</Ur>
          </div>
          <div className="border border-line bg-paper p-4">
            <p className="text-sm font-semibold text-[#8c1239]">Zer-e-Nigrani</p>
            <Ur className="text-xl">غلام جیلانی قادری مصباحی</Ur>
          </div>
        </section>

        <section>
          <h2 className={heading}>Farigh hone wale Huffaz</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {GRADUATES.map((n) => (
              <div key={n} className="bg-[#0b4a3b] py-2 text-white">
                <Ur className="text-xl">{n}</Ur>
              </div>
            ))}
          </div>
        </section>

        <section className="border-l-4 border-[#d9a930] bg-paper p-5">
          <h2 className="font-display text-2xl text-[#0b4a3b]">Zaroori baatein</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6">
            <li>Baad Namaz-e-Maghrib Darul Uloom ke bachchon ka taleemi muzahira hoga.</li>
            <li>Baad Namaz-e-Maghrib Langar-e-Ghaus-e-Azam ka intezam hai.</li>
            <li>Gulzar Masjid, Mangal Bazar se jalsa gaah aane ke liye gaadiyon ka intezam hai.</li>
          </ul>
        </section>

        <section>
          <h2 className={heading}>Poora poster</h2>
          <a href={POSTER} target="_blank" rel="noreferrer">
            <img src={POSTER} alt="Jalsa poster" className="mx-auto w-full max-w-xl border-2 border-[#d9a930]" />
          </a>
        </section>
      </div>
    </div>
  );
}
