import { useCallback, useEffect, useMemo, useState } from "react";
import { SERVER, api, errorText } from "../api/client";
import { DateInput } from "../DateInput";
import { Badge, Btn, Empty, Panel, SearchBox, Seg, TableWrap, th, td, toast, type Tone } from "./ui";

type Kind = "LOGIN" | "LOGOUT" | "LOGIN_FAILED" | "CHANGE" | "ACCESS" | "SYSTEM";

type Row = {
  id: number;
  at: string;
  actor: string | null;
  userId: number | null;
  username: string | null;
  role: string | null;
  kind: Kind;
  message: string;
  viaAccess: boolean;
  accessLabel: string | null;
  grantedBy: string | null;
  ip: string | null;
  device: string | null;
  request: string | null;
};
type LogPage = { items: Row[]; total: number; page: number; size: number; hasMore: boolean };
type Person = {
  userId: number;
  username: string;
  name: string;
  role: string;
  active: boolean;
  lastLoginAt: string | null;
  lastLoginIp: string | null;
  lastLoginDevice: string | null;
  logins: number;
  failedLogins: number;
  changes: number;
  changesViaAccess: number;
  lastActivityAt: string | null;
  accessNow: { label: string; readOnly: boolean; expiresAt: string | null }[];
};

const TYPES: { id: string; label: string; query: string }[] = [
  { id: "all", label: "Everything", query: "" },
  { id: "changes", label: "Changes", query: "kind=CHANGE" },
  { id: "via", label: "Via admin access", query: "viaAccess=true" },
  { id: "signins", label: "Sign-ins & outs", query: "kind=LOGIN,LOGOUT" },
  { id: "failed", label: "Failed sign-ins", query: "kind=LOGIN_FAILED" },
  { id: "access", label: "Access given / removed", query: "kind=ACCESS" },
  { id: "system", label: "Website & WhatsApp", query: "kind=SYSTEM" },
];

const KIND: Record<Kind, { label: string; tone: Tone }> = {
  LOGIN: { label: "Signed in", tone: "sage" },
  LOGOUT: { label: "Signed out", tone: "muted" },
  LOGIN_FAILED: { label: "Failed sign-in", tone: "clay" },
  CHANGE: { label: "Change", tone: "muted" },
  ACCESS: { label: "Access", tone: "gold" },
  SYSTEM: { label: "Automatic", tone: "muted" },
};

const stamp = (iso: string | null | undefined): string => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}, ${d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}`;
};

const ago = (iso: string | null): string => {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(ms) || ms < 0) return "";
  const m = Math.round(ms / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} ago`;
  return `${Math.round(h / 24)} days ago`;
};

const PAGE = 50;

export default function ActivityPage() {
  const [people, setPeople] = useState<Person[] | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [type, setType] = useState("all");
  const [user, setUser] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  const query = useMemo(() => {
    const p: string[] = [];
    const t = TYPES.find((x) => x.id === type)?.query;
    if (t) p.push(t);
    if (user) p.push(`user=${encodeURIComponent(user)}`);
    if (from) p.push(`from=${from}`);
    if (to) p.push(`to=${to}`);
    if (q.trim()) p.push(`q=${encodeURIComponent(q.trim())}`);
    return p.join("&");
  }, [type, user, from, to, q]);

  const loadPeople = useCallback(async () => {
    try {
      setPeople(await api<Person[]>("GET", "/api/admin/activity/people"));
    } catch (e) {
      setErr(errorText(e));
    }
  }, []);

  /** page 0 replaces the list, later pages are added below it */
  const loadRows = useCallback(
    async (page: number) => {
      setLoading(true);
      try {
        const r = await api<LogPage>("GET", `/api/admin/activity?page=${page}&size=${PAGE}${query ? `&${query}` : ""}`);
        setRows((cur) => (page === 0 ? r.items : [...cur, ...r.items]));
        setTotal(r.total);
        setMore(r.hasMore);
        setErr("");
      } catch (e) {
        setErr(errorText(e));
      } finally {
        setLoading(false);
      }
    },
    [query]
  );

  // filters changed → start again from the newest line (typing in the search box waits a moment)
  useEffect(() => {
    if (!SERVER) return undefined;
    const t = window.setTimeout(() => void loadRows(0), q ? 350 : 0);
    return () => window.clearTimeout(t);
  }, [loadRows, q]);

  useEffect(() => {
    if (SERVER) void loadPeople();
  }, [loadPeople]);

  // keep the page fresh while it is open
  useEffect(() => {
    if (!SERVER) return undefined;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadPeople();
        void loadRows(0);
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [loadPeople, loadRows]);

  if (!SERVER) {
    return <Empty text="Activity tracking works with the live server. Open the portal with the server connected to see who signed in and what they changed." />;
  }

  const person = people?.find((p) => String(p.userId) === user);
  const viaTotal = (people ?? []).reduce((n, p) => n + p.changesViaAccess, 0);

  const refresh = () => {
    void loadPeople();
    void loadRows(0).then(() => toast("Updated"));
  };

  return (
    <div className="grid gap-6">
      {err && <p className="border-l-2 border-clay bg-paper px-4 py-3 text-sm text-clay">{err}</p>}

      <Panel
        title="Who is using the portal"
        sub="Last sign-in, how much each person has done, and any admin access they hold right now"
        action={
          <Btn size="sm" variant="line" onClick={refresh}>
            Refresh
          </Btn>
        }
        flush
      >
        {!people ? (
          <Empty text="Loading…" />
        ) : (
          <TableWrap min={860} maxH={null}>
            <thead>
              <tr>
                <th className={th}>Person</th>
                <th className={th}>Last sign-in</th>
                <th className={th}>Sign-ins</th>
                <th className={th}>Changes</th>
                <th className={th}>Admin access now</th>
                <th className={th} />
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.userId} className={p.active ? "" : "opacity-60"}>
                  <td className={td}>
                    <p className="font-medium text-ink">{p.name}</p>
                    <p className="text-xs text-muted">
                      {p.role === "ADMIN" ? "Admin" : "Staff"} · {p.username}
                      {!p.active && " · switched off"}
                    </p>
                  </td>
                  <td className={td}>
                    {p.lastLoginAt ? (
                      <>
                        <p>{stamp(p.lastLoginAt)}</p>
                        <p className="text-xs text-muted">
                          {ago(p.lastLoginAt)}
                          {p.lastLoginDevice ? ` · ${p.lastLoginDevice}` : ""}
                          {p.lastLoginIp ? ` · ${p.lastLoginIp}` : ""}
                        </p>
                      </>
                    ) : (
                      <span className="text-muted">Never signed in</span>
                    )}
                  </td>
                  <td className={td}>
                    {p.logins}
                    {p.failedLogins > 0 && <span className="ml-2 text-xs text-clay">{p.failedLogins} failed</span>}
                  </td>
                  <td className={td}>
                    {p.changes}
                    {p.changesViaAccess > 0 && (
                      <span className="ml-2">
                        <Badge tone="clay">{p.changesViaAccess} via admin access</Badge>
                      </span>
                    )}
                  </td>
                  <td className={td}>
                    {p.accessNow.length === 0 ? (
                      <span className="text-muted">—</span>
                    ) : (
                      <span className="flex flex-wrap gap-1.5">
                        {p.accessNow.map((a, i) => (
                          <Badge key={i} tone={a.readOnly ? "gold" : "sage"}>
                            {a.label} · {a.readOnly ? "view" : "full"}
                          </Badge>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className={td}>
                    <Btn
                      size="sm"
                      variant="line"
                      onClick={() => {
                        setUser(String(p.userId));
                        setType("all");
                      }}
                    >
                      Activity
                    </Btn>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        )}
      </Panel>

      <Panel
        title="Activity log"
        sub={
          viaTotal > 0
            ? `${total} line${total === 1 ? "" : "s"} · ${viaTotal} change${viaTotal === 1 ? "" : "s"} so far were made from staff accounts using admin access`
            : `${total} line${total === 1 ? "" : "s"}`
        }
      >
        <div className="grid gap-4">
          <Seg value={type} onChange={setType} items={TYPES.map((t) => ({ id: t.id, label: t.label }))} />
          <div className="flex flex-wrap items-center gap-3">
            <select className="field !w-full sm:!w-56" value={user} onChange={(e) => setUser(e.target.value)}>
              <option value="">Everyone</option>
              {(people ?? []).map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.name}
                </option>
              ))}
            </select>
            <DateInput className="field !w-40" value={from} max={to || undefined} placeholder="From" onChange={(e) => setFrom(e.target.value)} />
            <DateInput className="field !w-40" value={to} min={from || undefined} placeholder="To" onChange={(e) => setTo(e.target.value)} />
            <SearchBox value={q} onChange={setQ} placeholder="Search text, name or IP…" />
            {(user || from || to || q || type !== "all") && (
              <Btn
                size="sm"
                variant="line"
                onClick={() => {
                  setType("all");
                  setUser("");
                  setFrom("");
                  setTo("");
                  setQ("");
                }}
              >
                Clear filters
              </Btn>
            )}
          </div>
          {person && (
            <p className="text-xs text-muted">
              Showing only {person.name}
              {person.lastLoginAt ? ` — last signed in ${ago(person.lastLoginAt)}` : " — has never signed in"}
            </p>
          )}
        </div>

        <div className="-mx-4 mt-5 border-t border-line sm:-mx-5">
          {rows.length === 0 ? (
            <Empty text={loading ? "Loading…" : "Nothing matches these filters yet."} />
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => {
                const k = KIND[r.kind] ?? KIND.CHANGE;
                const isOpen = open === r.id;
                return (
                  <li key={r.id} className={`px-4 py-3 text-sm sm:px-5 ${r.viaAccess ? "border-l-2 border-clay bg-[#fbf3ee]" : ""}`}>
                    <button type="button" className="block w-full text-left" onClick={() => setOpen(isOpen ? null : r.id)}>
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="w-44 shrink-0 text-xs text-muted">{stamp(r.at)}</span>
                        <span className="font-medium text-ink">{r.actor ?? "—"}</span>
                        {r.role && <Badge tone={r.role === "ADMIN" ? "sage" : "gold"}>{r.role === "ADMIN" ? "Admin" : "Staff"}</Badge>}
                        {r.kind !== "CHANGE" && <Badge tone={k.tone}>{k.label}</Badge>}
                        {r.viaAccess && <Badge tone="clay">Via admin access</Badge>}
                      </span>
                      <span className="mt-1 block text-ink">{r.message}</span>
                    </button>
                    {r.viaAccess && (
                      <p className="mt-1 text-xs text-[#9a5a3a]">
                        Done from {r.actor ?? "this"}'s own account, using access that {r.grantedBy ?? "the admin"} gave{r.accessLabel ? ` for ${r.accessLabel}` : ""} — not by the admin.
                      </p>
                    )}
                    {isOpen && (
                      <dl className="mt-2 grid gap-x-6 gap-y-1 text-xs text-muted sm:grid-cols-2">
                        <div>IP address: <span className="text-ink">{r.ip ?? "—"}</span></div>
                        <div>Device: <span className="text-ink">{r.device ?? "—"}</span></div>
                        <div>Login name: <span className="text-ink">{r.username ?? "—"}</span></div>
                        <div>Request: <span className="text-ink">{r.request ?? "—"}</span></div>
                      </dl>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {more && (
          <div className="mt-4 text-center">
            <Btn variant="line" disabled={loading} onClick={() => void loadRows(Math.floor(rows.length / PAGE))}>
              {loading ? "Loading…" : "Show older"}
            </Btn>
          </div>
        )}
      </Panel>
    </div>
  );
}
