import { useEffect, useState } from "react";
import {
  PARENT_TERMS,
  PARENT_TERMS_TITLE_UR,
  PARENT_TERMS_UR,
  PARENT_TERMS_HI,
  PARENT_TERMS_TITLE_EN,
  STUDENT_TERMS_TITLE_EN,
  PARENT_TERMS_TITLE_HI,
  STUDENT_TERMS,
  STUDENT_TERMS_HI,
  STUDENT_TERMS_TITLE_HI,
  STUDENT_TERMS_TITLE_UR,
  STUDENT_TERMS_UR,
} from "../content";

export type TermsLang = "en" | "ur" | "hi";

const KEY = "du_terms_lang";
const EVENT = "du-terms-lang";

export function getTermsLang(): TermsLang {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "en" || v === "ur" || v === "hi") return v;
  } catch {
    /* storage unavailable */
  }
  return "en";
}

export function setTermsLang(v: TermsLang) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Shared language choice for the declarations (form and acknowledgement slip stay in sync). */
export function useTermsLang(): [TermsLang, (v: TermsLang) => void] {
  const [lang, setLang] = useState<TermsLang>(getTermsLang);
  useEffect(() => {
    const on = () => setLang(getTermsLang());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  return [lang, setTermsLang];
}

export const TERMS_BY_WHO = {
  student: { en: STUDENT_TERMS, titleEn: STUDENT_TERMS_TITLE_EN, ur: STUDENT_TERMS_UR, titleUr: STUDENT_TERMS_TITLE_UR, hi: STUDENT_TERMS_HI, titleHi: STUDENT_TERMS_TITLE_HI },
  parent: { en: PARENT_TERMS, titleEn: PARENT_TERMS_TITLE_EN, ur: PARENT_TERMS_UR, titleUr: PARENT_TERMS_TITLE_UR, hi: PARENT_TERMS_HI, titleHi: PARENT_TERMS_TITLE_HI },
} as const;

const OPTIONS: { id: TermsLang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "ur", label: "اردو" },
  { id: "hi", label: "हिन्दी" },
];

export function TermsLangPicker({ lang, onChange }: { lang: TermsLang; onChange: (v: TermsLang) => void }) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <span className="text-[10px] uppercase tracking-[0.18em] text-muted">Terms language</span>
      <div className="inline-flex border border-line bg-paper" role="group" aria-label="Terms language">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => onChange(o.id)}
            aria-pressed={lang === o.id}
            className={`px-4 py-2 text-[12px] transition ${o.id === "ur" ? "urdu" : ""} ${
              lang === o.id ? "bg-sage text-paper" : "text-muted hover:bg-cream"
            }`}
            style={o.id === "ur" ? { lineHeight: 1.4 } : undefined}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The numbered terms in the chosen language (English, Urdu or Hindi). */
export function TermsBody({
  who,
  lang,
  olClass,
  urClass = "",
}: {
  who: "student" | "parent";
  lang: TermsLang;
  olClass: string;
  urClass?: string;
}) {
  const t = TERMS_BY_WHO[who];
  if (lang === "hi") {
    return (
      <div lang="hi" style={{ fontFamily: '"Noto Sans Devanagari", "Nirmala UI", sans-serif' }}>
        <p className="font-semibold text-sage-deep">{t.titleHi}</p>
        <ol className={olClass}>
          {t.hi.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </div>
    );
  }
  return (
    <>
      {lang === "en" && (
        <div lang="en">
          <p className="font-semibold text-sage-deep">{t.titleEn}</p>
          <ol className={olClass}>
            {t.en.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>
      )}
      {lang === "ur" && (
        <div dir="rtl" lang="ur">
          <p className="urdu terms-ur font-semibold text-sage-deep" style={{ lineHeight: 1.85 }}>
            {t.titleUr}
          </p>
          <ol className={`${olClass} urdu terms-ur ${urClass}`} style={{ lineHeight: 1.9 }}>
            {t.ur.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>
      )}
    </>
  );
}
