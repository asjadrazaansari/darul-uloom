import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { ORG, PAYMENT } from "../content";
import { Badge, Btn, Panel, toast } from "./ui";

const SITE_URL = `https://${ORG.website}`;

function copyText(text: string, label: string) {
  navigator.clipboard
    ?.writeText(text)
    .then(() => toast(`${label} copied`))
    .catch(() => toast("Could not copy", "warn"));
}

function Row({ label, value, copy }: { label: string; value: string; copy?: boolean }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line py-3 first:border-t-0">
      <div className="min-w-0">
        <p className="text-[10.5px] uppercase tracking-[0.16em] text-muted">{label}</p>
        <p className="mt-0.5 break-all font-medium text-ink">{value}</p>
      </div>
      {copy && (
        <button
          type="button"
          onClick={() => copyText(value, label)}
          className="shrink-0 border border-line px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-muted transition hover:border-gold hover:text-ink"
        >
          Copy
        </button>
      )}
    </div>
  );
}

export default function AccountDetailsPage() {
  const qrBox = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const allDetails = [
    `Account Name: ${PAYMENT.accountName}`,
    `Bank: ${PAYMENT.bank}`,
    `Account No: ${PAYMENT.accountNo}`,
    `IFSC: ${PAYMENT.ifsc}`,
    `UPI ID: ${PAYMENT.upi}`,
    `Website: ${SITE_URL}`,
  ].join("\n");

  /** draws the website QR (SVG on screen) to a PNG and downloads it */
  const downloadSiteQr = () => {
    const svg = qrBox.current?.querySelector("svg");
    if (!svg) return;
    setBusy(true);
    const xml = new XMLSerializer().serializeToString(svg);
    const img = new Image();
    img.onload = () => {
      const size = 800;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");
      if (!ctx) return setBusy(false);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      const a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = "Aalahazrat-Society-Website-QR.png";
      a.click();
      setBusy(false);
    };
    img.onerror = () => {
      setBusy(false);
      toast("Could not save the QR image", "warn");
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <Panel
          title="Bank account details"
          sub={ORG.trust}
          action={
            <Btn variant="line" size="sm" onClick={() => copyText(allDetails, "Account details")}>
              Copy all
            </Btn>
          }
        >
          <Row label="Account name" value={PAYMENT.accountName} copy />
          <Row label="Bank" value={PAYMENT.bank} copy />
          <Row label="Account number" value={PAYMENT.accountNo} copy />
          <Row label="IFSC code" value={PAYMENT.ifsc} copy />
          <Row label="UPI ID" value={PAYMENT.upi} copy />
          <Row label="Website" value={SITE_URL} copy />
          <p className="mt-3 text-xs text-muted">These are the same details shown to donors on the public Donate page.</p>
        </Panel>
      </div>

      <div className="grid content-start gap-5 lg:col-span-2">
        <Panel title="Website QR code" sub="Scan to open the website">
          <div ref={qrBox} className="mx-auto w-full max-w-[220px] border border-line bg-white p-3">
            <QRCodeSVG value={SITE_URL} size={256} level="M" marginSize={0} className="h-auto w-full" />
          </div>
          <p className="mt-3 break-all text-center text-sm text-ink">{ORG.website}</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Btn size="sm" onClick={downloadSiteQr} disabled={busy}>
              {busy ? "Preparing…" : "Download QR"}
            </Btn>
            <Btn variant="line" size="sm" onClick={() => copyText(SITE_URL, "Website link")}>
              Copy link
            </Btn>
          </div>
        </Panel>

        <Panel title="Payment QR (UPI)" action={<Badge tone="sage">As on Donate page</Badge>}>
          <img src={PAYMENT.qr} alt="UPI QR code of the Trust" className="mx-auto aspect-square w-full max-w-[220px] border border-line bg-white" />
          <p className="mt-3 break-all text-center text-sm text-ink">{PAYMENT.upi}</p>
          <div className="mt-3 flex justify-center">
            <a
              href={PAYMENT.qr}
              download="Aalahazrat-Society-UPI-QR.png"
              className="border border-line px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-muted transition hover:border-gold hover:text-ink"
            >
              Save QR image
            </a>
          </div>
        </Panel>
      </div>
    </div>
  );
}
