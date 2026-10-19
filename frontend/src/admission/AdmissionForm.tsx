import { useRef, useState, type ChangeEvent, type ReactNode } from "react";
import {
  DOCUMENTS,
  MEDIUMS,
  ORG,
  PARENT_TERMS,
  PROGRAMMES,
  STANDARDS,
  STUDENT_TERMS,
  SUBJECTS,
  TERMS_VERSION,
} from "../content";
import DocumentsStep from "./DocumentsStep";
import { TermsBody, TermsLangPicker, useTermsLang } from "./termsLang";
import {
  EITHER_DOCS,
  calcAge,
  digits,
  docRequired,
  emptyDraft,
  hasDoc,
  nextAppNo,
  resizeImage,
  saveApplication,
  type AddressInfo,
  type Application,
  type DocFile,
  type Draft,
  type EducationInfo,
  type ParentInfo,
  type StudentInfo,
} from "./data";

const STEPS = [
  { key: "student", label: "Student", title: "Applicant / Student Information" },
  { key: "address", label: "Address", title: "Address Information" },
  { key: "parents", label: "Parents / Guardian", title: "Parents / Guardian Information" },
  { key: "education", label: "Education", title: "Educational Details" },
  { key: "program", label: "Programme", title: "Selected Program" },
  { key: "documents", label: "Documents", title: "Upload Documents" },
  { key: "declaration", label: "Declarations", title: "Declarations" },
];

const CERTS = ["Hifz", "Alimiyat", "Nazra", "Qira'at"];
const YEARS = Array.from({ length: 17 }, (_, i) => String(2026 - i));

import { SERVER, errorText } from "../api/client";
import { submitApplicationRemote } from "../api/public";
import { toast } from "../portal/ui";
import { DateInput } from "../DateInput";

type Errors = Record<string, string>;
type EduText = Exclude<keyof EducationInfo, "certificates">;
type Who = "father" | "mother";

function validate(step: number, d: Draft): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!d.student.fullName.trim()) e["student.fullName"] = "Please enter the student's full name";
    if (!d.student.dob) e["student.dob"] = "Date of birth is required";
    if (!d.student.gender) e["student.gender"] = "Please select gender";
    if (digits(d.student.contact).length !== 10) e["student.contact"] = "Enter a 10-digit mobile number";
    if (d.student.email && !/^\S+@\S+\.\S+$/.test(d.student.email)) e["student.email"] = "Enter a valid email address";
    if (!d.student.photo) e["student.photo"] = "Student photograph is required";
  }
  if (step === 1) {
    if (!d.address.address.trim()) e["address.address"] = "Address is required";
    if (!d.address.city.trim()) e["address.city"] = "City is required";
    if (!d.address.district.trim()) e["address.district"] = "District is required";
    if (!d.address.state.trim()) e["address.state"] = "State is required";
    if (digits(d.address.pin).length !== 6) e["address.pin"] = "Enter a 6-digit PIN code";
  }
  if (step === 2) {
    if (!d.father.fullName.trim()) e["father.fullName"] = "Father's / guardian's name is required";
    if (digits(d.father.mobile).length !== 10) e["father.mobile"] = "Enter a 10-digit mobile number";
    if (!d.mother.fullName.trim()) e["mother.fullName"] = "Mother's name is required";
    if (d.mother.mobile && digits(d.mother.mobile).length !== 10) e["mother.mobile"] = "Enter a 10-digit mobile number";
    (["father", "mother"] as Who[]).forEach((who) => {
      const a = digits(d[who].aadhaar);
      if (a && a.length !== 12) e[`${who}.aadhaar`] = "Aadhaar must be 12 digits";
      const p = d[who].pan.trim();
      if (p && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(p)) e[`${who}.pan`] = "PAN format: ABCDE1234F";
    });
    if (!d.father.pan.trim() && !d.mother.pan.trim()) {
      e.pan = "At least one PAN card of Father or Mother is required";
    }
  }
  if (step === 3) {
    if (!d.education.hasMadrasa) e["education.hasMadrasa"] = "Please select Yes or No";
    if (d.education.hasMadrasa === "Yes" && !d.education.prevMadrasa.trim()) {
      e["education.prevMadrasa"] = "Madrasa name is required";
    }
    if (!d.education.modern) e["education.modern"] = "Please select Yes or No";
    if (d.education.modern === "Yes" && !d.education.schoolName.trim()) {
      e["education.schoolName"] = "School name is required";
    }
  }
  if (step === 4 && !d.program) e.program = "Please select a programme";
  if (step === 5) {
    DOCUMENTS.forEach((name) => {
      if (EITHER_DOCS.includes(name)) return;
      if (docRequired(d, name) && !hasDoc(d, name)) e[`doc.${name}`] = "Please upload this document";
    });
    if (!EITHER_DOCS.some((n) => hasDoc(d, n))) {
      e["doc.either"] = "Please upload either the Ration Card or the Electricity Bill (any one)";
    }
  }
  if (step === 6) {
    if (!d.declarations.student) e["decl.student"] = "The student declaration must be accepted";
    if (!d.declarations.parent) e["decl.parent"] = "The parent / guardian declaration must be accepted";
  }
  return e;
}

function Field({
  label,
  required,
  error,
  className = "",
  group = false,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  group?: boolean;
  children: ReactNode;
}) {
  const inner = (
    <>
      <span className="block text-[11px] uppercase tracking-[0.16em] text-muted">
        {label}
        {required && <span className="text-gold"> *</span>}
      </span>
      <div className="mt-2">{children}</div>
      {error && <span data-error className="mt-1.5 block text-xs text-clay">{error}</span>}
    </>
  );
  return group ? <div className={className}>{inner}</div> : <label className={`block ${className}`}>{inner}</label>;
}

function Toggle({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`filter-chip text-[11px] uppercase tracking-[0.16em] ${value === o ? "on" : ""}`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function SubHead({ children }: { children: ReactNode }) {
  return <p className="mb-4 border-b-2 border-gold/60 pb-2 font-display text-xl text-sage-deep">{children}</p>;
}

export default function AdmissionForm({
  initialProgram = "",
  onSubmitted,
}: {
  initialProgram?: string;
  onSubmitted: (a: Application) => void;
}) {
  const [d, setD] = useState<Draft>(() => emptyDraft(initialProgram));
  const [step, setStep] = useState(0);
  const [maxStep, setMaxStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState("");
  const [termsLang, setTermsLangPref] = useTermsLang();
  const topRef = useRef<HTMLDivElement>(null);

  const scrollTop = () => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  /** on phones the error can be screens below the top of the form — bring it into view */
  const scrollToError = () =>
    window.setTimeout(() => {
      const el = topRef.current?.querySelector("[data-error]");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      else scrollTop();
    }, 60);

  const setStudent = (k: keyof StudentInfo, v: string) =>
    setD((p) => ({ ...p, student: { ...p.student, [k]: v } }));
  const setAddress = (k: keyof AddressInfo, v: string) =>
    setD((p) => ({ ...p, address: { ...p.address, [k]: v } }));
  const setParent = (who: Who, k: keyof ParentInfo, v: string) =>
    setD((p) =>
      who === "father" ? { ...p, father: { ...p.father, [k]: v } } : { ...p, mother: { ...p.mother, [k]: v } }
    );
  const setEdu = (k: EduText, v: string) => setD((p) => ({ ...p, education: { ...p.education, [k]: v } }));
  /** madrasa Yes / No — choosing "No" clears the madrasa details so nothing stale is submitted */
  const setHasMadrasa = (v: string) =>
    setD((p) => ({
      ...p,
      education:
        v === "No"
          ? { ...p.education, hasMadrasa: v, prevMadrasa: "", yearLast: "", course: "", certificates: [] }
          : { ...p.education, hasMadrasa: v },
    }));
  const toggleCert = (c: string) =>
    setD((p) => {
      const list = p.education.certificates;
      const next = list.includes(c) ? list.filter((x) => x !== c) : [...list, c];
      return { ...p, education: { ...p.education, certificates: next } };
    });
  const setDoc = (name: string, file: DocFile) => {
    setD((p) => ({ ...p, documents: { ...p.documents, [name]: file } }));
    setErrors((x) => {
      const n = { ...x };
      delete n[`doc.${name}`];
      if (EITHER_DOCS.includes(name)) delete n["doc.either"];
      return n;
    });
  };
  const removeDoc = (name: string) =>
    setD((p) => {
      const docs = { ...p.documents };
      delete docs[name];
      return { ...p, documents: docs };
    });
  const setDecl = (who: "student" | "parent", on: boolean) =>
    setD((p) => {
      const at = on ? new Date().toISOString() : "";
      const decl =
        who === "student"
          ? { ...p.declarations, student: on, studentAt: at }
          : { ...p.declarations, parent: on, parentAt: at };
      return { ...p, declarations: decl };
    });

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoErr("Please choose an image file");
      return;
    }
    try {
      const url = await resizeImage(file);
      setStudent("photo", url);
      setPhotoErr("");
    } catch {
      setPhotoErr("Could not read this image");
    }
  };

  const goTo = (i: number) => {
    if (i > maxStep) return;
    setErrors({});
    setStep(i);
    scrollTop();
  };

  const next = () => {
    const e = validate(step, d);
    setErrors(e);
    if (Object.keys(e).length) {
      scrollToError();
      return;
    }
    const n = Math.min(step + 1, STEPS.length - 1);
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
    scrollTop();
  };

  const back = () => {
    setErrors({});
    setStep((s) => Math.max(0, s - 1));
    scrollTop();
  };

  const submit = () => {
    for (let i = 0; i < STEPS.length; i++) {
      const e = validate(i, d);
      if (Object.keys(e).length) {
        setErrors(e);
        setStep(i);
        scrollToError();
        return;
      }
    }
    setBusy(true);
    if (SERVER) {
      // goes to the server — Aadhaar, PAN and the documents are not kept in this browser afterwards
      submitApplicationRemote(d)
        .then((r) => onSubmitted({ ...d, appNo: r.appNo, submittedAt: r.submittedAt, status: "Under Review" }))
        .catch((e) => toast(errorText(e), "warn"))
        .finally(() => setBusy(false));
      return;
    }
    window.setTimeout(() => {
      const app: Application = {
        ...d,
        appNo: nextAppNo(),
        submittedAt: new Date().toISOString(),
        status: "Under Review",
      };
      saveApplication(app);
      setBusy(false);
      onSubmitted(app);
    }, 1200);
  };

  const selected = PROGRAMMES.find((p) => p.title === d.program);
  const docCount = DOCUMENTS.filter((x) => hasDoc(d, x)).length;
  const today = new Date().toISOString().slice(0, 10);

  const parentBlock = (who: Who) => {
    const p = d[who];
    return (
      <div className="border border-line bg-cream/60 p-4 sm:p-5">
        <SubHead>{who === "father" ? "Father's Details" : "Mother's Details"}</SubHead>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full Name" required error={errors[`${who}.fullName`]} className="sm:col-span-2">
            <input className="field" value={p.fullName} onChange={(e) => setParent(who, "fullName", e.target.value)} />
          </Field>
          <Field label="Occupation">
            <input
              className="field"
              value={p.occupation}
              placeholder={who === "father" ? "e.g. Business" : "e.g. Home Maker"}
              onChange={(e) => setParent(who, "occupation", e.target.value)}
            />
          </Field>
          <Field label={who === "mother" ? "Qualification (Optional)" : "Qualification"}>
            <input
              className="field"
              value={p.qualification}
              placeholder={who === "father" ? "e.g. Higher Secondary" : "e.g. Primary / Secondary (optional)"}
              onChange={(e) => setParent(who, "qualification", e.target.value)}
            />
          </Field>
          {who === "father" && (
            <Field label="Annual Income (₹)">
              <input
                className="field"
                inputMode="numeric"
                value={p.income}
                placeholder="e.g. 300000"
                onChange={(e) => setParent(who, "income", digits(e.target.value))}
              />
            </Field>
          )}
          <Field label="Mobile Number" required={who === "father"} error={errors[`${who}.mobile`]}>
            <input
              className="field"
              inputMode="numeric"
              maxLength={10}
              value={p.mobile}
              placeholder="10-digit mobile"
              onChange={(e) => setParent(who, "mobile", digits(e.target.value))}
            />
          </Field>
          <Field label="Aadhaar Number" error={errors[`${who}.aadhaar`]}>
            <input
              className="field"
              inputMode="numeric"
              maxLength={12}
              value={p.aadhaar}
              placeholder="12 digits"
              onChange={(e) => setParent(who, "aadhaar", digits(e.target.value))}
            />
          </Field>
          <Field label="PAN Number" error={errors[`${who}.pan`]}>
            <input
              className="field uppercase"
              maxLength={10}
              value={p.pan}
              placeholder="ABCDE1234F"
              onChange={(e) => setParent(who, "pan", e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            />
          </Field>
        </div>
      </div>
    );
  };

  return (
    <div ref={topRef} className="theme-emerald grid scroll-mt-28 gap-4 lg:grid-cols-[250px_1fr] lg:gap-8">
      {/* stepper */}
      <aside className="h-fit lg:sticky lg:top-28">
        <div className="border border-line bg-paper p-4 lg:p-5">
          <p className="eyebrow">Application · {Math.round(((step + 1) / STEPS.length) * 100)}%</p>
          <div className="mt-3 h-1 w-full bg-linen">
            <div
              className="h-full bg-sage transition-all duration-700"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            />
          </div>
          <ol className="mt-4 flex items-center justify-between gap-1 lg:mt-5 lg:flex-col lg:items-stretch lg:justify-start">
            {STEPS.map((s, i) => (
              <li key={s.key} className="shrink-0 lg:w-full">
                <button
                  type="button"
                  disabled={i > maxStep}
                  onClick={() => goTo(i)}
                  className={`flex items-center gap-3 p-0.5 text-left transition lg:w-full lg:px-2 lg:py-2 ${
                    i === step ? "lg:bg-cream" : "lg:hover:bg-cream/60"
                  } disabled:opacity-50`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center text-xs font-semibold transition lg:h-7 lg:w-7 ${
                      i < step
                        ? "bg-sage text-paper"
                        : i === step
                          ? "bg-gold text-paper"
                          : "border border-line text-muted"
                    }`}
                  >
                    {i < step ? "✓" : i + 1}
                  </span>
                  <span className={`hidden whitespace-nowrap text-sm lg:inline ${i === step ? "text-ink" : "text-muted"}`}>
                    {s.label}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-4 hidden border border-line bg-paper p-5 text-xs leading-6 text-muted lg:block">
          Need help? Write to <span className="break-all text-ink">{ORG.email}</span>
        </div>
      </aside>

      {/* panel */}
      <div className="relative border border-line bg-paper p-4 sm:p-6 md:p-10">
        {busy && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-paper/92 backdrop-blur-sm">
            <div className="text-center">
              <div className="mx-auto h-12 w-12 animate-spin border-2 border-line border-t-sage" />
              <p className="mt-6 font-display text-2xl text-ink">Generating your acknowledgement slip…</p>
              <p className="mt-1 text-sm text-muted">Please wait a moment</p>
            </div>
          </div>
        )}

        <div key={step} className="tab-panel">
          <p className="eyebrow">
            Step {step + 1} of {STEPS.length}
          </p>
          <h3 className="mt-2 font-display text-2xl text-ink sm:text-3xl md:text-4xl">{STEPS[step].title}</h3>
          <div className="mt-6 sm:mt-8">
            {step === 0 && (
              <div className="grid gap-6 md:grid-cols-[1fr_190px]">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full Name" required error={errors["student.fullName"]} className="sm:col-span-2">
                    <input
                      className="field"
                      value={d.student.fullName}
                      placeholder="e.g. Mohammad Ahmed"
                      onChange={(e) => setStudent("fullName", e.target.value)}
                    />
                  </Field>
                  <Field label="Date of Birth" required error={errors["student.dob"]}>
                    <DateInput className="field"
                      max={today}
                      value={d.student.dob}
                      onChange={(e) => setStudent("dob", e.target.value)}
                    />
                  </Field>
                  <Field label="Age">
                    <input className="field bg-cream" readOnly value={calcAge(d.student.dob)} placeholder="Auto-calculated" />
                  </Field>
                  <Field label="Gender" required group error={errors["student.gender"]}>
                    <Toggle options={["Male"]} value={d.student.gender} onChange={(v) => setStudent("gender", v)} />
                  </Field>
                  <Field label="Contact Number" required error={errors["student.contact"]}>
                    <input
                      className="field"
                      inputMode="numeric"
                      maxLength={10}
                      value={d.student.contact}
                      placeholder="10-digit mobile"
                      onChange={(e) => setStudent("contact", digits(e.target.value))}
                    />
                  </Field>
                  <Field label="Email Address" error={errors["student.email"]} className="sm:col-span-2">
                    <input
                      type="email"
                      className="field"
                      value={d.student.email}
                      placeholder="name@example.com"
                      onChange={(e) => setStudent("email", e.target.value)}
                    />
                  </Field>
                </div>
                <div className="order-first mx-auto w-36 text-center sm:w-40 md:order-last md:mx-0 md:w-auto md:text-left">
                  <span className="block text-[11px] uppercase tracking-[0.16em] text-muted">Student Photograph</span>
                  <label className="group mt-2 flex aspect-[4/5] cursor-pointer flex-col items-center justify-center overflow-hidden border border-dashed border-gold bg-cream text-center transition hover:bg-linen">
                    {d.student.photo ? (
                      <img src={d.student.photo} alt="Student" className="h-full w-full object-cover" />
                    ) : (
                      <span className="px-4">
                        <span className="mx-auto grid h-10 w-10 place-items-center border border-gold text-lg text-gold">+</span>
                        <span className="mt-3 block text-xs uppercase tracking-[0.16em] text-muted">Upload photo</span>
                        <span className="mt-1 block text-[11px] text-muted/80">Passport size</span>
                      </span>
                    )}
                    <input type="file" accept="image/*" className="hidden" onChange={onPhoto} />
                  </label>
                  {d.student.photo && (
                    <button
                      type="button"
                      onClick={() => setStudent("photo", "")}
                      className="mt-2 text-[11px] uppercase tracking-[0.16em] text-clay"
                    >
                      Remove photo
                    </button>
                  )}
                  {(photoErr || errors["student.photo"]) && (
                    <p data-error className="mt-2 text-xs text-clay">{photoErr || errors["student.photo"]}</p>
                  )}
                </div>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Address" required error={errors["address.address"]} className="sm:col-span-2">
                  <input
                    className="field"
                    value={d.address.address}
                    placeholder="House no., street"
                    onChange={(e) => setAddress("address", e.target.value)}
                  />
                </Field>
                <Field label="Mohalla / Area">
                  <input className="field" value={d.address.mohalla} placeholder="e.g. Noori Colony" onChange={(e) => setAddress("mohalla", e.target.value)} />
                </Field>
                <Field label="Corporation / Municipality">
                  <input
                    className="field"
                    value={d.address.corporation}
                    placeholder="e.g. Jalna Municipal Council"
                    onChange={(e) => setAddress("corporation", e.target.value)}
                  />
                </Field>
                <Field label="City" required error={errors["address.city"]}>
                  <input className="field" value={d.address.city} placeholder="e.g. Jalna" onChange={(e) => setAddress("city", e.target.value)} />
                </Field>
                <Field label="Taluqa">
                  <input className="field" value={d.address.taluqa} placeholder="e.g. Jalna" onChange={(e) => setAddress("taluqa", e.target.value)} />
                </Field>
                <Field label="District" required error={errors["address.district"]}>
                  <input className="field" value={d.address.district} placeholder="e.g. Jalna" onChange={(e) => setAddress("district", e.target.value)} />
                </Field>
                <Field label="State" required error={errors["address.state"]}>
                  <input className="field" value={d.address.state} onChange={(e) => setAddress("state", e.target.value)} />
                </Field>
                <Field label="PIN Code" required error={errors["address.pin"]}>
                  <input
                    className="field"
                    inputMode="numeric"
                    maxLength={6}
                    value={d.address.pin}
                    placeholder="e.g. 431203"
                    onChange={(e) => setAddress("pin", digits(e.target.value))}
                  />
                </Field>
              </div>
            )}

            {step === 2 && (
              <div>
                <div className="grid gap-5 lg:grid-cols-2">
                  {parentBlock("father")}
                  {parentBlock("mother")}
                </div>
                <div
                  data-error={errors.pan ? "" : undefined}
                  className={`mt-5 flex items-start gap-3 border-l-2 px-4 py-3 text-sm ${
                    errors.pan ? "border-clay bg-[#f6ebe1] text-clay" : "border-gold bg-cream text-muted"
                  }`}
                >
                  <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center border border-current text-[11px]">!</span>
                  At least one PAN card of Father or Mother is required.
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="border border-line bg-cream/60 p-4 sm:p-5">
                  <SubHead>Previous Madrasa Education</SubHead>
                  <div className="grid gap-4">
                    <Field label="Studied in a Madrasa Before?" required group error={errors["education.hasMadrasa"]}>
                      <Toggle options={["Yes", "No"]} value={d.education.hasMadrasa} onChange={setHasMadrasa} />
                    </Field>
                    {d.education.hasMadrasa === "Yes" && (
                    <>
                    <Field label="Previous Madrasa Name" required error={errors["education.prevMadrasa"]}>
                      <input
                        className="field"
                        value={d.education.prevMadrasa}
                        placeholder="e.g. Madrasa Faizul Uloom, Jalna"
                        onChange={(e) => setEdu("prevMadrasa", e.target.value)}
                      />
                    </Field>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Year Last Attended">
                        <select className="field" value={d.education.yearLast} onChange={(e) => setEdu("yearLast", e.target.value)}>
                          <option value="">Select</option>
                          {YEARS.map((y) => (
                            <option key={y}>{y}</option>
                          ))}
                        </select>
                      </Field>
                      <Field label="Course / Study Details">
                        <input
                          className="field"
                          value={d.education.course}
                          placeholder="e.g. Nazra & Tajweed"
                          onChange={(e) => setEdu("course", e.target.value)}
                        />
                      </Field>
                    </div>
                    <Field label="Certificates Submitted" group>
                      <div className="flex flex-wrap gap-2">
                        {CERTS.map((c) => {
                          const on = d.education.certificates.includes(c);
                          return (
                            <label
                              key={c}
                              className={`flex cursor-pointer items-center gap-2 border px-3 py-2 text-sm transition ${
                                on ? "border-sage bg-sage/10 text-ink" : "border-line bg-paper text-muted"
                              }`}
                            >
                              <input type="checkbox" className="h-4 w-4 accent-sage" checked={on} onChange={() => toggleCert(c)} />
                              {c}
                            </label>
                          );
                        })}
                      </div>
                    </Field>
                    </>
                    )}
                  </div>
                </div>
                <div className="border border-line bg-cream/60 p-4 sm:p-5">
                  <SubHead>Modern Education</SubHead>
                  <div className="grid gap-4">
                    <Field label="Studied in Modern School?" required group error={errors["education.modern"]}>
                      <Toggle options={["Yes", "No"]} value={d.education.modern} onChange={(v) => setEdu("modern", v)} />
                    </Field>
                    {d.education.modern === "Yes" && (
                      <div className="tab-panel grid gap-4">
                        <Field label="School Name" required error={errors["education.schoolName"]}>
                          <input
                            className="field"
                            value={d.education.schoolName}
                            placeholder="e.g. ZP High School, Jalna"
                            onChange={(e) => setEdu("schoolName", e.target.value)}
                          />
                        </Field>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field label="Medium">
                            <select className="field" value={d.education.medium} onChange={(e) => setEdu("medium", e.target.value)}>
                              <option value="">Select</option>
                              {MEDIUMS.map((m) => (
                                <option key={m}>{m}</option>
                              ))}
                            </select>
                          </Field>
                          <Field label="Standard / Class">
                            <select className="field" value={d.education.standard} onChange={(e) => setEdu("standard", e.target.value)}>
                              <option value="">Select</option>
                              {STANDARDS.map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          </Field>
                        </div>
                        <Field label="TC / Marksheet" group>
                          <Toggle
                            options={["Submitted", "Not Submitted"]}
                            value={d.education.tc}
                            onChange={(v) => setEdu("tc", v)}
                          />
                        </Field>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {step === 4 && (
              <div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {PROGRAMMES.map((p) => {
                    const on = d.program === p.title;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setD((x) => ({ ...x, program: p.title }))}
                        className={`relative flex gap-3 border p-3 text-left transition sm:gap-4 sm:p-4 ${p.featured ? "pb-9 sm:pb-4" : ""} ${
                          on
                            ? "border-sage bg-sage/10 shadow-[0_14px_30px_rgba(1,51,40,0.10)]"
                            : "border-line bg-paper hover:border-gold"
                        }`}
                      >
                        <img src={p.image} alt="" className="h-16 w-16 shrink-0 object-cover sm:h-20 sm:w-20" />
                        <div className="min-w-0 pr-6">
                          <p className="text-[10px] uppercase tracking-[0.2em] text-gold">{p.level}</p>
                          <p className="font-display text-xl leading-tight text-ink">{p.title}</p>
                          <p className="urdu text-sm text-sage-deep" style={{ lineHeight: 1.9 }}>
                            {p.ar}
                          </p>
                        </div>
                        <span
                          className={`absolute right-3 top-3 grid h-6 w-6 place-items-center text-xs ${
                            on ? "bg-sage text-paper" : "border border-line text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        {p.featured && (
                          <span className="absolute bottom-3 right-3 bg-gold px-2 py-0.5 text-[9px] uppercase tracking-[0.18em] text-paper">
                            Featured
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {selected && (
                  <div key={selected.id} className="tab-panel mt-5 border-l-2 border-gold bg-cream px-4 py-3 text-sm leading-7 text-muted">
                    <span className="font-semibold text-ink">{selected.title}:</span> {selected.text}
                  </div>
                )}
                {errors.program && <p data-error className="mt-3 text-xs text-clay">{errors.program}</p>}

                {/* compulsory modern subjects — always selected, cannot be changed */}
                <div className="mt-6 border border-line bg-cream/60 p-4 sm:p-5">
                  <SubHead>Other Subjects — Compulsory for Every Student</SubHead>
                  <p className="mb-4 text-sm leading-6 text-muted">
                    Along with Deeni education, these subjects are compulsory and are selected automatically.
                  </p>
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {SUBJECTS.map((x) => (
                      <li key={x.en} className="flex items-center gap-2 border border-sage bg-sage/10 px-3 py-2 text-sm text-ink">
                        <span className="grid h-5 w-5 shrink-0 place-items-center bg-sage text-[11px] text-paper">✓</span>
                        <span>{x.en}</span>
                        <span className="urdu ml-auto text-sm text-sage-deep" style={{ lineHeight: 1.6 }}>{x.ar}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {step === 5 && (
              <DocumentsStep
                d={d}
                errors={errors}
                onSet={setDoc}
                onRemove={removeDoc}
                onGoPhoto={() => goTo(0)}
              />
            )}

            {step === 6 && (
              <div>
                <TermsLangPicker lang={termsLang} onChange={setTermsLangPref} />
                <div className="grid gap-5 lg:grid-cols-2">
                  {(
                    [
                      ["student", "Student Declaration", STUDENT_TERMS, "Student"],
                      ["parent", "Parent / Guardian Declaration", PARENT_TERMS, "Parent / Guardian"],
                    ] as const
                  ).map(([who, title, , label]) => (
                    <div key={who} className="flex flex-col border border-line bg-cream/60">
                      <div className="border-b border-line bg-paper px-5 py-3">
                        <p className="font-display text-xl text-sage-deep">{title}</p>
                        <p className="text-[10px] uppercase tracking-[0.18em] text-muted">
                          Terms &amp; Conditions · Version {TERMS_VERSION}
                        </p>
                      </div>
                      <div className="max-h-52 flex-1 overflow-y-auto py-4 pl-5 pr-5 text-[13px] leading-6 text-muted">
                        <TermsBody who={who} lang={termsLang} olClass="list-decimal space-y-2 pl-5" urClass="pr-5 pl-0" />
                      </div>
                      <label className="flex cursor-pointer items-start gap-3 border-t border-line bg-paper px-5 py-4 text-sm text-ink">
                        <input
                          type="checkbox"
                          className="mt-1 h-4 w-4 shrink-0 accent-sage"
                          checked={d.declarations[who]}
                          onChange={(e) => setDecl(who, e.target.checked)}
                        />
                        <span>
                          I have read and understood the {label} Terms &amp; Conditions and agree to abide by them.
                        </span>
                      </label>
                      {errors[`decl.${who}`] && <p data-error className="bg-paper px-5 pb-4 text-xs text-clay">{errors[`decl.${who}`]}</p>}
                    </div>
                  ))}
                </div>
                <div className="mt-6 grid gap-px border border-line bg-line sm:grid-cols-3">
                  {[
                    ["Student", d.student.fullName || "—"],
                    ["Programme", d.program || "—"],
                    ["Documents", `${docCount} uploaded`],
                  ].map(([k, v]) => (
                    <div key={k} className="bg-paper px-4 py-3">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-muted">{k}</p>
                      <p className="mt-1 text-sm font-medium text-ink">{v}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 z-[5] -mx-4 -mb-4 mt-8 flex items-center justify-between gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur sm:static sm:z-auto sm:mx-0 sm:mb-0 sm:mt-10 sm:gap-4 sm:bg-transparent sm:px-0 sm:py-0 sm:pt-6 sm:backdrop-blur-none">
          <button
            type="button"
            onClick={back}
            disabled={step === 0}
            className="shrink-0 border border-line px-4 py-3 text-[11px] uppercase tracking-[0.14em] text-muted transition hover:border-gold disabled:opacity-40 sm:px-6 sm:text-[12px] sm:tracking-[0.2em]"
          >
            ← Back
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={next}
              className="flex-1 bg-sage px-5 py-3 text-[11px] uppercase tracking-[0.14em] text-paper transition hover:bg-sage-deep sm:flex-none sm:px-7 sm:text-[12px] sm:tracking-[0.2em]"
            >
              Continue →
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="flex-1 bg-gold px-5 py-3 text-[11px] uppercase tracking-[0.14em] text-paper transition hover:bg-[#b8933f] sm:flex-none sm:px-7 sm:text-[12px] sm:tracking-[0.2em]"
            >
              Submit<span className="hidden min-[380px]:inline"> Application</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
