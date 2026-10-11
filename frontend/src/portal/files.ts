import { SERVER, api, blobToDataUrl } from "../api/client";

/**
 * Uploaded files.
 *  - demo mode   : stored in this browser's IndexedDB
 *  - server mode : files live on the server. A file picked in the portal waits here in memory until the
 *                  matching record is saved, then it is uploaded; existing files are downloaded on demand.
 */
const DB_NAME = "drlm_files";
const STORE = "files";

/** A signed-in teacher may only open files through /api/teacher (the server checks the file is theirs). */
const filePath = (id: number): string => {
  let teacher = false;
  try {
    teacher = (JSON.parse(sessionStorage.getItem("drlm_session") || "null") as { role?: string } | null)?.role === "teacher";
  } catch {
    /* no session */
  }
  return `/api/${teacher ? "teacher" : "admin"}/files/${id}`;
};

/* ---------------- server mode helpers ---------------- */
const pending = new Map<string, string>(); // key → data URL (not yet uploaded)
const fileIds = new Map<string, number>(); // key → file id on the server

export const registerFile = (key: string, id: number | null | undefined): void => {
  if (id != null) fileIds.set(key, id);
};
export const getPending = (key: string): string | null => pending.get(key) ?? null;
export const dropPending = (key: string): void => {
  pending.delete(key);
};

/* ---------------- demo mode (IndexedDB) ---------------- */
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore(STORE);
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export async function putFile(key: string, data: string): Promise<void> {
  if (SERVER) {
    pending.set(key, data);
    return;
  }
  try {
    const db = await open();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(data, key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  } catch {
    /* storage unavailable */
  }
}

export async function getFile(key: string): Promise<string | null> {
  if (SERVER) {
    const p = pending.get(key);
    if (p) return p;
    const id = fileIds.get(key);
    if (id == null) return null;
    try {
      // the file endpoint needs the Authorization header, so it is fetched as a blob (not an <img src>)
      const blob = await api<Blob>("GET", filePath(id), undefined, { blob: true });
      return await blobToDataUrl(blob);
    } catch {
      return null;
    }
  }
  try {
    const db = await open();
    const v = await new Promise<string | null>((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(key);
      q.onsuccess = () => res((q.result as string | undefined) ?? null);
      q.onerror = () => rej(q.error);
    });
    db.close();
    return v;
  } catch {
    return null;
  }
}

export async function delFile(key: string): Promise<void> {
  if (SERVER) {
    pending.delete(key);
    return;
  }
  try {
    const db = await open();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(key);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
    db.close();
  } catch {
    /* ignore */
  }
}

export function dataUrlToBlobUrl(d: string): string {
  const [head, body] = d.split(",");
  const mime = /data:(.*?);base64/.exec(head)?.[1] ?? "application/octet-stream";
  const bin = atob(body);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([arr], { type: mime }));
}
