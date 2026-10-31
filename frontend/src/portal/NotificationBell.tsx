import { useCallback, useEffect, useRef, useState } from "react";
import { SERVER, api } from "../api/client";
import { Icon } from "./icons";
import { hydrateAll, refreshRequests } from "./db";
import { REFRESH_EVENT } from "./refresh";
import { enablePush, iosNeedsInstall, pushState, type PushState } from "./push";

/**
 * Bell + pop-up for new website requests (admission application, Dawat request, Sadqa Box request).
 *
 * The server decides WHO gets a notification: the admin, and the staff members who hold an active access grant for
 * that section. This component only shows the caller's own notifications, checks for new ones every 8 seconds,
 * and shows a pop-up card for each new one. Clicking it opens the right page.
 */

type Notice = {
  id: number;
  kind: "APPLICATION" | "DAWAT" | "SADQA";
  module: string;
  title: string;
  body: string | null;
  refNo: string | null;
  createdAt: string;
  read: boolean;
};
type Feed = { unread: number; items: Notice[] };

const POLL_MS = 8_000;
const POPUP_MS = 15_000;
const ICON: Record<Notice["kind"], string> = { APPLICATION: "applications", DAWAT: "dawat", SADQA: "boxes" };

function ago(iso: string): string {
  const s = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function readSeen(key: string): number | null {
  try {
    const v = sessionStorage.getItem(key);
    return v === null ? null : Number(v);
  } catch {
    return null;
  }
}
function writeSeen(key: string, id: number) {
  try {
    sessionStorage.setItem(key, String(id));
  } catch {
    /* ignore */
  }
}

/** reloads the shared data and tells pages that load their own lists (e.g. Dawat Record) to reload too */
function refreshAll(full = false) {
  refreshRequests().catch(() => undefined); // quick: the request lists + counters of the page that is open right now
  if (full) hydrateAll().catch(() => undefined); // slow: everything (only when the phone comes back from the background)
  window.dispatchEvent(new Event(REFRESH_EVENT));
}

export default function NotificationBell({ userKey, onOpen }: { userKey: string; onOpen: (page: string) => void }) {
  const seenKey = `drlm_notif_seen:${userKey}`;
  const [feed, setFeed] = useState<Feed>({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const [pops, setPops] = useState<Notice[]>([]);
  const [push, setPush] = useState<PushState>("unsupported");
  const box = useRef<HTMLDivElement>(null);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  const dismiss = useCallback((id: number) => setPops((p) => p.filter((x) => x.id !== id)), []);

  const load = useCallback(async () => {
    if (!SERVER) return;
    const f = await api<Feed>("GET", "/api/auth/notifications?limit=30").catch(() => null);
    if (!f) return;
    setFeed(f);
    const maxId = f.items.reduce((m, x) => Math.max(m, x.id), 0);
    const seen = readSeen(seenKey);
    let fresh: Notice[];
    if (seen === null) {
      // first look in this session: one summary instead of a pop-up for every old unread request
      const unread = f.items.filter((x) => !x.read);
      fresh = unread.length > 1 ? [{ ...unread[0], id: -1, title: `${f.unread} new requests waiting`, body: "Open the bell to see them", refNo: null }] : unread;
    } else {
      fresh = f.items.filter((x) => !x.read && x.id > seen).sort((a, b) => a.id - b.id);
    }
    if (maxId > (seen ?? 0)) writeSeen(seenKey, maxId);
    // ANY new request (read or not, application / Sadqa Box / Dawat): refresh every list and counter without a manual refresh
    if (seen !== null && f.items.some((x) => x.id > seen)) refreshAll();
    if (fresh.length === 0) return;

    setPops((p) => [...p, ...fresh.filter((x) => !p.some((y) => y.id === x.id))].slice(-4));
  }, [seenKey]);

  useEffect(() => {
    if (!SERVER) return undefined;
    load();
    const t = window.setInterval(() => {
      if (!document.hidden) load();
    }, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) {
        load();
        refreshAll(true); // the phone was in the background: bring every list up to date
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  // this phone / browser: connect it to the signed-in person if they already allowed alerts, and open the right page
  // when a notification on the phone is tapped while the portal is already open
  useEffect(() => {
    if (!SERVER) return undefined;
    let alive = true;
    pushState().then((st) => {
      if (alive) setPush(st);
    });
    return () => {
      alive = false;
    };
  }, [userKey]);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return undefined;
    const f = (e: MessageEvent) => {
      const d = e.data as { type?: string; module?: string } | null;
      if (d?.type === "drlm-refresh") {
        // a push just arrived while the portal is open
        load();
        refreshAll();
        return;
      }
      if (d?.type !== "drlm-open") return;
      load();
      refreshAll();
      if (d.module) onOpenRef.current(d.module);
    };
    navigator.serviceWorker.addEventListener("message", f);
    return () => navigator.serviceWorker.removeEventListener("message", f);
  }, [load]);

  // pop-ups close by themselves
  useEffect(() => {
    if (pops.length === 0) return undefined;
    const timers = pops.map((p) => window.setTimeout(() => dismiss(p.id), POPUP_MS));
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [pops, dismiss]);

  // click outside closes the list
  useEffect(() => {
    if (!open) return undefined;
    const f = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", f);
    return () => document.removeEventListener("mousedown", f);
  }, [open]);

  if (!SERVER) return null;

  const markRead = (id: number) => {
    if (id < 0) return;
    setFeed((f) => ({ unread: Math.max(0, f.unread - (f.items.some((x) => x.id === id && !x.read) ? 1 : 0)), items: f.items.map((x) => (x.id === id ? { ...x, read: true } : x)) }));
    api("POST", `/api/auth/notifications/${id}/read`).catch(() => undefined);
  };
  const markAll = () => {
    setFeed((f) => ({ unread: 0, items: f.items.map((x) => ({ ...x, read: true })) }));
    api("POST", "/api/auth/notifications/read-all").catch(() => undefined);
  };
  const openItem = (n: Notice) => {
    markRead(n.id);
    dismiss(n.id);
    setOpen(false);
    onOpen(n.id < 0 ? feed.items.find((x) => !x.read)?.module ?? "dashboard" : n.module);
  };
  const turnOnPush = () => {
    enablePush()
      .then((st) => setPush(st))
      .catch(() => undefined);
  };

  return (
    <>
      {/* pop-ups */}
      <div className="pointer-events-none fixed inset-x-3 top-3 z-[140] flex flex-col items-end gap-2 sm:left-auto sm:right-4 sm:top-4 sm:w-[24rem]">
        {pops.map((n) => (
          <div key={n.id} role="alert" className="tab-panel pointer-events-auto w-full border border-line border-l-4 border-l-gold bg-paper p-3.5 shadow-[0_14px_36px_rgba(74,69,60,0.2)]">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center bg-gold/15 text-gold">
                <Icon name={ICON[n.kind]} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">{n.title}</p>
                {n.body && <p className="mt-0.5 break-words text-xs text-muted">{n.body}</p>}
                <button onClick={() => openItem(n)} className="mt-2 bg-sage px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-paper transition hover:bg-sage-deep">
                  Open
                </button>
              </div>
              <button onClick={() => dismiss(n.id)} aria-label="Close" className="shrink-0 px-1 text-lg leading-none text-muted transition hover:text-ink">
                ×
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* bell */}
      <div ref={box} className="relative shrink-0">
        <button
          onClick={() => setOpen((v) => !v)}
          aria-label={feed.unread ? `${feed.unread} new notifications` : "Notifications"}
          title="Notifications"
          className="relative grid h-9 w-9 place-items-center border border-line bg-paper text-ink transition hover:border-gold sm:h-10 sm:w-10"
        >
          <Icon name="bell" className="h-5 w-5" />
          {feed.unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 min-w-[18px] bg-gold px-1 text-center text-[10px] font-semibold leading-[18px] text-paper">{feed.unread > 99 ? "99+" : feed.unread}</span>
          )}
        </button>

        {open && (
          <div className="tab-panel fixed inset-x-3 top-[3.75rem] z-[120] border border-line bg-paper shadow-[0_18px_44px_rgba(74,69,60,0.2)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[24rem]">
            <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <p className="font-display text-lg text-ink">Notifications</p>
              {feed.unread > 0 && (
                <button onClick={markAll} className="text-[10px] uppercase tracking-[0.14em] text-sage transition hover:text-ink">
                  Mark all read
                </button>
              )}
            </div>
            {push === "off" && (
              <button onClick={turnOnPush} className="w-full border-b border-line bg-cream px-4 py-2.5 text-left text-xs text-muted transition hover:text-ink">
                Get these alerts on this phone, even when the portal is closed — <span className="text-sage underline">turn on</span>
              </button>
            )}
            {push === "on" && <p className="border-b border-line bg-cream px-4 py-2 text-xs text-sage">Phone alerts are on for this device.</p>}
            {push === "denied" && <p className="border-b border-line bg-cream px-4 py-2 text-xs text-muted">Alerts are blocked for this site — allow notifications in the browser settings to get them on the phone.</p>}
            {push === "unsupported" && iosNeedsInstall() && (
              <p className="border-b border-line bg-cream px-4 py-2 text-xs text-muted">On iPhone: open the portal from its Home Screen icon (Share → Add to Home Screen) to get phone alerts.</p>
            )}
            <div className="max-h-[60vh] overflow-y-auto">
              {feed.items.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-muted">No notifications yet.</p>
              ) : (
                feed.items.map((n) => (
                  <button key={n.id} onClick={() => openItem(n)} className={`flex w-full items-start gap-3 border-b border-line px-4 py-3 text-left transition last:border-b-0 hover:bg-cream ${n.read ? "" : "bg-gold/10"}`}>
                    <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center ${n.read ? "bg-cream text-muted" : "bg-gold/20 text-gold"}`}>
                      <Icon name={ICON[n.kind]} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block text-sm ${n.read ? "text-ink" : "font-semibold text-ink"}`}>{n.title}</span>
                      {n.body && <span className="mt-0.5 block break-words text-xs text-muted">{n.body}</span>}
                      <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-muted">{ago(n.createdAt)}</span>
                    </span>
                    {!n.read && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" />}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
