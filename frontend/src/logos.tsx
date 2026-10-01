import { useEffect, useId, useState } from "react";

export type LogoKind = "darul" | "society";

/**
 * Put the original logo files here and they will be used automatically:
 *   public/logos/darul-uloom.png
 *   public/logos/aalahazrat-society.png
 * Until then, faithful vector recreations are shown.
 */
export const LOGO_FILES: Record<LogoKind, string> = {
  darul: "/logos/darul-uloom.png",
  society: "/logos/aalahazrat-society.png",
};

const LOGO_TITLES: Record<LogoKind, string> = {
  darul: "Darul Uloom Razvia Lateefia Misbahul Uloom",
  society: "Aalahazrat Educational & Welfare Society",
};

const probes: Partial<Record<LogoKind, Promise<boolean>>> = {};
const known: Partial<Record<LogoKind, boolean>> = {};

function probe(kind: LogoKind): Promise<boolean> {
  const cached = probes[kind];
  if (cached) return cached;
  const p = new Promise<boolean>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const ok = img.naturalWidth > 0;
      known[kind] = ok;
      resolve(ok);
    };
    img.onerror = () => {
      known[kind] = false;
      resolve(false);
    };
    img.src = LOGO_FILES[kind];
  });
  probes[kind] = p;
  return p;
}

export function Logo({ kind, className = "" }: { kind: LogoKind; className?: string }) {
  const [real, setReal] = useState<boolean>(known[kind] === true);

  useEffect(() => {
    let alive = true;
    probe(kind).then((ok) => {
      if (alive) setReal(ok);
    });
    return () => {
      alive = false;
    };
  }, [kind]);

  if (real) {
    return (
      <img
        src={LOGO_FILES[kind]}
        alt={LOGO_TITLES[kind]}
        className={`object-contain ${className}`}
        draggable={false}
      />
    );
  }
  return kind === "darul" ? (
    <DarulUloomEmblem className={className} />
  ) : (
    <SocietyEmblem className={className} />
  );
}

/* ------------------------------------------------------------------ */
/*  geometry helpers                                                   */
/* ------------------------------------------------------------------ */
type P = [number, number];
type Placed = { w: string; x: number; y: number; rot: number };

const rad = (d: number) => (d * Math.PI) / 180;
const r2 = (n: number) => Math.round(n * 100) / 100;

function polar(cx: number, cy: number, r: number, a: number): P {
  return [r2(cx + r * Math.cos(rad(a))), r2(cy + r * Math.sin(rad(a)))];
}

function estimate(words: string[], fs: number, charW: number) {
  const widths = words.map((w) => Array.from(w).length * fs * charW);
  const gap = fs * 0.5;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);
  return { widths, gap, total };
}

/** Right-to-left words along a lower arc (starting at the right end). */
function wordsOnArc(
  words: string[],
  cx: number,
  cy: number,
  r: number,
  fromDeg: number,
  toDeg: number,
  fs: number,
  charW: number
): Placed[] {
  const { widths, gap, total } = estimate(words, fs, charW);
  const arc = r * rad(toDeg - fromDeg);
  const k = Math.min(1, arc / total);
  let s = (arc - total * k) / 2;
  return words.map((w, i) => {
    const len = widths[i] * k;
    const mid = s + len / 2;
    s += len + gap * k;
    const a = fromDeg + (mid / r) * (180 / Math.PI);
    const [x, y] = polar(cx, cy, r, a);
    return { w, x, y, rot: r2(a - 90) };
  });
}

/** Right-to-left words along a quadratic curve drawn left → right. */
function wordsOnQuad(
  words: string[],
  p0: P,
  p1: P,
  p2: P,
  fs: number,
  charW: number,
  pad: number
): Placed[] {
  const samples: { x: number; y: number; ang: number; s: number }[] = [];
  let acc = 0;
  let lx = p0[0];
  let ly = p0[1];
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    const x = (1 - t) * (1 - t) * p0[0] + 2 * t * (1 - t) * p1[0] + t * t * p2[0];
    const y = (1 - t) * (1 - t) * p0[1] + 2 * t * (1 - t) * p1[1] + t * t * p2[1];
    const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    acc += Math.hypot(x - lx, y - ly);
    lx = x;
    ly = y;
    samples.push({ x, y, ang: (Math.atan2(dy, dx) * 180) / Math.PI, s: acc });
  }
  const L = acc;
  const { widths, gap, total } = estimate(words, fs, charW);
  const usable = L - pad * 2;
  const k = Math.min(1, usable / total);
  let d = pad + (usable - total * k) / 2;
  return words.map((w, i) => {
    const len = widths[i] * k;
    const mid = d + len / 2;
    d += len + gap * k;
    const target = L - mid;
    const hit = samples.find((q) => q.s >= target) ?? samples[samples.length - 1];
    return { w, x: r2(hit.x), y: r2(hit.y), rot: r2(hit.ang) };
  });
}

function useUid(prefix: string) {
  return `${prefix}${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

/* ------------------------------------------------------------------ */
/*  Darul Uloom Razvia Lateefia Misbahul Uloom emblem                  */
/* ------------------------------------------------------------------ */
const LEAF = "M0 0 Q6 -3.6 13 0 Q6 3.6 0 0 Z";

function buildLaurel() {
  const p0: P = [104, 219];
  const p1: P = [54, 150];
  const p2: P = [138, 81];
  const leaves: { x: number; y: number; a: number; s: number }[] = [];
  const n = 12;
  for (let i = 0; i < n; i++) {
    const t = 0.04 + (i / (n - 1)) * 0.9;
    const x = (1 - t) * (1 - t) * p0[0] + 2 * t * (1 - t) * p1[0] + t * t * p2[0];
    const y = (1 - t) * (1 - t) * p0[1] + 2 * t * (1 - t) * p1[1] + t * t * p2[1];
    const dx = 2 * (1 - t) * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * (1 - t) * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    const s = 1.2 - t * 0.45;
    leaves.push({ x: r2(x), y: r2(y), a: r2(a - 40), s: r2(s) });
    leaves.push({ x: r2(x), y: r2(y), a: r2(a + 40), s: r2(s) });
  }
  const endA = (Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) * 180) / Math.PI;
  leaves.push({ x: p2[0], y: p2[1], a: r2(endA), s: 0.85 });
  return { stem: `M${p0[0]} ${p0[1]} Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`, leaves };
}

const LAUREL = buildLaurel();
const DOME = "M136 120 C136 74 166 46 200 37 C234 46 264 74 264 120 Z";
const RIBS = Array.from({ length: 11 }, (_, i) => {
  const xb = 140 + i * 12;
  return `M200 38 Q${r2(200 + (xb - 200) * 1.1)} 70 ${xb} 120`;
});
const WIN_TOP = Array.from({ length: 12 }, (_, i) => 137 + i * 11);
const WIN_LOW = Array.from({ length: 14 }, (_, i) => 132 + i * 10);
const DU_WORDS = ["دارالعلوم", "رضویہ", "لطیفیہ", "مصباح", "العلوم"];
const DU_PLACED = wordsOnArc(DU_WORDS, 200, 187, 119, 32, 148, 15, 0.46);

function Laurel() {
  return (
    <>
      <path d={LAUREL.stem} fill="none" stroke="#a3232e" strokeWidth="1.8" strokeLinecap="round" />
      {LAUREL.leaves.map((l, i) => (
        <path key={i} d={LEAF} transform={`translate(${l.x} ${l.y}) rotate(${l.a}) scale(${l.s})`} />
      ))}
    </>
  );
}

export function DarulUloomEmblem({ className = "" }: { className?: string }) {
  const id = useUid("du");
  return (
    <svg
      viewBox="0 0 400 372"
      className={className}
      role="img"
      aria-label={LOGO_TITLES.darul}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`${id}-dome`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#11501d" />
          <stop offset="0.36" stopColor="#3aa748" />
          <stop offset="0.6" stopColor="#2a8c38" />
          <stop offset="1" stopColor="#0e4418" />
        </linearGradient>
        <linearGradient id={`${id}-drum`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#175f25" />
          <stop offset="0.45" stopColor="#2f9a3e" />
          <stop offset="1" stopColor="#124d1d" />
        </linearGradient>
        <radialGradient id={`${id}-glow`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6c4" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff6c4" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-flame`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f08c1c" />
          <stop offset="0.55" stopColor="#fbc94d" />
          <stop offset="1" stopColor="#fff3c8" />
        </linearGradient>
        <linearGradient id={`${id}-rib`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cf2532" />
          <stop offset="1" stopColor="#9e1c27" />
        </linearGradient>
        <clipPath id={`${id}-in`}>
          <circle cx="200" cy="187" r="87" />
        </clipPath>
        <clipPath id={`${id}-domeclip`}>
          <path d={DOME} />
        </clipPath>
        <path id={`${id}-rp`} d="M26 258 Q200 450 374 258" />
      </defs>

      {/* outer disc */}
      <circle cx="200" cy="188" r="139" fill="#fcf2c3" stroke="#9f2531" strokeWidth="3" />

      {/* laurels */}
      <g fill="#a3232e">
        <Laurel />
        <g transform="translate(400 0) scale(-1 1)">
          <Laurel />
        </g>
      </g>

      {/* inner disc */}
      <circle cx="200" cy="187" r="88" fill="#fffefa" stroke="#a47f86" strokeWidth="2.2" />
      <g clipPath={`url(#${id}-in)`} fill="#eceee9">
        <rect x="110" y="150" width="36" height="90" />
        <rect x="116" y="128" width="12" height="24" />
        <rect x="254" y="146" width="40" height="92" />
        <rect x="270" y="122" width="12" height="26" />
      </g>

      {/* finial */}
      <rect x="199.1" y="9" width="1.8" height="26" fill="#c99a2e" />
      {[12, 17.5, 23, 28.5].map((y) => (
        <path key={y} d={`M200 ${y - 2.6} L202.4 ${y} L200 ${y + 2.6} L197.6 ${y} Z`} fill="#d7aa3a" />
      ))}
      <path d="M193.5 38 Q200 29 206.5 38 Z" fill="#d7aa3a" />

      {/* green dome */}
      <path d={DOME} fill={`url(#${id}-dome)`} />
      <g
        clipPath={`url(#${id}-domeclip)`}
        fill="none"
        stroke="#0b3a14"
        strokeOpacity="0.32"
        strokeWidth="0.7"
      >
        {RIBS.map((d, i) => (
          <path key={i} d={d} />
        ))}
        {[56, 70, 84, 98, 110].map((y) => (
          <path key={y} d={`M130 ${y} Q200 ${y + 5} 270 ${y}`} />
        ))}
      </g>
      <path
        d="M168 62 C173 52 184 44 195 40 C185 52 179 72 177 100 C170 90 166 76 168 62 Z"
        fill="#ffffff"
        opacity="0.2"
      />
      <rect x="130" y="118" width="140" height="5" fill="#34a044" />
      <rect x="133" y="123" width="134" height="16" fill={`url(#${id}-drum)`} />
      {WIN_TOP.map((x) => (
        <path key={x} d={`M${x} 137 v-7 a2.5 2.5 0 0 1 5 0 v7 z`} fill="#0e4519" />
      ))}
      <rect x="126" y="139" width="148" height="4" fill="#3aa748" />
      <rect x="128" y="143" width="144" height="10" fill={`url(#${id}-drum)`} />
      {WIN_LOW.map((x) => (
        <path key={x} d={`M${x} 152 v-5 a2 2 0 0 1 4 0 v5 z`} fill="#0e4519" />
      ))}

      {/* candle */}
      <ellipse cx="200" cy="100" rx="22" ry="26" fill={`url(#${id}-glow)`} />
      <path
        d="M200 86 C204.5 94 207 100 204.6 105.5 C203 109 197 109 195.4 105.5 C193 100 195.5 94 200 86 Z"
        fill={`url(#${id}-flame)`}
      />
      <path
        d="M200 96 C201.8 100 202.2 103 200.9 105.6 C200.3 106.6 199.7 106.6 199.1 105.6 C197.8 103 198.2 100 200 96 Z"
        fill="#fffbe6"
      />
      <rect x="199.4" y="105.5" width="1.2" height="4" fill="#4a3b2a" />
      <path d="M193 109.5 H207 V147 H193 Z" fill="#f7eed2" stroke="#e0cf9f" strokeWidth="0.6" />
      <path d="M193 109.5 C194 114 196.5 116 195.6 121 C195.2 124 196.8 126 196.4 129 L193 129 Z" fill="#efe2b6" />
      <path d="M207 109.5 C206 113 204.2 115 205 119 L207 119 Z" fill="#efe2b6" />
      <path d="M183 146 Q200 152 217 146 L214 150.5 Q200 156 186 150.5 Z" fill="#c8962c" />
      <rect x="198" y="152" width="4" height="4" fill="#b3822a" />

      {/* open book */}
      <path d="M145 150 L198 156 L199 222 L123 224 Z" fill="#8a897d" />
      <path d="M255 150 L202 156 L201 222 L277 224 Z" fill="#8a897d" />
      <path d="M198 156 L202 156 L201 222 L199 222 Z" fill="#6f6e63" />
      <path
        d="M121 227.5 Q160 224 199 229.5 M279 227.5 Q240 224 201 229.5"
        stroke="#8a897d"
        strokeWidth="2.4"
        fill="none"
      />
      <path
        d="M119 233 Q160 229 199 235 M281 233 Q240 229 201 235"
        stroke="#8a897d"
        strokeWidth="2.4"
        fill="none"
      />
      <path
        d="M125 237.5 Q162 234 199 240 L199 243.5 Q162 238 127 241 Z M275 237.5 Q238 234 201 240 L201 243.5 Q238 238 273 241 Z"
        fill="#8a897d"
      />
      <g fontFamily="Amiri, 'Noto Naskh Arabic', serif" fontWeight="700" fontSize="27" fill="#ffffff" textAnchor="middle">
        <text x="231" y="199">العلم</text>
        <text x="169" y="199">نور</text>
      </g>

      {/* address */}
      <g fontFamily="Karla, Arial, sans-serif" fontWeight="700" fontSize="9.6" fill="#1f1d1b" textAnchor="middle">
        <text x="200" y="253">Noori Colony, Kharpudi</text>
        <text x="200" y="264">Road, Jalna-431203</text>
        <text x="200" y="274">(M.H.)</text>
      </g>

      {/* urdu name */}
      <g
        fontFamily="'Noto Naskh Arabic', 'Noto Nastaliq Urdu', serif"
        fontWeight="700"
        fontSize="15"
        fill="#136a30"
        textAnchor="middle"
      >
        {DU_PLACED.map((p, i) => (
          <text key={i} x={p.x} y={p.y} transform={`rotate(${p.rot} ${p.x} ${p.y})`} direction="rtl">
            {p.w}
          </text>
        ))}
      </g>

      {/* ribbon */}
      <path d="M46 250 L2 250 L20 277.5 L2 305 L52 305 Z" fill={`url(#${id}-rib)`} />
      <path d="M354 250 L398 250 L380 277.5 L398 305 L348 305 Z" fill={`url(#${id}-rib)`} />
      <path d="M26 270 L52 305 L52 290 Z" fill="#2c2727" />
      <path d="M374 270 L348 305 L348 290 Z" fill="#2c2727" />
      <path d="M26 228 Q200 424 374 228 L374 270 Q200 460 26 270 Z" fill={`url(#${id}-rib)`} />
      <text
        fontFamily="Oswald, 'Arial Narrow', Arial, sans-serif"
        fontWeight="600"
        fontSize="19"
        fill="#ffffff"
        textAnchor="middle"
      >
        <textPath href={`#${id}-rp`} startOffset="50%" textLength="384" lengthAdjust="spacingAndGlyphs">
          DARUL-ULOOM RAZVIA LATEEFIA MISBAHUL-ULOOM
        </textPath>
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Aalahazrat Educational & Welfare Society emblem                    */
/* ------------------------------------------------------------------ */
const ZIGZAGS = Array.from({ length: 7 }, (_, k) => {
  const y0 = 152 + k * 17;
  return Array.from({ length: 9 }, (_, i) => `${120 + i * 20},${i % 2 === 0 ? y0 + 11 : y0}`).join(" ");
});
const AE_WORDS = ["اعلیٰ", "حضرت", "ایجوکیشنل", "اینڈ", "ویلفیئر", "سوسائٹی"];
const AE_PLACED = wordsOnQuad(AE_WORDS, [42, 296], [200, 406], [358, 296], 16, 0.46, 18);
const AE_TOP = (() => {
  const [x1, y1] = polar(200, 161, 121, 168);
  const [x2, y2] = polar(200, 161, 121, 12);
  return `M${x1} ${y1} A121 121 0 1 1 ${x2} ${y2}`;
})();
const AE_BOTTOM = (() => {
  const [x1, y1] = polar(200, 161, 140, 152);
  const [x2, y2] = polar(200, 161, 140, 28);
  return `M${x1} ${y1} A140 140 0 0 0 ${x2} ${y2}`;
})();
const AE_DOTS = [polar(200, 161, 137, 160), polar(200, 161, 137, 20)];

function minaret(x: number) {
  return (
    <g key={x}>
      <path d={`M${x} 147 L${x + 1.7} 166 L${x - 1.7} 166 Z`} fill="#d6a42a" />
      <path d={`M${x - 7} 182 Q${x - 9.5} 172 ${x} 164.5 Q${x + 9.5} 172 ${x + 7} 182 Z`} fill="#e7bc2c" />
      <rect x={x - 6.5} y={181.5} width={13} height={3} fill="#4f8b2f" />
      <rect x={x - 9} y={184.5} width={18} height={2.6} fill="#c2362c" />
      <rect x={x - 8} y={187.1} width={16} height={3.2} fill="#231f1e" />
      <rect x={x - 7} y={190.3} width={14} height={64} fill="#f6f3ec" />
      {[-3.6, 0, 3.6].map((o) => (
        <rect key={`a${o}`} x={x + o - 0.6} y={193} width={1.2} height={16} fill="#c2362c" />
      ))}
      <rect x={x - 11} y={210} width={22} height={3} fill="#c2362c" />
      <path
        d={`M${x - 10} 213 L${x - 6} 220 L${x - 2} 213 Z M${x + 2} 213 L${x + 6} 220 L${x + 10} 213 Z`}
        fill="#4f8b2f"
      />
      {[-3.6, 0, 3.6].map((o) => (
        <rect key={`b${o}`} x={x + o - 0.6} y={223} width={1.2} height={28} fill="#c2362c" />
      ))}
    </g>
  );
}

export function SocietyEmblem({ className = "" }: { className?: string }) {
  const id = useUid("ae");
  return (
    <svg
      viewBox="0 0 400 380"
      className={className}
      role="img"
      aria-label={LOGO_TITLES.society}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={`${id}-core`} cx="0.5" cy="0.42" r="0.62">
          <stop offset="0" stopColor="#c0843a" />
          <stop offset="0.65" stopColor="#925925" />
          <stop offset="1" stopColor="#70431b" />
        </radialGradient>
        <linearGradient id={`${id}-silver`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#9b9b9b" />
          <stop offset="0.45" stopColor="#f5f5f5" />
          <stop offset="1" stopColor="#a4a4a4" />
        </linearGradient>
        <radialGradient id={`${id}-shade`} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.3" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.38" />
        </radialGradient>
        <linearGradient id={`${id}-rib`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#561c13" />
          <stop offset="0.5" stopColor="#a8652e" />
          <stop offset="1" stopColor="#561c13" />
        </linearGradient>
        <clipPath id={`${id}-core-clip`}>
          <circle cx="200" cy="161" r="112" />
        </clipPath>
        <clipPath id={`${id}-dome-clip`}>
          <path d="M144.6 161 A72 72 0 0 0 145.5 254 L254.5 254 A72 72 0 0 0 255.4 161 Z" />
        </clipPath>
        <path id={`${id}-top`} d={AE_TOP} />
        <path id={`${id}-bot`} d={AE_BOTTOM} />
      </defs>

      {/* ring */}
      <circle cx="200" cy="161" r="157" fill="#f1ecd7" stroke="#c3862f" strokeWidth="5" />
      <text
        fontFamily="Oswald, 'Arial Narrow', Arial, sans-serif"
        fontWeight="700"
        fontSize="25"
        fill="#5b1d17"
        textAnchor="middle"
      >
        <textPath href={`#${id}-top`} startOffset="50%" textLength="420" lengthAdjust="spacingAndGlyphs">
          {"AALAHAZRAT EDUCATIONAL & WELFARE SOCIETY"}
        </textPath>
      </text>
      <text
        fontFamily="Oswald, 'Arial Narrow', Arial, sans-serif"
        fontWeight="600"
        fontSize="14.5"
        fill="#211b18"
        textAnchor="middle"
      >
        <textPath href={`#${id}-bot`} startOffset="50%" textLength="292" lengthAdjust="spacingAndGlyphs">
          Gut No.196, Noori Colony, Kharpudi Road, Jalna-431203(M.H.)
        </textPath>
      </text>
      {AE_DOTS.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3.6" fill="#b87d2c" />
      ))}

      {/* core */}
      <circle cx="200" cy="161" r="113" fill={`url(#${id}-core)`} stroke="#c3862f" strokeWidth="3" />
      <g clipPath={`url(#${id}-core-clip)`}>
        {minaret(128)}
        {minaret(272)}
        <g clipPath={`url(#${id}-dome-clip)`}>
          <rect x="120" y="150" width="160" height="110" fill="#f4f0e7" />
          {ZIGZAGS.map((pts, i) => (
            <polyline key={i} points={pts} fill="none" stroke="#1d1a19" strokeWidth="8.5" />
          ))}
          <rect x="120" y="150" width="160" height="110" fill={`url(#${id}-shade)`} />
        </g>
        <rect x="141" y="253" width="118" height="5.5" fill="#c2362c" />
        <rect x="143" y="258.5" width="114" height="4.5" fill="#4f8b2f" />
        <rect x="145" y="263" width="110" height="7" fill="#e6bd2b" />
      </g>

      {/* crown */}
      <path
        d="M148 163 Q172 150 200 153 Q228 150 252 163 Q238 159 226 160 L174 160 Q162 159 148 163 Z"
        fill="#c2362c"
      />
      <path
        d="M163 158 C181 150 191 136 193 118 L207 118 C209 136 219 150 237 158 Z"
        fill="#4f8b2f"
        stroke="#c2362c"
        strokeWidth="1.3"
      />
      <path
        d="M197 120 C195 136 187 149 176 156 M203 120 C205 136 213 149 224 156"
        stroke="#c2362c"
        strokeWidth="1.1"
        fill="none"
      />
      <rect x="189" y="111" width="22" height="7.5" fill="#e6bd2b" stroke="#b8901c" strokeWidth="0.6" />
      <path d="M192 115 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0 q2 -3 4 0" stroke="#b8901c" strokeWidth="0.8" fill="none" />
      <path d="M185 104 Q190 99 200 101 Q210 99 215 104 L211 111 L189 111 Z" fill="#4f8b2f" />
      <path d="M182 101 Q187 106 190 104 L189 111 Z M218 101 Q213 106 210 104 L211 111 Z" fill="#c2362c" />
      <rect x="194.5" y="93" width="11" height="8.5" fill="#f5f2ea" stroke="#cfc9bd" strokeWidth="0.6" />

      {/* finial */}
      <g fill={`url(#${id}-silver)`}>
        <ellipse cx="200" cy="88" rx="6.5" ry="5" />
        <rect x="198.6" y="80" width="2.8" height="6" />
        <ellipse cx="200" cy="80" rx="7" ry="1.8" />
        <ellipse cx="200" cy="72" rx="5" ry="6" />
        <ellipse cx="200" cy="64" rx="6.2" ry="1.6" />
        <rect x="198.8" y="56" width="2.4" height="8" />
        <path d="M200 44 L203.4 58 L196.6 58 Z" />
      </g>

      {/* ribbon */}
      <path d="M62 282 L2 282 L20 312 L2 342 L70 342 Z" fill="#7a3a1d" />
      <path d="M338 282 L398 282 L380 312 L398 342 L330 342 Z" fill="#7a3a1d" />
      <path d="M42 312 L70 342 L70 326 Z" fill="#2b1b15" />
      <path d="M358 312 L330 342 L330 326 Z" fill="#2b1b15" />
      <path d="M42 259 Q200 353 358 259 L358 312 Q200 438 42 312 Z" fill={`url(#${id}-rib)`} />
      <g
        fontFamily="'Noto Naskh Arabic', 'Noto Nastaliq Urdu', serif"
        fontWeight="700"
        fontSize="16"
        fill="#ffffff"
        textAnchor="middle"
      >
        {AE_PLACED.map((p, i) => (
          <text key={i} x={p.x} y={p.y} transform={`rotate(${p.rot} ${p.x} ${p.y})`} direction="rtl">
            {p.w}
          </text>
        ))}
      </g>
    </svg>
  );
}
