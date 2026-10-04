import { useEffect, useMemo, useState } from "react";
import { fmtSize } from "../admission/data";
import { Field } from "../forms/ui";
import { SERVER } from "../api/client";
import { fmtD, type PageProps } from "./db";
import { MDOC_CATEGORIES, addMadarsaDoc, loadMadarsaDocs, mdocKey, removeMadarsaDoc, useMadarsaDocs, type MDoc } from "./madarsaDocs";
import { Badge, Btn, Empty, Modal, Panel, SearchBox, TableWrap, td, th, toast } from "./ui";
import { FileViewer } from "./viewer";

function AddModal({ onClose }: { onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState(MDOC_CATEGORIES[0]);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const save = async () => {
    if (!title.trim()) return setErr("Please enter a document name");
    if (!file) return setErr("Please choose a file");
    setBusy(true);
    setErr("");
    const e = await addMadarsaDoc({ title: title.trim(), category, notes: notes.trim(), file });
    setBusy(false);
    if (e) return setErr(e);
    toast("Document added");
    onClose();
  };

  return (
    <Modal
      title="Add document"
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>
            Cancel
          </Btn>
          <Btn onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save document"}
          </Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Document name" required className="sm:col-span-2">
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Electricity Bill — April 2026" maxLength={150} autoFocus />
        </Field>
        <Field label="Category">
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            {MDOC_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="File (photo or PDF)" required>
          <input type="file" accept="image/*,application/pdf" className="field" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </Field>
        <Field label="Note (optional)" className="sm:col-span-2">
          <input className="field" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} placeholder="Anything worth remembering — valid till, reference no. …" />
        </Field>
      </div>
      <p className="mt-3 text-xs text-muted">Up to 10 MB. Only the admin can see this document.</p>
      {err && <p className="mt-3 text-sm text-[#9a5a3a]">{err}</p>}
    </Modal>
  );
}

export default function MadarsaDocs({ autoAdd }: PageProps) {
  const { docs, loaded, error } = useMadarsaDocs();
  const [adding, setAdding] = useState(!!autoAdd);
  const [view, setView] = useState<MDoc | null>(null);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");

  useEffect(() => {
    void loadMadarsaDocs();
  }, []);

  const cats = useMemo(() => Array.from(new Set([...MDOC_CATEGORIES.filter((c) => docs.some((d) => d.category === c)), ...docs.map((d) => d.category)])), [docs]);

  const list = docs.filter((d) => {
    if (cat !== "all" && d.category !== cat) return false;
    const t = q.trim().toLowerCase();
    return !t || `${d.title} ${d.category} ${d.notes} ${d.name}`.toLowerCase().includes(t);
  });

  const remove = async (d: MDoc) => {
    if (!window.confirm(`Delete "${d.title}"? This cannot be undone.`)) return;
    const e = await removeMadarsaDoc(d.id);
    toast(e || "Document deleted", e ? "warn" : "ok");
  };

  return (
    <div className="space-y-5">
      <Panel
        title="Madarsa Documents"
        sub="Registration, PAN, tax receipts, bills — visible to the admin only"
        flush
        action={<Btn onClick={() => setAdding(true)}>+ Add document</Btn>}
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <SearchBox value={q} onChange={setQ} placeholder="Search documents…" />
          <select className="field !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">All categories</option>
            {cats.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <span className="ml-auto text-xs text-muted">
            {list.length} of {docs.length} document{docs.length === 1 ? "" : "s"}
          </span>
        </div>

        {!loaded ? (
          <p className="px-6 py-12 text-center text-sm text-muted">Loading…</p>
        ) : error ? (
          <Empty
            text={error}
            action={
              <Btn variant="line" onClick={() => void loadMadarsaDocs()}>
                Try again
              </Btn>
            }
          />
        ) : docs.length === 0 ? (
          <Empty text="No documents yet. Use “Add document” to upload the first one." />
        ) : list.length === 0 ? (
          <Empty text="No document matches your search." />
        ) : (
          <TableWrap min={720}>
            <thead>
              <tr>
                <th className={th}>Document</th>
                <th className={th}>Category</th>
                <th className={th}>File</th>
                <th className={th}>Added</th>
                <th className={`${th} text-right`}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id}>
                  <td className={td}>
                    <p className="font-medium">{d.title}</p>
                    {d.notes && <p className="mt-0.5 text-xs text-muted">{d.notes}</p>}
                  </td>
                  <td className={td}>
                    <Badge tone="sage">{d.category}</Badge>
                  </td>
                  <td className={td}>
                    <p className="max-w-[220px] truncate text-xs text-muted">{d.name}</p>
                    <p className="text-xs text-muted">{fmtSize(d.size)}</p>
                  </td>
                  <td className={`${td} whitespace-nowrap text-muted`}>{fmtD(d.addedAt)}</td>
                  <td className={`${td} text-right`}>
                    <div className="flex justify-end gap-2">
                      <Btn size="sm" variant="line" onClick={() => setView(d)}>
                        View
                      </Btn>
                      <Btn size="sm" variant="ghost" onClick={() => void remove(d)}>
                        Delete
                      </Btn>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      {!SERVER && (
        <p className="text-xs leading-6 text-muted">Demo mode: these documents are stored only in this browser. Connect the backend to keep them on the server.</p>
      )}

      {adding && <AddModal onClose={() => setAdding(false)} />}
      {view && <FileViewer fileKey={mdocKey(view.id)} name={view.name} type={view.type} onClose={() => setView(null)} />}
    </div>
  );
}
