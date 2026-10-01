/**
 * The one place that talks to the Spring Boot backend.
 *
 * Switch:  VITE_API_URL=https://your-api.example.com  (in .env.local, then rebuild)
 *   - set    → "server mode": login, website forms and the whole staff portal use the backend.
 *   - unset  → "demo mode": everything stays in this browser (localStorage / IndexedDB), as before.
 */
export const API_URL = ((import.meta.env.VITE_API_URL as string | undefined) ?? "").trim().replace(/\/+$/, "");
export const SERVER = API_URL.length > 0;

const TOKEN_KEY = "drlm_token";

/** The JWT lives in sessionStorage: it disappears when the tab is closed. */
export function getToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setToken(t: string): void {
  try {
    if (t) sessionStorage.setItem(TOKEN_KEY, t);
    else sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  status: number;
  errorId?: string;
  code?: string;

  constructor(status: number, message: string, errorId?: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errorId = errorId;
    this.code = code;
  }
}

/** Text that is safe to show to a person. A server error carries a reference id that matches the server log. */
export function errorText(e: unknown): string {
  if (e instanceof ApiError) return e.errorId ? `${e.message} (ref ${e.errorId})` : e.message;
  return "Something went wrong. Please try again.";
}

type Opts = {
  /** multipart body (file uploads) */
  form?: FormData;
  /** false = never send the token (public website calls, login) */
  auth?: boolean;
  /** return the body as a Blob (file download) */
  blob?: boolean;
  timeoutMs?: number;
};

export async function api<T = unknown>(method: string, path: string, body?: unknown, o: Opts = {}): Promise<T> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), o.timeoutMs ?? (o.form ? 90_000 : 20_000));

  const headers: Record<string, string> = {};
  const token = getToken();
  if (token && o.auth !== false) headers.Authorization = `Bearer ${token}`;

  let payload: BodyInit | undefined;
  if (o.form) {
    payload = o.form; // the browser adds the multipart boundary itself
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${API_URL}${path}`, { method, headers, body: payload, signal: ctrl.signal }).catch(() => null);
  window.clearTimeout(timer);
  if (!res) {
    throw new ApiError(
      0,
      ctrl.signal.aborted
        ? "The server took too long to answer. Please try again."
        : "Cannot reach the server. Check your internet connection and try again."
    );
  }

  if (!res.ok) {
    let j: { message?: string; errorId?: string; code?: string } | null = null;
    try {
      j = await res.json();
    } catch {
      j = null;
    }
    if (res.status === 401 && token && o.auth !== false) {
      setToken("");
      window.dispatchEvent(new Event("drlm:auth-expired"));
    }
    if (res.status === 403 && j?.code === "PASSWORD_CHANGE_REQUIRED") {
      window.dispatchEvent(new Event("drlm:must-change"));
    }
    throw new ApiError(res.status, j?.message || `Request failed (${res.status})`, j?.errorId, j?.code);
  }

  if (res.status === 204) return undefined as T;
  if (o.blob) return (await res.blob()) as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function dataUrlToBlob(d: string): Blob {
  const [head, body] = d.split(",");
  const mime = /data:(.*?);base64/.exec(head)?.[1] ?? "application/octet-stream";
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Could not read the file"));
    r.readAsDataURL(b);
  });
}
