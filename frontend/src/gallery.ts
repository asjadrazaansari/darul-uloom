import { useEffect, useState } from "react";
import { fetchGallery, type GalleryPic } from "./api/public";
import { SERVER } from "./api/client";
import { GALLERY } from "./content";

/** Cloudinary: ask for a web-sized, automatically compressed version of the picture. */
export const cloudThumb = (url: string, w = 1400): string => url.replace("/upload/", `/upload/f_auto,q_auto,w_${w}/`);

export type GalleryItem = { src: string; title: string; cat: string };

let cache: GalleryPic[] | null = null;
let pending: Promise<GalleryPic[]> | null = null;

const load = (): Promise<GalleryPic[]> => {
  if (cache) return Promise.resolve(cache);
  pending ??= fetchGallery()
    .then((l) => (cache = Array.isArray(l) ? l : []))
    .catch(() => [] as GalleryPic[])
    .finally(() => {
      pending = null;
    });
  return pending;
};

/** Pictures added in the admin portal (newest first) followed by the built-in ones. */
export function useGalleryItems(): GalleryItem[] {
  const [pics, setPics] = useState<GalleryPic[]>(cache ?? []);
  useEffect(() => {
    if (!SERVER) return;
    let alive = true;
    void load().then((l) => alive && setPics(l));
    return () => {
      alive = false;
    };
  }, []);
  const fromCloud = pics.map((p) => ({ src: cloudThumb(p.url), title: p.title, cat: p.category }));
  // built-in pictures are uploaded to Cloudinary by the server; show the bundled copy only until/unless that copy exists
  const have = new Set(fromCloud.map((g) => g.title.trim().toLowerCase()));
  return [...fromCloud, ...GALLERY.filter((g) => !have.has(g.title.trim().toLowerCase()))];
}
