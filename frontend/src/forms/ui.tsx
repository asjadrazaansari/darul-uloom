import type { ReactNode } from "react";

export function Field({
  label,
  required,
  error,
  className = "",
  group = false,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  group?: boolean;
  children: ReactNode;
}) {
  const inner = (
    <>
      <span className="block text-[11px] uppercase tracking-[0.16em] text-muted">
        {label}
        {required && <span className="text-gold"> *</span>}
      </span>
      <div className="mt-2">{children}</div>
      {error && <span className="mt-1.5 block text-xs text-clay">{error}</span>}
    </>
  );
  return group ? <div className={className}>{inner}</div> : <label className={`block ${className}`}>{inner}</label>;
}

export function Toggle({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`filter-chip text-[11px] uppercase tracking-[0.16em] ${value === o ? "on" : ""}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function SubHead({ children }: { children: ReactNode }) {
  return <p className="mb-4 border-b border-line pb-2 font-display text-xl text-sage-deep">{children}</p>;
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 border px-4 py-3 text-sm transition ${
        checked ? "border-sage bg-sage/10 text-ink" : "border-line bg-paper text-muted hover:border-gold"
      }`}
    >
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 shrink-0 accent-sage"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{children}</span>
    </label>
  );
}
