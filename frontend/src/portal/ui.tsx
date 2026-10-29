import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type Tone = "sage" | "gold" | "clay" | "muted";

const TONES: Record<Tone, string> = {
  sage: "bg-sage/15 text-sage-deep",
  gold: "bg-gold/25 text-[#8a6a3b]",
  clay: "bg-[#f1ddd0] text-[#9a5a3a]",
  muted: "bg-linen text-muted",
};

export function Badge({ tone = "muted", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Panel({
  title,
  sub,
  action,
  children,
  className = "",
  flush = false,
}: {
  title?: string;
  sub?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  flush?: boolean;
}) {
  return (
    <section className={`border border-line bg-paper ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-cream/60 px-4 py-3 sm:px-5">
          <div>
            {title && <h3 className="font-display text-xl leading-tight text-ink">{title}</h3>}
            {sub && <p className="text-xs text-muted">{sub}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "" : "p-4 sm:p-5"}>{children}</div>
    </section>
  );
}

const STAT_BAR: Record<Tone, string> = { sage: "bg-sage", gold: "bg-gold", clay: "bg-[#b9704f]", muted: "bg-line" };

export function Stat({
  label,
  value,
  sub,
  tone = "sage",
  onClick,
}: {
  label: string;
  value: ReactNode;
  sub?: string;
  tone?: Tone;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <span className={`absolute left-0 top-0 h-full w-1 ${STAT_BAR[tone]}`} />
      <p className="text-[10px] uppercase tracking-[0.12em] text-muted sm:text-[10.5px] sm:tracking-[0.16em]">{label}</p>
      <p className="mt-1 break-words font-display text-2xl leading-none text-ink sm:text-4xl">{value}</p>
      {sub && <p className="mt-1.5 text-[11px] leading-snug text-muted sm:mt-2 sm:text-xs">{sub}</p>}
    </>
  );
  const cls = "relative block w-full border border-line bg-paper px-3.5 py-3 text-left sm:px-5 sm:py-4";
  return onClick ? (
    <button onClick={onClick} className={`${cls} transition hover:border-gold hover:shadow-[0_10px_26px_rgba(74,69,60,0.07)]`}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "gold" | "line" | "danger" | "ghost";
  size?: "sm" | "md";
};

const BTN: Record<NonNullable<BtnProps["variant"]>, string> = {
  solid: "bg-sage text-paper hover:bg-sage-deep",
  gold: "bg-gold text-paper hover:bg-[#b39264]",
  line: "border border-line bg-paper text-muted hover:border-gold hover:text-ink",
  danger: "bg-[#b9704f] text-paper hover:bg-[#a4603f]",
  ghost: "text-sage-deep hover:bg-cream",
};

export function Btn({ variant = "solid", size = "md", className = "", type = "button", ...rest }: BtnProps) {
  return (
    <button
      type={type}
      {...rest}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap uppercase transition disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "sm" ? "px-3 py-1.5 text-[10px] tracking-[0.16em]" : "px-5 py-2.5 text-[11px] tracking-[0.18em]"
      } ${BTN[variant]} ${className}`}
    />
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  // keep the latest onClose without re-running the effect on every render (that used to
  // re-attach listeners and fight with the page scroll lock whenever the form re-rendered)
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const pressedOnBackdrop = useRef(false);

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", f);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", f);
      document.body.style.overflow = prev;
    };
  }, []);

  // Rendered on <body>: the page/tab animations leave a CSS transform on their wrapper, which would otherwise turn
  // "position: fixed" into "relative to the long page" and push the pop-up off-screen / break its scrolling.
  return createPortal(
    <div
      className="modal-root fixed inset-0 z-[95] flex items-center justify-center bg-cream/85 p-2 backdrop-blur-sm sm:p-6"
      onMouseDown={(e) => {
        pressedOnBackdrop.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // only a real click on the dim area closes it — not a text-selection drag that ends outside
        if (e.target === e.currentTarget && pressedOnBackdrop.current) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`lightbox-in flex max-h-[calc(100dvh-1rem)] w-full flex-col sm:max-h-[calc(100dvh-3rem)] ${wide ? "max-w-5xl" : "max-w-2xl"} border border-line bg-paper shadow-[0_30px_80px_rgba(74,69,60,0.14)]`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line bg-cream px-5 py-3">
          <h3 className="font-display text-2xl leading-tight text-ink">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="px-2 text-2xl leading-none text-muted hover:text-ink">
            ×
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
        {footer && <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line bg-cream/60 px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="px-6 py-12 text-center">
      <p className="mx-auto max-w-md text-sm leading-7 text-muted">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Seg({
  items,
  value,
  onChange,
}: {
  items: { id: string; label: string; count?: number }[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
      {items.map((i) => (
        <button
          key={i.id}
          type="button"
          onClick={() => onChange(i.id)}
          className={`filter-chip shrink-0 whitespace-nowrap text-[11px] uppercase tracking-[0.14em] ${value === i.id ? "on" : ""}`}
        >
          {i.label}
          {i.count !== undefined && <span className="ml-2 opacity-70">{i.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <input className="field !w-full sm:!w-64" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}

/** Only the rows scroll (inside this box, header stays fixed) — the page itself does not move. Pass maxH={null} for a plain, full-height table. */
export function TableWrap({ children, min = 680, maxH = "max(22rem, calc(100dvh - 17rem))" }: { children: ReactNode; min?: number; maxH?: string | null }) {
  return (
    <div className={maxH ? "table-scroll overflow-auto overscroll-contain" : "overflow-x-auto"} style={maxH ? { maxHeight: maxH } : undefined}>
      <table className="w-full border-collapse text-sm" style={{ minWidth: min }}>
        {children}
      </table>
    </div>
  );
}
export const th = "bg-cream px-4 py-2.5 text-left text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted";
export const td = "border-t border-line px-4 py-3 align-middle text-ink";

export function KV({ rows, cols = 2 }: { rows: [string, string][]; cols?: 2 | 3 }) {
  return (
    <dl className={`grid gap-px border border-line bg-line ${cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {rows.map(([k, v]) => (
        <div key={k} className="bg-paper px-3 py-2">
          <dt className="text-[10px] uppercase tracking-[0.14em] text-muted">{k}</dt>
          <dd className="mt-0.5 break-words text-sm text-ink">{v || "—"}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Avatar({ name, photo, size = 40 }: { name: string; photo?: string; size?: number }) {
  return photo ? (
    <img src={photo} alt={name} style={{ width: size, height: size }} className="shrink-0 object-cover" />
  ) : (
    <span
      style={{ width: size, height: size }}
      className="grid shrink-0 place-items-center bg-sage/15 font-display text-lg text-sage-deep"
    >
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/* ---------------- toasts ---------------- */
type T = { id: number; msg: string; tone: "ok" | "warn" };
let toasts: T[] = [];
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());

export function toast(msg: string, tone: "ok" | "warn" = "ok") {
  const t: T = { id: Date.now() + Math.random(), msg, tone };
  toasts = [...toasts, t];
  ping();
  window.setTimeout(() => {
    toasts = toasts.filter((x) => x.id !== t.id);
    ping();
  }, 3400);
}

export function Toaster() {
  const [, setN] = useState(0);
  useEffect(() => {
    const f = () => setN((n) => n + 1);
    subs.add(f);
    return () => {
      subs.delete(f);
    };
  }, []);
  useEffect(() => {
    const onStorageError = () => toast("Could not save — browser storage is full or blocked. Download a backup now.", "warn");
    const onApiError = (ev: Event) => toast((ev as CustomEvent<string>).detail || "The server could not do this.", "warn");
    window.addEventListener("drlm:storage-error", onStorageError);
    window.addEventListener("drlm:api-error", onApiError);
    return () => {
      window.removeEventListener("drlm:storage-error", onStorageError);
      window.removeEventListener("drlm:api-error", onApiError);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed bottom-24 right-3 z-[130] lg:bottom-5 lg:right-5 flex max-w-[90vw] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`tab-panel border-l-4 bg-paper px-4 py-3 text-sm shadow-[0_14px_36px_rgba(74,69,60,0.14)] ${
            t.tone === "ok" ? "border-sage text-ink" : "border-[#b9704f] text-ink"
          }`}
        >
          {t.msg}
        </div>
      ))}
    </div>
  );
}
