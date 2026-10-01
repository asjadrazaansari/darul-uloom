import { useEffect, useState } from "react";
import { dataUrlToBlobUrl, getFile } from "./files";
import { Btn, Modal } from "./ui";

export function FileViewer({
  fileKey,
  data,
  name,
  type,
  onClose,
}: {
  fileKey?: string;
  data?: string;
  name: string;
  type: string;
  onClose: () => void;
}) {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<"load" | "ok" | "none">("load");

  useEffect(() => {
    let alive = true;
    let made = "";
    (async () => {
      const d = data ?? (fileKey ? await getFile(fileKey) : null);
      if (!alive) return;
      if (!d) {
        setState("none");
        return;
      }
      made = dataUrlToBlobUrl(d);
      setUrl(made);
      setState("ok");
    })();
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [fileKey, data]);

  const isPdf = type === "application/pdf" || /\.pdf$/i.test(name);

  return (
    <Modal
      title={name}
      wide
      onClose={onClose}
      footer={
        <>
          {state === "ok" && (
            <a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center border border-line px-5 py-2.5 text-[11px] uppercase tracking-[0.18em] text-muted hover:border-gold">
              Open in new tab
            </a>
          )}
          <Btn onClick={onClose}>Close</Btn>
        </>
      }
    >
      {state === "load" && <p className="py-10 text-center text-sm text-muted">Loading…</p>}
      {state === "none" && (
        <p className="py-10 text-center text-sm leading-7 text-muted">
          The file preview is not available on this device. (Only the file name was stored, or it was submitted from another browser.)
        </p>
      )}
      {state === "ok" && (isPdf ? (
        <iframe title={name} src={url} className="h-[70vh] w-full border border-line bg-paper" />
      ) : (
        <img src={url} alt={name} className="mx-auto max-h-[70vh] w-auto max-w-full border border-line object-contain" />
      ))}
    </Modal>
  );
}
