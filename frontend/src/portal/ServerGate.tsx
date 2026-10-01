import { useEffect, useState, type ReactNode } from "react";
import { SERVER, errorText } from "../api/client";
import ForcePassword from "./ForcePassword";
import { hydrateAll, type Session } from "./db";

/**
 * Wraps the signed-in portal.
 *  - demo mode   : does nothing.
 *  - server mode : forces a password change when the server asks for it, loads the data from the server before
 *                  showing any page, and signs the person out when the token expires.
 */
export default function ServerGate({ session, onSignOut, children }: { session: Session; onSignOut: () => void; children: ReactNode }) {
  const [ready, setReady] = useState(!SERVER);
  const [err, setErr] = useState("");
  const [must, setMust] = useState(!!session.mustChange);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!SERVER) return undefined;
    const expired = () => {
      try {
        sessionStorage.setItem("drlm_idle", "1");
      } catch {
        /* ignore */
      }
      onSignOut();
    };
    const mustChange = () => setMust(true);
    window.addEventListener("drlm:auth-expired", expired);
    window.addEventListener("drlm:must-change", mustChange);
    return () => {
      window.removeEventListener("drlm:auth-expired", expired);
      window.removeEventListener("drlm:must-change", mustChange);
    };
  }, [onSignOut]);

  useEffect(() => {
    if (!SERVER || must) return undefined;
    let alive = true;
    setReady(false);
    setErr("");
    hydrateAll()
      .then(() => {
        if (alive) setReady(true);
      })
      .catch((e) => {
        if (alive) setErr(errorText(e));
      });
    return () => {
      alive = false;
    };
  }, [must, session.id, tick]);

  if (!SERVER) return <>{children}</>;
  if (must) return <ForcePassword name={session.name} onDone={onSignOut} />;

  if (err) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream px-5">
        <div className="max-w-md border border-line bg-paper p-8 text-center">
          <p className="text-[11px] uppercase tracking-[0.28em] text-sage">Could not load</p>
          <h2 className="mt-3 font-display text-3xl text-ink">The server did not answer</h2>
          <p className="mt-3 text-sm leading-7 text-muted">{err}</p>
          <div className="mt-6 flex justify-center gap-3">
            <button onClick={() => setTick((t) => t + 1)} className="bg-sage px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep">
              Try again
            </button>
            <button onClick={onSignOut} className="border border-line px-6 py-3 text-[11px] uppercase tracking-[0.2em] text-muted transition hover:border-gold">
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-cream">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin border-2 border-line border-t-sage" />
          <p className="mt-6 font-display text-2xl text-ink">Loading from the server…</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
