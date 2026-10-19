import { useRef, useState } from "react";
import { Field } from "../forms/ui";
import {
  checkAdminPassword,
  exportAll,
  fmtDT,
  hasDefaultPassword,
  importAll,
  loadDemoData,
  resetPortalData,
  saveAdminLogin,
  update,
  useDb,
  type PageProps,
} from "./db";
import { Badge, Btn, Empty, Panel, toast } from "./ui";
import { SERVER, api, errorText } from "../api/client";
import WhatsAppPanel from "./WhatsAppPanel";

export default function Settings({ who }: PageProps) {
  const s = useDb();
  const [user, setUser] = useState(s.settings.adminUser);
  const [cur, setCur] = useState("");
  const [np, setNp] = useState("");
  const [np2, setNp2] = useState("");
  const [days, setDays] = useState(String(s.settings.alertDays));
  const [budget, setBudget] = useState(String(s.settings.messBudget));
  const [quota, setQuota] = useState(String(s.settings.leaveQuota));
  const file = useRef<HTMLInputElement>(null);

  const saveLogin = async () => {
    if (SERVER) {
      // the server checks the current password, stores the new one as a BCrypt hash and closes every old session
      if (!cur) return toast("Enter your current password", "warn");
      if (np !== np2) return toast("New passwords do not match", "warn");
      try {
        await api("POST", "/api/auth/change-credentials", { currentPassword: cur, newUsername: user.trim() || null, newPassword: np || null });
        toast("Login details changed — please sign in again");
        window.setTimeout(() => {
          try {
            sessionStorage.clear();
          } catch {
            /* ignore */
          }
          window.location.reload();
        }, 1200);
      } catch (e) {
        toast(errorText(e), "warn");
      }
      return;
    }
    if (!(await checkAdminPassword(cur))) return toast("Current password is incorrect", "warn");
    if (np && np.length < 6) return toast("New password must be at least 6 characters", "warn");
    if (np !== np2) return toast("New passwords do not match", "warn");
    if (user.trim().length < 3) return toast("Username must be at least 3 characters", "warn");
    await saveAdminLogin(user, np);
    setCur(""); setNp(""); setNp2("");
    toast("Login details updated");
  };

  const download = () => {
    const blob = new Blob([exportAll()], { type: "application/json" });
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = `darul-uloom-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000); // free the blob once the browser has started the download
    toast("Backup downloaded");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="Admin login" sub="Change your username and password">
        {hasDefaultPassword() && <p className="mb-4 border-l-2 border-gold bg-cream px-3 py-2 text-sm text-muted">You are still using the first-time password. Please change it now.</p>}
        <div className="grid gap-4">
          <Field label="Username"><input className="field" value={user} onChange={(e) => setUser(e.target.value)} /></Field>
          <Field label="Current password" required><input className="field" type="password" value={cur} onChange={(e) => setCur(e.target.value)} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="New password"><input className="field" type="password" value={np} onChange={(e) => setNp(e.target.value)} placeholder="leave empty to keep" /></Field>
            <Field label="Repeat new password"><input className="field" type="password" value={np2} onChange={(e) => setNp2(e.target.value)} /></Field>
          </div>
          <div><Btn onClick={saveLogin}>Save login details</Btn></div>
        </div>
      </Panel>

      <Panel title="Alerts & budget" sub="Used by reminders and the mess page">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Warn this many days before course end"><input className="field" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} /></Field>
          <Field label="Mess budget per student per day (₹)"><input className="field" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value.replace(/\D/g, ""))} /></Field>
          <Field label="Paid leave per teacher per year (days)"><input className="field" inputMode="numeric" value={quota} onChange={(e) => setQuota(e.target.value.replace(/\D/g, ""))} /></Field>
        </div>
        <div className="mt-4">
          <Btn onClick={() => { update((c) => { c.settings.alertDays = Number(days) || 30; c.settings.messBudget = Number(budget) || 0; c.settings.leaveQuota = Number(quota) || 0; }, who, "Updated portal settings"); toast("Settings saved"); }}>Save settings</Btn>
        </div>
      </Panel>

      {SERVER && <WhatsAppPanel />}

      <Panel title="Backup & data" sub="This portal stores its data in this browser. Take regular backups." className={SERVER ? "hidden" : "xl:col-span-2"}>
        <div className="flex flex-wrap gap-3">
          <Btn onClick={download}>Download backup</Btn>
          <Btn variant="line" onClick={() => file.current?.click()}>Restore from backup</Btn>
          <input ref={file} type="file" accept="application/json" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            if (!window.confirm("Restore this backup? It will overwrite the current data on this device.")) return;
            const ok = importAll(await f.text());
            toast(ok ? "Backup restored" : "That file is not a valid backup", ok ? "ok" : "warn");
          }} />
          <Btn variant="gold" onClick={async () => { if (s.students.length || s.teachers.length || s.rooms.length) return toast("Sample data can only be loaded into an empty portal", "warn"); await loadDemoData(who); toast("Sample data loaded"); }}>Load sample data</Btn>
          <Btn variant="danger" onClick={() => { if (window.confirm("Delete ALL portal data (students, teachers, hostel, mess, bills, boxes)? Website applications are kept.")) { resetPortalData(); toast("Portal data cleared"); } }}>Clear portal data</Btn>
        </div>
        <p className="mt-4 text-xs leading-6 text-muted">
          Backups include applications, requests, pledges and all portal records. Uploaded document files are kept separately in the browser and are not part of the JSON backup.
        </p>
      </Panel>

      <Panel title="Activity log" sub="Last 100 actions by admin and teachers" className="xl:col-span-2" flush>
        {s.log.length === 0 ? <Empty text="No activity yet." /> : (
          <ul className="max-h-96 divide-y divide-line overflow-y-auto">
            {s.log.slice(0, 100).map((l, i) => (
              <li key={i} className="flex flex-wrap items-baseline gap-x-3 px-5 py-2.5 text-sm">
                <span className="w-36 shrink-0 text-xs text-muted">{fmtDT(l.at)}</span>
                <Badge tone={l.who === "Admin" ? "sage" : "gold"}>{l.who}</Badge>
                <span className="text-ink">{l.text}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
