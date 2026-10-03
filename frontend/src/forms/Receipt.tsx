import type { ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Logo } from "../logos";
import {
  DONATE_NOTICE,
  DONATE_NOTICE_SUB,
  ORG,
  PAYMENT,
  SADQA_NOTICE,
  SADQA_NOTICE_SUB,
  SADQA_STEPS,
} from "../content";
import { inr, stampDate, stampTime, type DonationRecord, type SadqaRequest } from "./store";

function Head({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3 bg-sage-deep px-4 py-2.5 text-paper">
      <span className="grid h-6 w-6 place-items-center bg-paper/15 text-[11px] font-semibold">{n}</span>
      <h4 className="text-[13px] font-semibold tracking-[0.05em]">{title}</h4>
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <table className="w-full border-collapse text-[12.5px]">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k} className="border-b border-line last:border-b-0">
            <td className="w-[42%] bg-cream/70 px-3 py-1.5 align-top text-muted">{k}</td>
            <td className="px-3 py-1.5 align-top font-medium text-ink">{v || "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Shell({
  title,
  urdu,
  meta,
  status,
  qrValue,
  qrCaption,
  refNo,
  notice,
  noticeSub,
  children,
}: {
  title: string;
  urdu: string;
  meta: [string, string][];
  status: string;
  qrValue: string;
  qrCaption: string;
  refNo: string;
  notice: string;
  noticeSub: string;
  children: ReactNode;
}) {
  return (
    <article className="relative mx-auto w-full max-w-[940px] overflow-hidden border border-line bg-paper text-ink shadow-[0_30px_80px_rgba(74,69,60,0.08)] print:max-w-none print:border-0 print:shadow-none">
      <div className="pattern-veil pointer-events-none absolute inset-0" />
      <div className="relative p-4 sm:p-6 md:p-8 print:p-1">
        <header className="flex items-center gap-3 border-b border-line pb-5 sm:gap-5">
          <Logo kind="darul" className="h-16 w-16 shrink-0 sm:h-24 sm:w-24" />
          <div className="min-w-0 flex-1 text-center">
            <h2 className="font-display text-xl font-semibold leading-tight text-ink sm:text-3xl">{ORG.name}</h2>
            <p className="mt-1 font-display text-base text-sage-deep sm:text-xl">{ORG.trust}</p>
            <p className="mt-1 text-[11.5px] text-muted sm:text-[13px]">{ORG.addressShort}</p>
            <p className="text-[11.5px] text-muted sm:text-[13px]">Director General: {ORG.secretary}</p>
          </div>
          <Logo kind="society" className="h-16 w-16 shrink-0 sm:h-24 sm:w-24" />
        </header>

        <div className="mt-5 bg-sage px-4 py-3 text-center text-paper">
          <h3 className="text-[13px] font-semibold tracking-[0.1em] sm:text-lg">{title}</h3>
          <p className="urdu text-base sm:text-lg" style={{ lineHeight: 2 }}>
            {urdu}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 border-l border-t border-line md:grid-cols-4 print:grid-cols-4">
          {meta.map(([k, v]) => (
            <div key={k} className="border-b border-r border-line px-3 py-3">
              <p className="text-[10px] uppercase tracking-[0.14em] text-muted">{k}</p>
              <p className="mt-1 text-[13.5px] font-semibold text-ink">{v}</p>
            </div>
          ))}
          <div className="col-span-2 border-b border-r border-line bg-[#f3e7cf] px-3 py-3 md:col-span-1 print:col-span-1">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted">Status</p>
            <p className="stamp mt-1 text-[14px] font-bold uppercase tracking-[0.08em] text-[#8a6a3b]">{status}</p>
          </div>
        </div>

        {children}

        <div className="mt-4 flex items-start gap-4 border border-line p-3">
          <div className="w-[104px] shrink-0 text-center">
            <QRCodeSVG value={qrValue} size={92} bgColor="#fffdf8" fgColor="#4a453c" level="M" className="mx-auto h-auto w-full" />
          </div>
          <div className="text-[12px] leading-5 text-muted">
            <p className="text-[12.5px] font-semibold text-ink">{qrCaption}</p>
            <p className="mt-1">
              Reference: <span className="font-semibold text-ink">{refNo}</span>
            </p>
            <p className="mt-1">Please keep this slip safely for future reference.</p>
          </div>
        </div>

        <div className="mt-4 flex items-start gap-3 border border-gold bg-[#f6ecd9] px-4 py-3">
          <span className="grid h-7 w-7 shrink-0 place-items-center border border-[#9a6a4a] font-bold text-[#9a6a4a]">!</span>
          <div>
            <p className="text-[12.5px] font-bold uppercase leading-5 tracking-[0.04em] text-[#8a5a3c]">{notice}</p>
            <p className="mt-0.5 text-[12px] leading-5 text-muted">{noticeSub}</p>
          </div>
        </div>

        <footer className="mt-6 flex flex-col gap-3 border-t border-line pt-4 text-[11.5px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-ink">{ORG.name}</p>
            <p>{ORG.addressShort}</p>
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            <span>☎ {ORG.phone}</span>
            <span>✉ {ORG.email}</span>
            <span>⌂ {ORG.website}</span>
          </div>
        </footer>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/*  Donation pledge slip                                               */
/* ------------------------------------------------------------------ */
export function DonationSlip({ rec }: { rec: DonationRecord }) {
  const showBank = rec.mode === "Bank Transfer" || rec.mode === "Cheque / DD";
  const showUpi = rec.mode === "UPI";
  const showCash = rec.mode === "Cash at Office";

  return (
    <Shell
      title="DONATION PLEDGE ACKNOWLEDGEMENT SLIP"
      urdu="عطیہ کی رسید"
      status="Awaiting Payment"
      refNo={rec.no}
      qrValue={`${ORG.trustShort} | Donation pledge ${rec.no} | ${inr(rec.amount)} | ${rec.purpose}`}
      qrCaption="Reference for your donation"
      notice={DONATE_NOTICE}
      noticeSub={DONATE_NOTICE_SUB}
      meta={[
        ["Reference Number", rec.no],
        ["Pledge Date", stampDate(rec.createdAt)],
        ["Pledge Time", stampTime(rec.createdAt)],
      ]}
    >
      <div className="mt-4 grid gap-4 md:grid-cols-2 print:grid-cols-2">
        <section className="border border-line">
          <Head n={1} title="Donor Information" />
          <div className="p-3">
            <Rows
              rows={[
                ["Full Name", rec.name],
                ["Shown Publicly As", rec.anonymous ? "Anonymous (name kept private)" : rec.name],
                ["Mobile Number", rec.mobile],
                ["Email Address", rec.email],
                ["City", rec.city],
              ]}
            />
          </div>
        </section>
        <section className="border border-line">
          <Head n={2} title="Donation Details" />
          <div className="p-3">
            <Rows
              rows={[
                ["Purpose", `${rec.purpose} (${rec.purposeUrdu})`],
                ["Pledged Amount", inr(rec.amount)],
                ["Payment Mode", rec.mode],
                ["Esaal-e-Sawab For", rec.esaal],
                ["Note", rec.note],
              ]}
            />
          </div>
        </section>
      </div>

      <section className="mt-4 border border-line">
        <Head n={3} title="How to Complete Your Donation" />
        <div className="grid gap-4 p-3 md:grid-cols-2 print:grid-cols-2">
          <div>
            {showUpi && (
              <p className="text-[12.5px] leading-6 text-muted">
                Pay by UPI to{" "}
                <span className="break-all font-semibold text-ink">{PAYMENT.upi}</span>{" "}
                and write <span className="font-semibold text-ink">{rec.no}</span> in the remark.
              </p>
            )}
            {showUpi && PAYMENT.qr && (
              <img src={PAYMENT.qr} alt="UPI QR code" className="mt-3 h-32 w-32 border border-line print:h-28 print:w-28" />
            )}
            {showBank && (
              <Rows
                rows={[
                  ["Account Name", PAYMENT.accountName],
                  ["Bank", PAYMENT.bank],
                  ["Account Number", PAYMENT.accountNo],
                  ["IFSC", PAYMENT.ifsc],
                ]}
              />
            )}
            {showCash && (
              <p className="text-[12.5px] leading-6 text-muted">
                Visit the office at <span className="font-semibold text-ink">{ORG.addressFull}</span> and quote{" "}
                <span className="font-semibold text-ink">{rec.no}</span>. A written receipt is given on the spot.
              </p>
            )}
          </div>
          <ol className="list-decimal space-y-1.5 pl-5 text-[12px] leading-5 text-muted">
            <li>Your pledge has been recorded against the reference number above.</li>
            <li>Send the amount using the mode you selected and quote the reference number.</li>
            <li>The office confirms the amount after it is received and verified.</li>
            <li>Keep this slip safely for future reference.</li>
          </ol>
        </div>
      </section>
    </Shell>
  );
}

/* ------------------------------------------------------------------ */
/*  Sadqa box request slip                                             */
/* ------------------------------------------------------------------ */
export function SadqaSlip({ rec }: { rec: SadqaRequest }) {
  const statusUrl = `${window.location.origin}${window.location.pathname}#sadqa=${rec.no}`;
  return (
    <Shell
      title="SADQA BOX REQUEST ACKNOWLEDGEMENT SLIP"
      urdu="صدقہ باکس کی درخواست کی رسید"
      status={rec.status}
      refNo={rec.no}
      qrValue={statusUrl}
      qrCaption="Scan to Check Request Status"
      notice={SADQA_NOTICE}
      noticeSub={SADQA_NOTICE_SUB}
      meta={[
        ["Request Number", rec.no],
        ["Submission Date", stampDate(rec.createdAt)],
        ["Submission Time", stampTime(rec.createdAt)],
      ]}
    >
      <div className="mt-4 grid gap-4 md:grid-cols-2 print:grid-cols-2">
        <section className="border border-line">
          <Head n={1} title="Requester Information" />
          <div className="p-3">
            <Rows
              rows={[
                ["Full Name", rec.name],
                ["Mobile Number", rec.mobile],
                ["Email Address", rec.email],
              ]}
            />
          </div>
        </section>
        <section className="border border-line">
          <Head n={2} title="Box Details" />
          <div className="p-3">
            <Rows
              rows={[
                ["Number of Boxes", String(rec.boxes)],
                ["Collection", rec.frequency],
                ["Best Time to Call", rec.contactTime],
                ["Remarks", rec.note],
              ]}
            />
          </div>
        </section>
      </div>

      <section className="mt-4 border border-line">
        <Head n={3} title="Place Where the Box Will Be Kept" />
        <div className="p-3">
          <Rows
            rows={[
              ["Location Type", rec.locationType],
              ["Name of Place", rec.placeName],
              ["Address", rec.address],
              ["Mohalla / Area", rec.area],
              ["City", rec.city],
              ["PIN Code", rec.pin],
            ]}
          />
        </div>
      </section>

      <section className="mt-4 border border-line">
        <Head n={4} title="What Happens Next" />
        <ol className="grid gap-x-6 gap-y-2 p-4 md:grid-cols-2 print:grid-cols-2">
          {SADQA_STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3 text-[12px] leading-5 text-muted">
              <span className="grid h-5 w-5 shrink-0 place-items-center border border-gold text-[10px] text-gold">{i + 1}</span>
              <span>
                <span className="font-semibold text-ink">{s.title}.</span> {s.text}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </Shell>
  );
}
