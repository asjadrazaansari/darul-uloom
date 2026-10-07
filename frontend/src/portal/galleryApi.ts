import { SERVER, api, errorText } from "../api/client";
import { useSyncExternalStore } from "react";

/** Website gallery pictures (admin). The pictures are saved on Cloudinary by the backend. */
export type GalleryPic = { id: string; title: string; category: string; url: string; addedAt: string };

export const GALLERY_CATEGORIES = ["Campus", "Facilities", "Construction", "Events", "Students", "Masjid", "Heritage", "Quran", "Welfare", "Other"];

type State = { pics: GalleryPic[]; loaded: boolean; error: string };
let state: State = { pics: [], loaded: false, error: "" };
const subs = new Set<() => void>();
const set = (n: Partial<State>) => {
  state = { ...state, ...n };
  subs.forEach((f) => f());
};
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
export const useGalleryPics = (): State => useSyncExternalStore(subscribe, () => state);

type Row = { id: number; title: string; category: string; url: string; addedAt?: string };
const fromRow = (r: Row): GalleryPic => ({ id: String(r.id), title: r.title, category: r.category, url: r.url, addedAt: r.addedAt ?? "" });

export async function loadGalleryPics(): Promise<void> {
  if (!SERVER) {
    set({ loaded: true, error: "" });
    return;
  }
  try {
    const list = await api<Row[]>("GET", "/api/admin/gallery");
    set({ pics: list.map(fromRow), loaded: true, error: "" });
  } catch (e) {
    set({ loaded: true, error: errorText(e) });
  }
}

/** Returns an error text, or "" when saved. */
export async function addGalleryPic(input: { title: string; category: string; file: File }): Promise<string> {
  const { title, category, file } = input;
  if (!file.type.startsWith("image/")) return "Please choose a picture (JPG / PNG / WEBP)";
  if (file.size > 10 * 1024 * 1024) return "The picture is larger than 10 MB";
  try {
    const f = new FormData();
    f.append("title", title);
    f.append("category", category);
    f.append("file", file);
    await api("POST", "/api/admin/gallery", undefined, { form: f });
    await loadGalleryPics();
    return "";
  } catch (e) {
    return errorText(e);
  }
}

export async function updateGalleryPic(id: string, title: string, category: string): Promise<string> {
  try {
    await api("PUT", `/api/admin/gallery/${encodeURIComponent(id)}`, { title, category });
    await loadGalleryPics();
    return "";
  } catch (e) {
    return errorText(e);
  }
}

export async function removeGalleryPic(id: string): Promise<string> {
  try {
    await api("DELETE", `/api/admin/gallery/${encodeURIComponent(id)}`);
    await loadGalleryPics();
    return "";
  } catch (e) {
    return errorText(e);
  }
}
