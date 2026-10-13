import { useEffect, useRef, useState } from "react";

/**
 * Date field that always shows and accepts dd/mm/yyyy, whatever the browser's language is
 * (a plain <input type="date"> follows the browser locale, e.g. mm/dd/yyyy in en-US).
 * The value it reads and reports is still the ISO "yyyy-mm-dd" string, so nothing else changes.
 */
type ChangeLike = { target: { value: string } };

type Props = {
  value: string;
  onChange: (e: ChangeLike) => void;
  min?: string;
  max?: string;
  className?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  "aria-label"?: string;
  autoFocus?: boolean;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

const toDisplay = (iso: string) => (ISO.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : "");

/** "dd/mm/yyyy" → "yyyy-mm-dd", or null when incomplete, impossible, or outside min / max. */
function toIso(text: string, min?: string, max?: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!m) return null;
  const dd = Number(m[1]);
  const mm = Number(m[2]);
  const yyyy = Number(m[3]);
  const dt = new Date(yyyy, mm - 1, dd);
  if (yyyy < 1000 || dt.getFullYear() !== yyyy || dt.getMonth() !== mm - 1 || dt.getDate() !== dd) return null;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  if (min && ISO.test(min) && iso < min) return null;
  if (max && ISO.test(max) && iso > max) return null;
  return iso;
}

function mask(raw: string) {
  const d = raw.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

export function DateInput({ value, onChange, min, max, className = "", placeholder = "dd/mm/yyyy", ...rest }: Props) {
  const [text, setText] = useState(toDisplay(value));
  const pickerRef = useRef<HTMLInputElement>(null);

  // follow outside changes (form reset, a value loaded from the server, …) but never fight the typing
  useEffect(() => {
    if ((toIso(text, min, max) ?? "") !== value) setText(toDisplay(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const complete = text.length === 10;
  const bad = complete && toIso(text, min, max) === null;
  const inline = /!w-auto/.test(className);

  const typed = (raw: string) => {
    const t = mask(raw);
    setText(t);
    onChange({ target: { value: toIso(t, min, max) ?? "" } });
  };

  const openPicker = () => {
    const el = pickerRef.current;
    if (!el || rest.disabled) return;
    try {
      if (typeof el.showPicker === "function") el.showPicker();
      else el.focus();
    } catch {
      el.focus();
    }
  };

  return (
    <span className={`relative ${inline ? "inline-block align-middle" : "block"}`}>
      <input
        {...rest}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        placeholder={placeholder}
        className={`${className} date-field pr-11 ${bad ? "!border-clay" : ""}`}
        aria-invalid={bad || undefined}
        title={bad ? "Enter a valid date as dd/mm/yyyy" : undefined}
        value={text}
        onChange={(e) => typed(e.target.value)}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label="Pick a date from the calendar"
        onClick={openPicker}
        className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center text-muted transition hover:text-sage-deep"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </svg>
      </button>
      {/* the browser's own calendar, kept invisible; it only supplies the picker popup */}
      <input
        ref={pickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        min={min}
        max={max}
        value={ISO.test(value) ? value : ""}
        onChange={(e) => {
          setText(toDisplay(e.target.value));
          onChange({ target: { value: e.target.value } });
        }}
        className="pointer-events-none absolute right-2 top-1/2 h-px w-px opacity-0"
      />
    </span>
  );
}

/** dd/mm/yyyy date plus a time, reporting "yyyy-mm-ddTHH:mm" like <input type="datetime-local">. */
export function DateTimeInput({
  value,
  onChange,
  min,
  className = "",
}: {
  value: string;
  onChange: (e: ChangeLike) => void;
  min?: string;
  className?: string;
}) {
  const date = value.slice(0, 10);
  const [time, setTime] = useState(value.slice(11, 16) || "12:00");
  const emit = (d: string, t: string) => onChange({ target: { value: d ? `${d}T${t || "00:00"}` : "" } });
  return (
    <span className="flex flex-wrap items-center gap-2">
      <DateInput className={`${className} !w-44`} value={date} min={min?.slice(0, 10)} onChange={(e) => emit(e.target.value, time)} />
      <input
        type="time"
        className={`${className} !w-32`}
        value={time}
        onChange={(e) => {
          setTime(e.target.value);
          emit(date, e.target.value);
        }}
      />
    </span>
  );
}
