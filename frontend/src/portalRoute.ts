/**
 * Which staff portal (if any) does the current address open?
 *
 * All of these work, so the Admin / Teacher links no longer need to be shown on the public website:
 *   admin.yourdomain.in      teacher.yourdomain.in      (sub-domains)
 *   yourdomain.in/admin      yourdomain.in/teacher      (paths)
 *   yourdomain.in/#admin     yourdomain.in/#teacher     (hash, also used for local testing)
 */
export type PortalMode = "admin" | "teacher";

export function portalFromLocation(): PortalMode | null {
  const { hostname, pathname, hash } = window.location;

  const sub = hostname.split(".")[0].toLowerCase();
  if (hostname.includes(".") && (sub === "admin" || sub === "teacher")) return sub;

  const seg = pathname.split("/").filter(Boolean)[0]?.toLowerCase();
  if (seg === "admin" || seg === "teacher") return seg;

  const h = hash.toLowerCase();
  if (h.startsWith("#admin")) return "admin";
  if (h.startsWith("#teacher")) return "teacher";
  return null;
}

/** "Back to website": sub-domain → main domain, path → "/", hash → clear the hash. */
export function leavePortal() {
  const { hostname, pathname, protocol, port } = window.location;
  const sub = hostname.split(".")[0].toLowerCase();
  if (hostname.includes(".") && (sub === "admin" || sub === "teacher")) {
    const root = hostname.split(".").slice(1).join(".");
    window.location.assign(`${protocol}//${root}${port ? `:${port}` : ""}/`);
    return;
  }
  if (/^\/(admin|teacher)(\/|$)/i.test(pathname)) {
    window.location.assign("/");
    return;
  }
  window.location.hash = "";
}
