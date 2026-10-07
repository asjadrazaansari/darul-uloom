import { useCallback, useEffect, useState, type ChangeEvent } from "react";
import { SERVER } from "../api/client";
import { fmtSize, readDocument } from "../admission/data";
import { Field } from "../forms/ui";
import { fmtD, useDb, type DocMeta, type Student } from "./db";
import { STUDENT_DOC_LABELS, addStudentDoc, loadStudentDocs, removeStudentDoc, studentDocKey } from "./studentDocStore";
import { Btn, toast } from "./ui";
import { FileViewer } from "./viewer";

/** "Documents" block inside the Edit-student form. Files are saved the moment they are uploaded. */
export default function StudentDocs({ student, who }: { student: Student; who: string }) {
  const s = useDb();
  const [label, setLabel] = useState(STUDENT_DOC_LABELS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [remote, setRemote] = useState<DocMeta[]>([]);
  const [loading, setLoading] = useState(SERVER);
  const [view, setView] = useState<DocMeta | null>(null);

  const reload = useCallback(async () => {
    if (!SERVER) return;
    try {
      setRemote(await loadStudentDocs(student));
      setErr("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load the documents");
    }
    setLoading(false);
  }, [student]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const docs: DocMeta[] = SERVER ? remote : (s.students.find((x) => x.id === student.id)?.docs ?? []);

  const upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr("");
    try {
      const doc = await readDocument(file);
      const bad = await addStudentDoc(student, label, doc, who);
      if (bad) setErr(bad);
      else {
        toast(`${label} uploaded`);
        await reload();
      }
    } catch (x) {
      setErr(x instanceof Error ? x.message : "Upload failed");
    }
    setBusy(false);
  };

  const remove = async (d: DocMeta) => {
    if (!window.confirm(`Delete ${d.label}?`)) return;
    const bad = await removeStudentDoc(student, d, who);
    if (bad) setErr(bad);
    else await reload();
  };

  return (
    <div className="sm:col-span-2 border-t border-line pt-5">
      <p className="eyebrow">Documents</p>
      <p className="mt-1 text-sm text-muted">
        Upload a photo (JPG / PNG) or PDF up to 1.5 MB. Each file is saved as soon as it is uploaded — no need to press “Save student”.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-3 border border-line bg-cream/60 p-4">
        <Field label="Document type" className="min-w-[220px] flex-1">
          <select className="field" value={label} onChange={(e) => setLabel(e.target.value)}>
            {STUDENT_DOC_LABELS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </Field>
        <label className={`cursor-pointer px-5 py-3 text-[11px] uppercase tracking-[0.18em] text-paper transition ${busy ? "bg-muted" : "bg-sage hover:bg-sage-deep"}`}>
          {busy ? "Uploading…" : "Upload file"}
          <input type="file" accept="image/*,application/pdf" className="hidden" disabled={busy} onChange={upload} />
        </label>
      </div>
      {err && <p className="mt-3 text-sm text-[#9a5a3a]">{err}</p>}
      {loading ? (
        <p className="mt-4 text-sm text-muted">Loading documents…</p>
      ) : docs.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No documents uploaded yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border border-line">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-ink">{d.label}</p>
                <p className="truncate text-xs text-muted">
                  {d.name} · {fmtSize(d.size)}
                  {d.addedAt ? ` · ${fmtD(d.addedAt.slice(0, 10))}` : ""}
                </p>
              </div>
              <Btn size="sm" variant="line" onClick={() => setView(d)}>
                View
              </Btn>
              <Btn size="sm" variant="ghost" onClick={() => void remove(d)}>
                Delete
              </Btn>
            </li>
          ))}
        </ul>
      )}
      {view && <FileViewer fileKey={studentDocKey(student.id, view.id)} name={view.name} type={view.type} onClose={() => setView(null)} />}
    </div>
  );
}
