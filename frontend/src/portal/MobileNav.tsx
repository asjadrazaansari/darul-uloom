import { Icon } from "./icons";

export type NavItem = { id: string; label: string; icon: string; badge?: number; active?: boolean; onClick: () => void };
export type SheetItem = { id: string; label: string; sub?: string; icon: string; badge?: number; onClick: () => void };

/** Phone-only bottom bar: two tabs, a round "+" in the middle, then two more tabs (hidden from the `lg` width up). */
export function BottomNav({ left, right, centerLabel = "Actions", onCenter }: { left: NavItem[]; right: NavItem[]; centerLabel?: string; onCenter?: () => void }) {
  const cell = (n: NavItem) => (
    <button
      key={n.id}
      type="button"
      onClick={n.onClick}
      className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 pb-1.5 pt-2 text-[10.5px] transition ${n.active ? "text-sage-deep" : "text-muted"}`}
    >
      <span className="relative">
        <Icon name={n.icon} className="h-[22px] w-[22px]" />
        {!!n.badge && <span className="absolute -right-2.5 -top-1.5 min-w-[16px] bg-gold px-1 text-center text-[9px] font-semibold leading-4 text-paper">{n.badge}</span>}
      </span>
      <span className="max-w-full truncate">{n.label}</span>
      {n.active && <span className="absolute bottom-0 h-[3px] w-6 bg-sage-deep" />}
    </button>
  );
  return (
    <nav className="fixed inset-x-0 bottom-0 z-[60] border-t border-line bg-paper/95 backdrop-blur print:hidden lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="mx-auto flex max-w-xl items-end">
        {left.map(cell)}
        {onCenter && (
          <div className="flex min-w-0 flex-1 flex-col items-center">
            <button
              type="button"
              onClick={onCenter}
              aria-label={centerLabel}
              className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-sage-deep text-paper shadow-[0_8px_20px_rgba(74,69,60,0.28)] ring-4 ring-cream transition active:scale-95"
            >
              <Icon name="plus" className="h-6 w-6" />
            </button>
            <span className="pb-1.5 pt-0.5 text-[10.5px] text-muted">{centerLabel}</span>
          </div>
        )}
        {right.map(cell)}
      </div>
    </nav>
  );
}

/** Bottom sheet with a grid of big tap targets (phones). */
export function ActionSheet({ title, items, onClose }: { title: string; items: SheetItem[]; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] lg:hidden">
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-[2px]" onClick={onClose} />
      <div className="sheet-up absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto border-t border-line bg-paper px-4 pb-6 pt-3 shadow-[0_-20px_50px_rgba(74,69,60,0.18)]" style={{ paddingBottom: "max(1.5rem, env(safe-area-inset-bottom))" }}>
        <div className="mx-auto mb-3 h-1 w-10 bg-line" />
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-display text-2xl text-ink">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="px-2 text-2xl leading-none text-muted">
            ×
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              onClick={() => {
                onClose();
                it.onClick();
              }}
              className="relative flex items-center gap-3 border border-line bg-cream/60 px-3 py-3 text-left transition active:bg-linen"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center bg-sage/15 text-sage-deep">
                <Icon name={it.icon} className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate text-sm text-ink">{it.label}</span>
                {it.sub && <span className="block truncate text-[11px] text-muted">{it.sub}</span>}
              </span>
              {!!it.badge && <span className="absolute right-1.5 top-1.5 min-w-[16px] bg-gold px-1 text-center text-[9px] font-semibold leading-4 text-paper">{it.badge}</span>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
