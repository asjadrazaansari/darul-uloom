import { useSyncExternalStore } from "react";
import { readDocument } from "../admission/data";
import { SERVER, api, errorText } from "../api/client";
import { delFile, putFile, registerFile } from "./files";

/**
 * Madarsa (institution) documents — registration certificate, PAN, tax receipt, bills …
 *  - server mode : kept on the server, reachable only with the ADMIN token (/api/admin/madarsa-documents)
 *  - demo mode   : metadata in localStorage, the files in this browser's IndexedDB
 */
export type MDoc = {
  id: string;
  title: string;
  category: string;
  notes: string;
  name: string;
  type: string;
  size: number;
  addedAt: string;
};

export const MDOC_CATEGORIES = ["Registration", "PAN", "Aadhaar", "Tax", "Utility Bill", "Property / Land", "Bank", "Certificate", "Other"];

export const mdocKey = (id: string) => `mdoc:${id}`;

type ServerDoc = {
  id: number;
  title: string;
  category: string;
  notes?: string | null;
  fileId?: number | null;
  fileName?: string;
  contentType?: string;
  sizeBytes?: number;
  addedAt?: string;
};

type State = { docs: MDoc[]; loaded: boolean; error: string };

const LS_KEY = "drlm_mdocs";
const MAX_BYTES = 10 * 1024 * 1024;

let state: State = { docs: [], loaded: false, error: "" };
const subs = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  subs.forEach((f) => f());
};

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

export const useMadarsaDocs = (): State => useSyncExternalStore(subscribe, () => state);

function readLocal(): MDoc[] {
  try {
    const v = JSON.parse(localStorage.getItem(LS_KEY) || "[]");
    return Array.isArray(v) ? (v as MDoc[]) : [];
  } catch {
    return [];
  }
}

function writeLocal(list: MDoc[]) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
}

function fromServer(d: ServerDoc): MDoc {
  const id = String(d.id);
  registerFile(mdocKey(id), d.fileId);
  return {
    id,
    title: d.title,
    category: d.category,
    notes: d.notes ?? "",
    name: d.fileName ?? "document",
    type: d.contentType ?? "",
    size: d.sizeBytes ?? 0,
    addedAt: d.addedAt ?? "",
  };
}

export async function loadMadarsaDocs(): Promise<void> {
  if (!SERVER) {
    set({ docs: readLocal(), loaded: true, error: "" });
    return;
  }
  try {
    const list = await api<ServerDoc[]>("GET", "/api/admin/madarsa-documents");
    set({ docs: list.map(fromServer), loaded: true, error: "" });
  } catch (e) {
    set({ loaded: true, error: errorText(e) });
  }
}

/** Returns an error text, or "" when saved. */
export async function addMadarsaDoc(input: { title: string; category: string; notes: string; file: File }): Promise<string> {
  const { title, category, notes, file } = input;
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!isPdf && !file.type.startsWith("image/")) return "Please choose a photo (JPG / PNG) or a PDF";
  if (file.size > MAX_BYTES) return "The file is larger than 10 MB";

  if (SERVER) {
    try {
      const f = new FormData();
      f.append("title", title);
      f.append("category", category);
      if (notes) f.append("notes", notes);
      f.append("file", file);
      await api("POST", "/api/admin/madarsa-documents", undefined, { form: f });
      await loadMadarsaDocs();
      return "";
    } catch (e) {
      return errorText(e);
    }
  }

  try {
    const d = await readDocument(file);
    const id = `md_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    await putFile(mdocKey(id), d.data);
    const rec: MDoc = { id, title, category, notes, name: d.name, type: d.type, size: d.size, addedAt: new Date().toISOString() };
    const list = [...readLocal(), rec];
    writeLocal(list);
    set({ docs: list });
    return "";
  } catch (e) {
    return e instanceof Error ? e.message : "Upload failed";
  }
}

/** Returns an error text, or "" when deleted. */
export async function removeMadarsaDoc(id: string): Promise<string> {
  if (SERVER) {
    try {
      await api("DELETE", `/api/admin/madarsa-documents/${encodeURIComponent(id)}`);
      await loadMadarsaDocs();
      return "";
    } catch (e) {
      return errorText(e);
    }
  }
  await delFile(mdocKey(id));
  const list = readLocal().filter((d) => d.id !== id);
  writeLocal(list);
  set({ docs: list });
  return "";
}
