import { useState, type FormEvent } from "react";
import { api, errorText } from "../api/client";
import { Reveal } from "../components";
import { ORG } from "../content";

type Kind = "application" | "sadqa";
type Result = { no: string; status: string; name: string; detail: string; when: string; remarks: string };

const label = (s: string) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_(.)/g, (_m, c: string) => ` ${c.toUpperCase()}`) : "");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" });

/**
 * Status look-up against the server. The number alone is not enough: the registered mobile number must be
 * entered too, so nobody can read other people's applications by counting up the numbers.
 */
export default function ServerStatusCheck({ kind, initial }: { kind: Kind; initial: string }) {
  const app = kind === "application";
  const [no, setNo] = useState(initial);
  const [mobile, setMobile] = useState("");
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const check = async (e: FormEvent) => {
    e.preventDefault();
    if (!no.trim() || mobile.length < 10) {
      setErr("Enter the number on your slip and the 10-digit registered mobile number.");
      return;
    }
    setBusy(true);
    setErr("");
    setRes(null);
    try {
      const q = `mobile=${encodeURIComponent(mobile)}`;
      if (app) {
        const r = await api<Record<string, string>>("GET", `/api/public/applications/${encodeURIComponent(no.trim())}/status?${q}`, undefined, { auth: false });
        setRes({ no: r.appNo, status: label(r.status), name: r.studentName, detail: r.program, when: day(r.submittedAt), remarks: r.remarks ?? "" });
      } else {
        const r = await api<Record<string, string | number>>("GET", `/api/public/sadqa-requests/${encodeURIComponent(no.trim())}/status?${q}`, undefined, { auth: false });
        setRes({
          no: String(r.requestNo),
          status: label(String(r.status)),
          name: String(r.name),
          detail: `${r.boxes} box(es) · ${r.city}`,
          when: day(String(r.createdAt)),
          remarks: r.remarks ? String(r.remarks) : "",
        });
      }
    } catch (x) {
      setErr(errorText(x));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id={app ? "status" : "sadqa-status"} className="scroll-mt-24 px-5 py-24 lg:px-8">
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 overflow-hidden border border-line bg-paper p-7 md:p-12 lg:grid-cols-2">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <Reveal className="relative">
          <p className="eyebrow">{app ? "Track Your Application" : "Track Your Request"}</p>
          <h2 className="mt-3 font-display text-4xl text-ink">{app ? "Check Application Status" : "Check Request Status"}</h2>
          <p className="mt-4 text-sm leading-7 text-muted">
            Enter the number printed on your slip (for example{" "}
            <span className="text-ink">{app ? "DRLM-2026-000123" : "SBX-2026-000001"}</span>) and the mobile number you registered with. For your privacy
            the name is shown only in part.
          </p>
        </Reveal>

        <div className="relative">
          <form onSubmit={check} className="grid gap-3">
            <input
              className="field uppercase"
              placeholder={app ? "DRLM-2026-000123" : "SBX-2026-000001"}
              value={no}
              maxLength={30}
              onChange={(e) => setNo(e.target.value.toUpperCase())}
            />
            <input
              className="field"
              inputMode="numeric"
              maxLength={10}
              placeholder="Registered mobile number"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
            />
            <button
              disabled={busy}
              className="bg-sage px-7 py-3 text-[12px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep disabled:opacity-60"
            >
              {busy ? "Checking…" : "Check"}
            </button>
          </form>

          {err && <div className="tab-panel mt-5 border-l-2 border-clay bg-cream px-4 py-3 text-sm leading-6 text-muted">{err}</div>}

          {res && (
            <div className="tab-panel mt-5 border border-line bg-paper">
              <div className="flex items-center justify-between gap-3 bg-sage-deep px-4 py-2.5 text-paper">
                <span className="text-sm font-semibold tracking-wide">{res.no}</span>
                <span className="stamp bg-[#f3e7cf] px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#8a6a3b]">{res.status}</span>
              </div>
              <div className="grid grid-cols-2 gap-px bg-line text-sm">
                {[
                  ["Name", res.name],
                  [app ? "Programme" : "Details", res.detail],
                  ["Submitted", res.when],
                  ["Session", ORG.session],
                ].map(([k, v]) => (
                  <div key={k} className="bg-paper px-4 py-3">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-muted">{k}</p>
                    <p className="mt-1 font-medium text-ink">{v}</p>
                  </div>
                ))}
              </div>
              {res.remarks && (
                <p className="border-t border-line bg-cream px-4 py-3 text-sm leading-6 text-muted">
                  <span className="font-semibold text-ink">Office remarks:</span> {res.remarks}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
