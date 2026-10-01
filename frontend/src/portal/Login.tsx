import { useState, type FormEvent } from "react";
import { Logo } from "../logos";
import { IMG, ORG } from "../content";
import { login, type Session } from "./db";

const LOCK_KEY = "drlm_login_lock";
const MAX_FAILS = 5;
const LOCK_MS = 5 * 60 * 1000;

type Lock = { fails: number; until: number };

// Only a deterrent: this portal keeps its data in the browser, so a real lock-out needs the Spring backend.
function readLock(): Lock {
  try {
    const v = JSON.parse(localStorage.getItem(LOCK_KEY) || "null") as Lock | null;
    return v ?? { fails: 0, until: 0 };
  } catch {
    return { fails: 0, until: 0 };
  }
}

function writeLock(l: Lock) {
  try {
    localStorage.setItem(LOCK_KEY, JSON.stringify(l));
  } catch {
    /* ignore */
  }
}

function readIdleNote(): boolean {
  try {
    const v = sessionStorage.getItem("drlm_idle");
    if (v) sessionStorage.removeItem("drlm_idle");
    return !!v;
  } catch {
    return false;
  }
}

export default function Login({ onLogin }: { onLogin: (s: Session) => void }) {
  const [role, setRole] = useState<"admin" | "teacher">("admin");
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [idle] = useState(readIdleNote);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const lock = readLock();
    if (Date.now() < lock.until) {
      setErr(`Too many wrong attempts. Please wait ${Math.ceil((lock.until - Date.now()) / 60000)} minute(s) and try again.`);
      return;
    }
    setBusy(true);
    setErr("");
    const r = await login(role, user, pass);
    setBusy(false);
    if (typeof r === "string") {
      const fails = lock.fails + 1;
      writeLock(fails >= MAX_FAILS ? { fails: 0, until: Date.now() + LOCK_MS } : { fails, until: 0 });
      setErr(r);
    } else {
      writeLock({ fails: 0, until: 0 });
      onLogin(r);
    }
  };

  return (
    <div className="grid min-h-screen bg-cream lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden lg:block">
        <img src={IMG.nabawi} alt="" className="kenburns absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-cream via-cream/40 to-cream/10" />
        <div className="relative flex h-full flex-col justify-end p-12">
          <p className="urdu text-3xl text-sage-deep">{ORG.nameUrdu}</p>
          <h2 className="mt-2 max-w-md font-display text-5xl leading-tight text-ink">Staff Portal</h2>
          <p className="mt-3 max-w-md text-sm leading-7 text-[#5c564c]">
            Admissions, hostel, teachers, attendance, mess, bills and maintenance — all managed in one place.
          </p>
        </div>
      </div>

      <div className="relative flex items-center justify-center px-5 py-12">
        <div className="pattern-veil pointer-events-none absolute inset-0" />
        <div className="relative w-full max-w-md">
          <div className="flex items-center gap-4">
            <Logo kind="darul" className="h-16 w-16" />
            <Logo kind="society" className="h-16 w-16" />
          </div>
          <h1 className="mt-6 font-display text-4xl text-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">Sign in to the Darul Uloom staff portal.</p>

          {idle && (
            <p className="tab-panel mt-5 border-l-2 border-gold bg-paper px-3 py-2 text-sm text-muted">
              You were signed out after 30 minutes of inactivity. Please sign in again.
            </p>
          )}

          <div className="mt-7 grid grid-cols-2 border border-line bg-paper">
            {(["admin", "teacher"] as const).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRole(r);
                  setErr("");
                }}
                className={`py-3 text-[11px] uppercase tracking-[0.2em] transition ${
                  role === r ? "bg-sage text-paper" : "text-muted hover:bg-cream"
                }`}
              >
                {r === "admin" ? "Admin" : "Teacher"}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="mt-6 border border-line bg-paper p-6">
            <label className="block text-[11px] uppercase tracking-[0.16em] text-muted">
              Username
              <input
                className="field mt-2"
                autoComplete="username"
                maxLength={60}
                value={user}
                onChange={(e) => setUser(e.target.value)}
                placeholder={role === "admin" ? "admin" : "your username"}
              />
            </label>
            <label className="mt-4 block text-[11px] uppercase tracking-[0.16em] text-muted">
              Password
              <div className="relative mt-2">
                <input
                  className="field pr-16"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  maxLength={72}
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShow((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] uppercase tracking-[0.14em] text-sage-deep"
                >
                  {show ? "Hide" : "Show"}
                </button>
              </div>
            </label>
            {err && <p className="tab-panel mt-4 border-l-2 border-[#b9704f] bg-cream px-3 py-2 text-sm text-[#9a5a3a]">{err}</p>}
            <button
              disabled={busy}
              className="mt-6 w-full bg-sage py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep disabled:opacity-60"
            >
              {busy ? "Signing in…" : `Sign in as ${role === "admin" ? "Admin" : "Teacher"}`}
            </button>
            {role === "teacher" && (
              <p className="mt-4 text-xs leading-6 text-muted">Teachers receive their username and password from the admin.</p>
            )}
          </form>

          <button
            onClick={() => {
              window.location.hash = "";
            }}
            className="mt-6 text-[11px] uppercase tracking-[0.2em] text-sage-deep"
          >
            ← Back to website
          </button>
        </div>
      </div>
    </div>
  );
}
