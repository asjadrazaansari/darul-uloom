import { useCallback, useEffect, useState } from "react";
import { Field } from "../forms/ui";
import { api, errorText } from "../api/client";
import { Badge, Btn, Panel, toast } from "./ui";

type EventInfo = { key: string; label: string; variables: string; sampleText: string; templateSet: boolean };
type Status = { enabled: boolean; credentialsSet: boolean; events: EventInfo[] };
type Result = { ok: boolean; message: string; requestId?: string | null };

/**
 * WhatsApp through Fast2SMS (server mode only). The API key and template ids live on the server (environment variables);
 * this panel only shows what is ready and lets the admin send one test message.
 */
export default function WhatsAppPanel() {
  const [st, setSt] = useState<Status | null>(null);
  const [err, setErr] = useState("");
  const [event, setEvent] = useState("");
  const [mobile, setMobile] = useState("");
  const [vars, setVars] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const s = await api<Status>("GET", "/api/admin/whatsapp/status");
      setSt(s);
      setErr("");
      setEvent((cur) => cur || s.events.find((e) => e.templateSet)?.key || s.events[0]?.key || "");
    } catch (e) {
      setErr(errorText(e));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const cur = st?.events.find((e) => e.key === event);
  const count = cur ? (cur.sampleText.match(/\{\{\d+\}\}/g) ?? []).length : 0;

  const pick = (k: string) => {
    setEvent(k);
    setVars([]);
  };

  const send = async () => {
    if (!cur) return;
    if (!/^[6-9]\d{9}$/.test(mobile)) return toast("Enter a valid 10-digit mobile number", "warn");
    setBusy(true);
    try {
      const values = Array.from({ length: count }, (_v, i) => (vars[i] ?? "").trim() || "Test");
      const r = await api<Result>("POST", "/api/admin/whatsapp/test", { event, mobile, variables: values });
      toast(r.ok ? "WhatsApp message sent" : `Not sent: ${r.message}`, r.ok ? "ok" : "warn");
    } catch (e) {
      toast(errorText(e), "warn");
    } finally {
      setBusy(false);
    }
  };

  const ready = !!st && st.enabled && st.credentialsSet;

  return (
    <Panel
      title="WhatsApp messages"
      sub="Sent through Fast2SMS — admission, donation and absence notices"
      className="xl:col-span-2"
      action={st ? <Badge tone={ready ? "sage" : "clay"}>{ready ? "Connected" : "Not set up"}</Badge> : undefined}
    >
      {err && <p className="mb-3 text-sm text-[#9a5a3a]">{err}</p>}
      {!st && !err && <p className="text-sm text-muted">Loading…</p>}
      {st && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            {!ready && (
              <p className="mb-4 border-l-2 border-gold bg-cream px-3 py-2 text-sm text-muted">
                {!st.enabled
                  ? "WhatsApp is switched off on the server (FAST2SMS_WA_ENABLED=false)."
                  : "Set FAST2SMS_API_KEY and FAST2SMS_WA_PHONE_NUMBER_ID on the server, then restart it."}
              </p>
            )}
            <ul className="divide-y divide-line border border-line">
              {st.events.map((e) => (
                <li key={e.key} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                  <span className="text-ink">{e.label}</span>
                  <Badge tone={e.templateSet ? "sage" : "muted"}>{e.templateSet ? "On" : "Template id missing"}</Badge>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs leading-6 text-muted">
              A message type starts only after its Fast2SMS template is approved and its template id is set on the server (FAST2SMS_WA_TPL_…). The suggested template texts are in backend/WHATSAPP.md.
            </p>
          </div>

          <div className="grid content-start gap-4">
            <Field label="Test message type">
              <select className="field" value={event} onChange={(e) => pick(e.target.value)}>
                {st.events.map((e) => (
                  <option key={e.key} value={e.key} disabled={!e.templateSet}>
                    {e.label}
                    {e.templateSet ? "" : " (no template id)"}
                  </option>
                ))}
              </select>
            </Field>
            {cur && <p className="-mt-2 text-xs leading-6 text-muted">{cur.sampleText}</p>}
            <Field label="Send to mobile number" required>
              <input className="field" inputMode="numeric" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))} placeholder="10-digit number" />
            </Field>
            {Array.from({ length: count }, (_v, i) => (
              <Field key={`${event}-${i}`} label={`Value {{${i + 1}}}`}>
                <input
                  className="field"
                  value={vars[i] ?? ""}
                  placeholder="Test"
                  onChange={(e) => setVars((v) => { const n = [...v]; n[i] = e.target.value; return n; })}
                />
              </Field>
            ))}
            <div>
              <Btn onClick={send} disabled={busy || !ready || !cur?.templateSet}>
                {busy ? "Sending…" : "Send test message"}
              </Btn>
            </div>
          </div>
        </div>
      )}
    </Panel>
  );
}
