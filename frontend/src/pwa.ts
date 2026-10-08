import { useEffect } from "react";

export type AppKind = "site" | "admin" | "teacher";

const COLORS: Record<AppKind, string> = { site: "#f7f2e8", admin: "#f7f2e8", teacher: "#f7f2e8" };

/** Registers the service worker (needs HTTPS or localhost). Production builds only. */
export function registerSW() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((e) => console.warn("[sw] registration failed", e));
  });
}

/**
 * The website, #admin and #teacher each point to their own manifest,
 * so each address installs as a separate app with its own start page.
 */
export function useManifest(kind: AppKind) {
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    const href = `/manifest-${kind}.webmanifest`;
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLORS[kind]);
  }, [kind]);
}
