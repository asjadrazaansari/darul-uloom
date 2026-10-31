import { API_URL, SERVER, api } from "../api/client";

/**
 * Alerts on the phone's notification shade (Web Push). Needs HTTPS, the service worker (production build) and,
 * on iPhone, the portal added to the Home Screen. The server decides who is told; this file only registers THIS device
 * for the person who is signed in.
 */
export type PushState = "unsupported" | "unconfigured" | "denied" | "off" | "on";

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** iPhone / iPad Safari in a normal tab cannot do push — only an installed (Home Screen) app can */
export const iosNeedsInstall = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) && !pushSupported();

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const raw = atob((b64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!pushSupported()) return null;
  return (await navigator.serviceWorker.getRegistration()) ?? null;
}

async function serverKey(): Promise<string> {
  const r = await api<{ enabled: boolean; key: string }>("GET", "/api/auth/push/key").catch(() => null);
  return r?.enabled ? r.key : "";
}

/** gives this device to the signed-in person (also moves a shared phone to whoever signed in last) */
async function register(reg: ServiceWorkerRegistration, key: string): Promise<boolean> {
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  const j = sub.toJSON();
  if (!j.endpoint || !j.keys?.p256dh || !j.keys?.auth) return false;
  await api("POST", "/api/auth/push/subscribe", { endpoint: j.endpoint, keys: { p256dh: j.keys.p256dh, auth: j.keys.auth } });
  return true;
}

/** what the bell should offer. If the person already allowed alerts, this device is (re)connected to them silently. */
export async function pushState(): Promise<PushState> {
  if (!SERVER) return "unsupported";
  const reg = await registration();
  if (!reg) return "unsupported";
  const key = await serverKey();
  if (!key) return "unconfigured";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "granted") {
    try {
      return (await register(reg, key)) ? "on" : "off";
    } catch {
      return "off";
    }
  }
  return "off";
}

/** must be called from a tap (the browser asks the person for permission) */
export async function enablePush(): Promise<PushState> {
  const reg = await registration();
  if (!reg) return "unsupported";
  const key = await serverKey();
  if (!key) return "unconfigured";
  const p = await Notification.requestPermission();
  if (p !== "granted") return p === "denied" ? "denied" : "off";
  try {
    return (await register(reg, key)) ? "on" : "off";
  } catch {
    return "off";
  }
}

/** sign-out: this device stops getting the signed-out person's alerts (token is passed because it is cleared right after) */
export async function dropPush(token: string): Promise<void> {
  try {
    const reg = await registration();
    const sub = await reg?.pushManager.getSubscription();
    if (!sub) return;
    await fetch(`${API_URL}/api/auth/push/unsubscribe`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ endpoint: sub.endpoint }),
      keepalive: true,
    }).catch(() => undefined);
    await sub.unsubscribe();
  } catch {
    /* best effort */
  }
}
