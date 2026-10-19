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
 * The website, /admin and /teacher each point to their own manifest, icon and name,
 * so each installs as a separate app (index.html already picks the right one before load; this keeps it right after in-page navigation).
 * Sub-domains (admin.domain.in) use the "-host" manifests, whose scope is the whole sub-domain.
 */
export function useManifest(kind: AppKind) {
  useEffect(() => {
    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    const sub = window.location.hostname.split(".")[0].toLowerCase();
    const onSubdomain = window.location.hostname.includes(".") && sub === kind;
    const href = `/manifest-${kind}${onSubdomain ? "-host" : ""}.webmanifest`;
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLORS[kind]);
  }, [kind]);
}
