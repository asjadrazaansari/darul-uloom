import { useEffect, useMemo, useState } from "react";
import { SERVER } from "../api/client";
import { cloudThumb } from "../gallery";
import { Field } from "../forms/ui";
import { fmtD, type PageProps } from "./db";
import { GALLERY_CATEGORIES, addGalleryPic, loadGalleryPics, removeGalleryPic, updateGalleryPic, useGalleryPics, type GalleryPic } from "./galleryApi";
import { Btn, Empty, Modal, Panel, toast } from "./ui";

function PicModal({ pic, onClose }: { pic: GalleryPic | null; onClose: () => void }) {
  const [title, setTitle] = useState(pic?.title ?? "");
  const [category, setCategory] = useState(pic?.category ?? GALLERY_CATEGORIES[0]);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const save = async () => {
    if (!title.trim()) return setErr("Please enter a title");
    if (!pic && !file) return setErr("Please choose a picture");
    setBusy(true);
    setErr("");
    const e = pic ? await updateGalleryPic(pic.id, title.trim(), category) : await addGalleryPic({ title: title.trim(), category, file: file as File });
    setBusy(false);
    if (e) return setErr(e);
    toast(pic ? "Picture updated" : "Picture added to the website gallery");
    onClose();
  };

  return (
    <Modal
      title={pic ? "Edit picture" : "Add picture"}
      onClose={onClose}
      footer={
        <>
          <Btn variant="line" onClick={onClose}>Cancel</Btn>
          <Btn onClick={save} disabled={busy}>{busy ? "Saving…" : pic ? "Save" : "Upload picture"}</Btn>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" required className="sm:col-span-2">
          <input className="field" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="e.g. Annual Jalsa 2026" autoFocus />
        </Field>
        <Field label="Category" className={pic ? "sm:col-span-2" : ""}>
          <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
            {[...GALLERY_CATEGORIES, ...(GALLERY_CATEGORIES.includes(category) ? [] : [category])].map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        {!pic && (
          <Field label="Picture" required>
            <input type="file" accept="image/jpeg,image/png,image/webp" className="field" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </Field>
        )}
        {preview && <img src={preview} alt="" className="sm:col-span-2 max-h-56 w-full border border-line object-contain" />}
        {pic && <img src={cloudThumb(pic.url, 800)} alt="" className="sm:col-span-2 max-h-56 w-full border border-line object-contain" />}
      </div>
      <p className="mt-3 text-xs text-muted">JPG / PNG / WEBP up to 10 MB. The picture is saved on Cloudinary and shows on the website Gallery page straight away.</p>
      {err && <p className="mt-3 text-sm text-[#9a5a3a]">{err}</p>}
    </Modal>
  );
}

export default function GalleryAdmin({ autoAdd }: PageProps) {
  const { pics, loaded, error } = useGalleryPics();
  const [edit, setEdit] = useState<GalleryPic | null | "new">(autoAdd ? "new" : null);
  const [cat, setCat] = useState("all");

  useEffect(() => {
    void loadGalleryPics();
  }, []);

  const cats = useMemo(() => Array.from(new Set(pics.map((p) => p.category))), [pics]);
  const list = cat === "all" ? pics : pics.filter((p) => p.category === cat);

  const remove = async (p: GalleryPic) => {
    if (!window.confirm(`Delete "${p.title}" from the website gallery? This cannot be undone.`)) return;
    const e = await removeGalleryPic(p.id);
    toast(e || "Picture deleted", e ? "warn" : "ok");
  };

  if (!SERVER) {
    return (
      <Panel title="Website Gallery" sub="Pictures shown on the public Gallery page">
        <Empty text="Gallery upload needs the backend (Cloudinary). Connect the server and set the CLOUDINARY_* variables to add pictures." />
      </Panel>
    );
  }

  return (
    <div className="space-y-5">
      <Panel
        title="Website Gallery"
        sub="Pictures shown on the public Gallery page and the home page — saved on Cloudinary"
        flush
        action={<Btn onClick={() => setEdit("new")}>+ Add picture</Btn>}
      >
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
          <select className="field !w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="all">All categories</option>
            {cats.map((c) => <option key={c}>{c}</option>)}
          </select>
          <span className="ml-auto text-xs text-muted">{list.length} of {pics.length} picture{pics.length === 1 ? "" : "s"}</span>
        </div>
        {!loaded ? (
          <p className="px-6 py-12 text-center text-sm text-muted">Loading…</p>
        ) : error ? (
          <Empty text={error} action={<Btn variant="line" onClick={() => void loadGalleryPics()}>Try again</Btn>} />
        ) : pics.length === 0 ? (
          <Empty text="No pictures added yet. Use “Add picture” — it appears on the website Gallery (before the built-in pictures)." />
        ) : (
          <ul className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.map((p) => (
              <li key={p.id} className="overflow-hidden border border-line bg-paper">
                <img src={cloudThumb(p.url, 500)} alt={p.title} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <div className="p-3">
                  <p className="truncate text-sm font-medium text-ink">{p.title}</p>
                  <p className="text-xs text-muted">{p.category}{p.addedAt ? ` · ${fmtD(p.addedAt.slice(0, 10))}` : ""}</p>
                  <div className="mt-3 flex gap-2">
                    <Btn size="sm" variant="line" onClick={() => setEdit(p)}>Edit</Btn>
                    <Btn size="sm" variant="ghost" onClick={() => void remove(p)}>Delete</Btn>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {edit && <PicModal pic={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </div>
  );
}
