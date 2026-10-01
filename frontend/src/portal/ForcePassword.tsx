import { useState, type FormEvent } from "react";
import { api, errorText } from "../api/client";
import { Logo } from "../logos";

/**
 * Shown right after signing in with a first-time / admin-set password. Until the password is changed the server
 * refuses every other request. After the change all old sessions stop working, so the person signs in again.
 */
export default function ForcePassword({ name, onDone }: { name: string; onDone: () => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (next !== again) {
      setErr("The two new passwords do not match.");
      return;
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d)[\x20-\x7E]{8,72}$/.test(next)) {
      setErr("Use 8–72 English characters with at least one letter and one number.");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      await api("POST", "/api/auth/change-credentials", { currentPassword: cur, newPassword: next });
      setDone(true);
    } catch (x) {
      setErr(errorText(x));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-cream px-5 py-12">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-4">
          <Logo kind="darul" className="h-14 w-14" />
          <Logo kind="society" className="h-14 w-14" />
        </div>
        <h1 className="mt-6 font-display text-4xl text-ink">Choose a new password</h1>
        <p className="mt-2 text-sm leading-7 text-muted">
          {name}, the password you signed in with was set for you by someone else (or is the first-time password). Please choose your own before continuing.
        </p>

        {done ? (
          <div className="mt-6 border border-line bg-paper p-6">
            <p className="font-display text-2xl text-ink">Password changed</p>
            <p className="mt-2 text-sm leading-7 text-muted">For your safety every old session was closed. Please sign in again with the new password.</p>
            <button onClick={onDone} className="mt-5 bg-sage px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep">
              Go to sign in
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 border border-line bg-paper p-6">
            <label className="block text-[11px] uppercase tracking-[0.16em] text-muted">
              Current password
              <input className="field mt-2" type="password" autoComplete="current-password" maxLength={72} value={cur} onChange={(e) => setCur(e.target.value)} />
            </label>
            <label className="mt-4 block text-[11px] uppercase tracking-[0.16em] text-muted">
              New password
              <input className="field mt-2" type="password" autoComplete="new-password" maxLength={72} value={next} onChange={(e) => setNext(e.target.value)} />
            </label>
            <label className="mt-4 block text-[11px] uppercase tracking-[0.16em] text-muted">
              Repeat new password
              <input className="field mt-2" type="password" autoComplete="new-password" maxLength={72} value={again} onChange={(e) => setAgain(e.target.value)} />
            </label>
            <p className="mt-3 text-xs leading-6 text-muted">8–72 English characters, at least one letter and one number.</p>
            {err && <p className="tab-panel mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
            <div className="mt-6 flex gap-3">
              <button disabled={busy} className="flex-1 bg-sage py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep disabled:opacity-60">
                {busy ? "Saving…" : "Change password"}
              </button>
              <button type="button" onClick={onDone} className="border border-line px-5 text-[11px] uppercase tracking-[0.18em] text-muted transition hover:border-gold">
                Sign out
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
