import type { PageId } from "./content";

type Meta = { title: string; description: string };

/** Title (≈ under 60 characters) and description (≈ under 160) for every public page. */
export const PAGE_META: Record<PageId, Meta> = {
  home: {
    title: "Darul Uloom Razvia Lateefia Misbahul Uloom | Jalna",
    description:
      "Islamic seminary in Jalna, Maharashtra run by Aalahazrat Educational and Welfare Society. Nazra, Hifz and Alimiyat. Admissions open for 2026–27.",
  },
  about: {
    title: "About Us | Darul Uloom Razvia Lateefia Misbahul Uloom",
    description:
      "The story, emblems and mission of Darul Uloom Razvia Lateefia Misbahul Uloom and the Aalahazrat Educational and Welfare Society, Jalna.",
  },
  courses: {
    title: "Courses: Nazra, Hifz & Alimiyat | Darul Uloom Jalna",
    description:
      "Nazra Quran, Hifz e Quran, Qirat e Quran and Alimiyat — programmes of study at Darul Uloom Razvia Lateefia Misbahul Uloom, Jalna.",
  },
  admission: {
    title: "Admission 2026–27 | Darul Uloom Jalna",
    description:
      "Apply online for session 2026–27, upload your documents and receive an acknowledgement slip with an application number. Darul Uloom Razvia Lateefia Misbahul Uloom, Jalna.",
  },
  activities: {
    title: "Activities & Programmes | Darul Uloom Jalna",
    description:
      "Weekly Bazm-e-Talaba, Jalsa-e-Dastar Bandi, Urs-e-Aala Hazrat, Milad and welfare drives at Darul Uloom Razvia Lateefia Misbahul Uloom, Jalna.",
  },
  gallery: {
    title: "Gallery | Darul Uloom Razvia Lateefia Misbahul Uloom",
    description: "Photos of worship, learning and service at Darul Uloom Razvia Lateefia Misbahul Uloom, Jalna.",
  },
  donate: {
    title: "Donate: Zakat, Sadqa & Lillah | Darul Uloom Jalna",
    description:
      "Support Islamic education and welfare in Jalna through Zakat, Sadqa and Lillah. Make a pledge and get a reference slip from Aalahazrat Educational and Welfare Society.",
  },
  sadqa: {
    title: "Request a Sadqa Box | Darul Uloom Jalna",
    description:
      "Keep a Sadqa Box at your home, shop or masjid and give a little every day. Request one from Aalahazrat Educational and Welfare Society, Jalna.",
  },
  dawat: {
    title: "Request a Dawat | Darul Uloom Jalna",
    description:
      "Invite students of Darul Uloom Razvia Lateefia Misbahul Uloom, Jalna for Fatiha, Quran Khwani, Milad or Khatm-e-Quran. Send a dawat request and the office will call you.",
  },
  contact: {
    title: "Contact & Location | Darul Uloom Jalna",
    description:
      "Gut No. 196, Noori Colony, Kharpudi Road, Jalna – 431203, Maharashtra. Write to Darul Uloom Razvia Lateefia Misbahul Uloom for admission, support and visits.",
  },
};

function setMeta(attr: "name" | "property", id: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${id}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, id);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

function setCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", "canonical");
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

/** Updates title, description, social-share tags, canonical URL and the robots rule for the page being shown. */
export function applySeo(page: PageId, noindex = false) {
  const m = PAGE_META[page];
  document.title = m.title;
  setMeta("name", "description", m.description);
  setMeta("property", "og:title", m.title);
  setMeta("property", "og:description", m.description);
  setMeta("name", "twitter:title", m.title);
  setMeta("name", "twitter:description", m.description);
  setMeta("name", "robots", noindex ? "noindex,nofollow" : "index,follow,max-image-preview:large");
  const origin = window.location.origin && window.location.origin !== "null" ? window.location.origin : "";
  if (origin) setCanonical(`${origin}${window.location.pathname}${page === "home" ? "" : `#/${page}`}`);
}

/** Staff portal and personal status pages must never appear in search results. */
export function applyNoIndex() {
  setMeta("name", "robots", "noindex,nofollow");
}
