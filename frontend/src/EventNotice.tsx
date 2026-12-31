import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { EVENT, type Navigate } from "./content";
import "./EventNotice.css";

/** Fixed positions, so the petals do not jump around on every countdown tick. */
const PETALS = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 37 + 5) % 100}%`,
  animationDuration: `${9 + (i % 7) * 1.6}s`,
  animationDelay: `-${(i * 1.7) % 14}s`,
  "--drift": `${((i % 5) - 2) * 45}px`,
})) as CSSProperties[];

const timeLeft = (now: number) => {
  const s = Math.max(0, Math.floor((Date.parse(EVENT.startsAt) - now) / 1000));
  return [
    ["days", Math.floor(s / 86400)],
    ["hours", Math.floor(s / 3600) % 24],
    ["minutes", Math.floor(s / 60) % 60],
    ["seconds", s % 60],
  ] as const;
};

const Lights = () => (
  <div className="ev-lights" aria-hidden>
    {Array.from({ length: 60 }, (_, i) => (
      <span key={i} style={{ animationDelay: `${(i % 4) * 0.35}s` }} />
    ))}
  </div>
);

export default function EventNotice({ onNavigate }: { onNavigate: Navigate }) {
  const [now, setNow] = useState(Date.now);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (now >= Date.parse(EVENT.endsAt)) return null;
  const started = now >= Date.parse(EVENT.startsAt);

  return (
    <>
      <section className="ev-wrap">
        <div className="ev-hero">
          <Lights />
          <div className="ev-petals" aria-hidden>
            {PETALS.map((style, i) => (
              <span key={i} style={style} />
            ))}
          </div>

          <div className="ev-first">
            <p className="urdu ev-urdu" lang="ur">
              {EVENT.titleUrdu}
            </p>
            <h2 className="ev-title font-display">{EVENT.title}</h2>
            <p className="ev-sub font-display">{EVENT.subtitle}</p>
            <p className="ev-info">{EVENT.date}</p>
            <p className="ev-info">{EVENT.place}</p>

            {started ? (
              <p className="ev-sub font-display">The gathering has begun</p>
            ) : (
              <div className="ev-count" role="timer" aria-label="Time left for the event">
                {timeLeft(now).map(([label, value]) => (
                  <div key={label}>
                    <b className="font-display">{String(value).padStart(2, "0")}</b>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="ev-actions">
              <button className="ev-btn ev-btn-solid" onClick={() => setOpen(true)}>
                View the poster
              </button>
              <button className="ev-btn" onClick={() => onNavigate("contact")}>
                Contact the madarsa
              </button>
            </div>
          </div>

          <div className="ev-arch">
            <img src={EVENT.dome} alt="Blue tiled dome from the event poster" />
          </div>
        </div>

        <div className="ev-details">
          <Lights />
          <h3 className="ev-guest font-display">{EVENT.guest}</h3>
          <p className="ev-guest-title">{EVENT.guestTitle}</p>

          <h4 className="ev-heading font-display">Order of the evening</h4>
          <ol className="ev-schedule">
            {EVENT.schedule.map(([when, what, note]) => (
              <li key={what}>
                <span>{when}</span>
                <b className="font-display">{what}</b>
                <p>{note}</p>
              </li>
            ))}
          </ol>

          <h4 className="ev-heading font-display">Honouring our new Huffaz</h4>
          <ul className="ev-list">
            {EVENT.graduates.map(([city, name]) => (
              <li key={name}>
                <i aria-hidden>✦</i>
                <span>{city}</span>
                <b className="font-display">{name}</b>
              </li>
            ))}
          </ul>

          <h4 className="ev-heading font-display">With us on the night</h4>
          <ul className="ev-list">
            {EVENT.people.map(([role, name]) => (
              <li key={name}>
                <i aria-hidden>✦</i>
                <span>{role}</span>
                <b className="font-display">{name}</b>
              </li>
            ))}
          </ul>

          <h4 className="ev-heading font-display">Under the spiritual shade of</h4>
          <ul className="ev-names">
            {EVENT.spiritual.map((name) => (
              <li key={name} className="font-display">
                {name}
              </li>
            ))}
          </ul>

          <h4 className="ev-heading font-display">Also gracing the stage</h4>
          <p className="ev-guest-title">Zer-e-Himayat</p>
          <ul className="ev-names">
            {EVENT.stage.map((name) => (
              <li key={name} className="font-display">
                {name}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {open &&
        createPortal(
          <div role="dialog" aria-modal="true" aria-label="Event poster" className="ev-modal" onClick={() => setOpen(false)}>
            <img src={EVENT.poster} alt={`${EVENT.title} poster`} onClick={(e) => e.stopPropagation()} />
            <button autoFocus aria-label="Close" onClick={() => setOpen(false)}>
              ×
            </button>
          </div>,
          document.body,
        )}
    </>
  );
}
