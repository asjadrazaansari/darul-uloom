import { useState, type FormEvent } from "react";
import { PageHeader } from "../components";
import { IMG, type Navigate } from "../content";
import { Field } from "../forms/ui";
import { DateInput } from "../DateInput";
import { SERVER, errorText } from "../api/client";
import { requestDawatRemote } from "../api/public";
import { toast } from "../portal/ui";

type Errors = Record<string, string>;

/** Same list as the admin "Dawat record" form. */
const PURPOSES = ["Fatiha", "Quran Khwani", "Milad / Naat", "Khatm-e-Quran", "Niyaz / Dawat", "Other"];
/** Demo (no-server) mode shares this key with the admin Dawat record page. */
const LOCAL_KEY = "drlm_dawat_record";

const btnSolid =
  "inline-block bg-sage px-7 py-3.5 text-[12px] uppercase tracking-[0.22em] text-paper transition hover:bg-sage-deep disabled:opacity-60";

export default function Dawat({ onNavigate }: { onNavigate: Navigate }) {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [address, setAddress] = useState("");
  const [purpose, setPurpose] = useState(PURPOSES[0]);
  const [students, setStudents] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [takenDate, setTakenDate] = useState("");
  const [takenTime, setTakenTime] = useState("");
  const [nextDate, setNextDate] = useState("");
  const [nextTime, setNextTime] = useState("");
  const [notes, setNotes] = useState("");
  const [trap, setTrap] = useState(""); // honeypot
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ no: string; mobile: string } | null>(null);

  const validate = (): Errors => {
    const e: Errors = {};
    if (!name.trim()) e.name = "Please enter the name (whose dawat it is)";
    if (!/^\d{10}$/.test(mobile)) e.mobile = "Enter a 10-digit mobile number";
    if (students !== "" && Number(students) > 2000) e.students = "Number of students looks too large";
    if (amount !== "" && !/^\d{1,10}(\.\d{1,2})?$/.test(amount)) e.amount = "Amount must be a number (up to 2 decimals)";
    if (takenTime && !takenDate) e.takenTime = "Choose the date taken along with the time";
    if (nextTime && !nextDate) e.nextTime = "Choose the next dawat date along with the time";
    if (takenDate && nextDate && nextDate < takenDate) e.nextDate = "Next dawat date cannot be before the date taken";
    return e;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length) {
      window.setTimeout(() => {
        document.querySelector("[data-err='1']")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return;
    }
    setBusy(true);
    try {
      let no = "";
      if (SERVER) {
        const r = await requestDawatRemote({
          name: name.trim(),
          mobile,
          address: address.trim(),
          purpose,
          students: students === "" ? null : Number(students),
          amount: amount === "" || Number(amount) === 0 ? null : Number(amount),
          reason: reason.trim(),
          takenDate,
          takenTime,
          nextDate,
          nextTime,
          notes: notes.trim(),
          website: trap,
        });
        no = r.requestNo;
      } else {
        // demo mode: keep it in the browser, in the same shape the admin page reads
        let all: unknown[] = [];
        try {
          all = JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]") as unknown[];
        } catch {
          all = [];
        }
        const id = `dwr-${Date.now()}`;
        no = id.toUpperCase();
        localStorage.setItem(
          LOCAL_KEY,
          JSON.stringify([
            {
              id,
              name: name.trim(),
              address: address.trim(),
              mobile,
              purpose,
              reason: reason.trim(),
              takenDate,
              takenTime: takenDate ? takenTime : "",
              nextDate,
              nextTime: nextDate ? nextTime : "",
              students,
              amount: "",
              notes: ["Request from website", amount ? `Amount told by visitor: Rs ${amount} (to be verified)` : "", notes.trim()].filter(Boolean).join(" | "),
              createdBy: "Website",
              status: "PENDING",
            },
            ...all,
          ])
        );
      }
      setDone({ no, mobile });
      window.scrollTo({ top: 380, behavior: "smooth" });
    } catch (e) {
      toast(errorText(e), "warn");
    }
    setBusy(false);
  };

  const fresh = () => {
    setName("");
    setMobile("");
    setAddress("");
    setPurpose(PURPOSES[0]);
    setStudents("");
    setAmount("");
    setReason("");
    setTakenDate("");
    setTakenTime("");
    setNextDate("");
    setNextTime("");
    setNotes("");
    setErrors({});
    setDone(null);
  };

  const err = (k: string) => (errors[k] ? { "data-err": "1" } : {});

  return (
    <div>
      <PageHeader
        image={IMG.quranOpen}
        kicker="Dawat"
        title="Request a Dawat"
        urdu="دعوت کی درخواست"
        sub="Fill in the dawat details for Fatiha, Quran Khwani, Milad or Khatm-e-Quran. The office will call you to confirm."
      />

      <section className="px-4 py-16 sm:px-5 lg:px-8">
        <div className="mx-auto max-w-[940px]">
          {done ? (
            <div className="flex flex-col gap-5 border border-line bg-paper p-6 sm:flex-row sm:items-center sm:justify-between sm:p-10">
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center bg-sage text-xl text-paper">✓</span>
                <div>
                  <p className="eyebrow">Request Submitted</p>
                  <p className="mt-1 font-display text-2xl leading-snug text-ink">
                    JazakAllah Khair — your request number is <span className="whitespace-nowrap text-sage-deep">{done.no}</span>
                  </p>
                  <p className="mt-1 text-xs text-muted">Your request is pending approval. Once the office accepts it, they will contact you on {done.mobile}.</p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  onClick={fresh}
                  className="bg-sage px-5 py-3 text-[11px] uppercase tracking-[0.2em] text-paper transition hover:bg-sage-deep"
                >
                  New Request
                </button>
                <button
                  onClick={() => onNavigate("contact")}
                  className="border border-line px-5 py-3 text-[11px] uppercase tracking-[0.2em] text-muted transition hover:border-gold"
                >
                  Contact Office
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void submit(e)} noValidate className="border border-line bg-paper p-6 shadow-[0_24px_60px_rgba(74,69,60,0.08)] sm:p-10">
              <p className="eyebrow">Dawat Request</p>
              <h2 className="mt-2 font-display text-3xl text-ink">Add dawat record</h2>

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                <Field label="Name (whose dawat it is)" required error={errors.name} className="">
                  <input className="field" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} {...err("name")} />
                </Field>
                <Field label="Mobile number" required error={errors.mobile}>
                  <input
                    className="field"
                    inputMode="numeric"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                    placeholder="10 digits"
                    {...err("mobile")}
                  />
                </Field>
                <Field label="Address" className="sm:col-span-2">
                  <textarea className="field resize-y" rows={3} maxLength={300} value={address} onChange={(e) => setAddress(e.target.value)} />
                </Field>
                <Field label="Purpose (taken for)" required>
                  <select className="field" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
                    {PURPOSES.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Number of students needed" error={errors.students}>
                  <input
                    className="field"
                    inputMode="numeric"
                    maxLength={3}
                    value={students}
                    onChange={(e) => setStudents(e.target.value.replace(/\D/g, ""))}
                    placeholder="e.g. 12"
                    {...err("students")}
                  />
                </Field>
                <Field label="Amount received (₹)" error={errors.amount}>
                  <input
                    className="field"
                    inputMode="decimal"
                    maxLength={13}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                    placeholder="optional, e.g. 500"
                    {...err("amount")}
                  />
                </Field>
                <Field label="Reason / details (optional)">
                  <input
                    className="field"
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Fatiha for Haji Saleem, 3rd day"
                  />
                </Field>
                <Field label="Date taken">
                  <DateInput className="field" value={takenDate} onChange={(e) => setTakenDate(e.target.value)} />
                </Field>
                <Field label="Time taken" error={errors.takenTime}>
                  <input type="time" className="field" value={takenTime} onChange={(e) => setTakenTime(e.target.value)} {...err("takenTime")} />
                </Field>
                <Field label="Next dawat date" error={errors.nextDate}>
                  <DateInput className="field" value={nextDate} onChange={(e) => setNextDate(e.target.value)} />
                </Field>
                <Field label="Next dawat time" error={errors.nextTime}>
                  <input type="time" className="field" value={nextTime} onChange={(e) => setNextTime(e.target.value)} {...err("nextTime")} />
                </Field>
                <Field label="Notes (optional)" className="sm:col-span-2">
                  <input className="field" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} />
                </Field>
              </div>

              {/* honeypot: hidden from people, bots tend to fill it */}
              <div aria-hidden className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
                <label>
                  Website
                  <input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
                </label>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button type="submit" disabled={busy} className={btnSolid}>
                  {busy ? "Sending…" : "Send Request"}
                </button>
                <p className="text-xs text-muted">This is a request. The office will call to confirm the details.</p>
              </div>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
