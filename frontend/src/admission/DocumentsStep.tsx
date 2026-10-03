import { useState, type ChangeEvent } from "react";
import { DOCUMENTS, DOC_RULE_NOTE } from "../content";
import {
  EITHER_DOCS,
  PARENT_PHOTO,
  docRequired,
  docTagFor,
  fmtSize,
  hasDoc,
  readDocument,
  type DocFile,
  type Draft,
} from "./data";

type Props = {
  d: Draft;
  errors: Record<string, string>;
  onSet: (name: string, file: DocFile) => void;
  onRemove: (name: string) => void;
  onGoPhoto: () => void;
};

function Thumb({ file }: { file: DocFile | { data: string; type: string } }) {
  if (file.type === "application/pdf") {
    return (
      <div className="grid h-full w-full place-items-center bg-[#f3e7cf] text-[#8a6a3b]">
        <span className="text-center">
          <span className="block text-lg font-bold">PDF</span>
          <span className="block text-[9px] uppercase tracking-[0.14em]">Document</span>
        </span>
      </div>
    );
  }
  return <img src={file.data} alt="" className="h-full w-full object-cover" />;
}

export default function DocumentsStep({ d, errors, onSet, onRemove, onGoPhoto }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, string>>({});

  const pick = async (name: string, e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setBusy(name);
    setLocal((x) => ({ ...x, [name]: "" }));
    try {
      const doc = await readDocument(f);
      onSet(name, doc);
    } catch (err) {
      setLocal((x) => ({ ...x, [name]: err instanceof Error ? err.message : "Could not upload this file" }));
    } finally {
      setBusy(null);
    }
  };

  const eitherDone = EITHER_DOCS.some((n) => hasDoc(d, n));
  const required = DOCUMENTS.filter((n) => docRequired(d, n));
  const doneRequired = required.filter((n) => hasDoc(d, n)).length;
  const total = required.length + 1; // + the address-proof pair
  const done = doneRequired + (eitherDone ? 1 : 0);

  const row = (name: string) => {
    const isPhoto = name === "Student Photograph";
    const file: DocFile | undefined = d.documents[name];
    const uploaded = hasDoc(d, name);
    const tag = docTagFor(d, name);
    const err = errors[`doc.${name}`] || local[name];
    const isEither = EITHER_DOCS.includes(name);
    const isRequired = docRequired(d, name) || isEither;

    return (
      <li
        key={name}
        className={`border bg-paper p-4 transition ${
          uploaded ? "border-sage bg-sage/5" : err ? "border-clay" : "border-line hover:border-gold"
        }`}
      >
        <div className="flex gap-4">
          <div className="h-[72px] w-[72px] shrink-0 overflow-hidden border border-line bg-cream">
            {isPhoto && d.student.photo ? (
              <Thumb file={{ data: d.student.photo, type: "image/jpeg" }} />
            ) : file ? (
              <Thumb file={file} />
            ) : (
              <div className="grid h-full place-items-center text-2xl text-gold">+</div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-ink">{name}</p>
              <span
                className={`px-2 py-0.5 text-[9px] uppercase tracking-[0.16em] ${
                  tag === "Required" || tag === "Father or Mother"
                    ? "bg-gold/25 text-[#8a6a3b]"
                    : tag === "Any one"
                      ? "bg-sage/15 text-sage-deep"
                      : "bg-linen text-muted"
                }`}
              >
                {tag}
              </span>
            </div>
            {uploaded ? (
              <p className="mt-1 truncate text-xs text-sage-deep">
                ✓ {isPhoto ? "Uploaded in Step 1" : file?.name} {file && !isPhoto ? `· ${fmtSize(file.size)}` : ""}
              </p>
            ) : (
              <p className="mt-1 text-xs text-muted">
                {isPhoto
                  ? "Upload the photograph in Step 1"
                  : name === PARENT_PHOTO
                    ? "Photo of Father or Mother — any one"
                    : isRequired
                      ? "Not uploaded yet"
                      : "Optional"}
              </p>
            )}
            {err && <p data-error className="mt-1 text-xs text-clay">{err}</p>}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isPhoto ? (
                <button
                  type="button"
                  onClick={onGoPhoto}
                  className="border border-line px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-muted transition hover:border-gold"
                >
                  {uploaded ? "Change in Step 1" : "Go to Step 1"}
                </button>
              ) : (
                <>
                  <label
                    className={`cursor-pointer px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-paper transition ${
                      busy === name ? "bg-muted" : "bg-sage hover:bg-sage-deep"
                    }`}
                  >
                    {busy === name ? "Uploading…" : uploaded ? "Replace" : "Upload"}
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      disabled={busy === name}
                      onChange={(e) => pick(name, e)}
                    />
                  </label>
                  {uploaded && (
                    <button
                      type="button"
                      onClick={() => onRemove(name)}
                      className="text-[10px] uppercase tracking-[0.18em] text-clay"
                    >
                      Remove
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </li>
    );
  };

  const standard = DOCUMENTS.filter((n) => !EITHER_DOCS.includes(n));

  return (
    <div>
      <p className="text-sm leading-7 text-muted">{DOC_RULE_NOTE}</p>
      <p className="mt-1 text-xs leading-6 text-muted">
        Accepted: JPG / PNG photo or PDF (PDF up to 1.5 MB). Originals will be verified at the office.
      </p>

      <ul className="mt-6 grid gap-3 md:grid-cols-2">{standard.map(row)}</ul>

      {/* address proof pair */}
      <div
        className={`mt-6 border p-4 transition sm:p-5 ${
          eitherDone ? "border-sage bg-sage/5" : errors["doc.either"] ? "border-clay" : "border-gold"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display text-xl text-sage-deep">Address Proof — Any One</p>
            <p className="text-xs text-muted">Upload either the Ration Card or the Electricity Bill. The other is optional.</p>
          </div>
          <span
            className={`px-3 py-1 text-[10px] uppercase tracking-[0.18em] ${
              eitherDone ? "bg-sage text-paper" : "bg-gold/25 text-[#8a6a3b]"
            }`}
          >
            {eitherDone ? "Done" : "One needed"}
          </span>
        </div>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">{EITHER_DOCS.map(row)}</ul>
        {errors["doc.either"] && <p data-error className="mt-3 text-xs text-clay">{errors["doc.either"]}</p>}
      </div>

      <div className="mt-6 h-1 w-full bg-linen">
        <div className="h-full bg-gold transition-all duration-500" style={{ width: `${(done / total) * 100}%` }} />
      </div>
      <p className="mt-2 text-xs text-muted">
        {done} of {total} required items uploaded.
      </p>
    </div>
  );
}
