import { useState } from "react";
import type { PageProps } from "./db";
import Payroll from "./Payroll";
import StaffPayroll from "./StaffPayroll";

/**
 * One place for every salary: teachers and non-teaching staff.
 * (Teacher salary = Payroll.tsx, non-teaching staff salary = StaffPayroll.tsx.)
 */
export default function Salary(props: PageProps) {
  const [tab, setTab] = useState<"teachers" | "staff">("teachers");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["teachers", "Teachers"],
            ["staff", "Non-teaching staff"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`px-4 py-2 text-[11px] uppercase tracking-[0.16em] transition ${tab === k ? "bg-ink text-paper" : "border border-line text-muted hover:border-gold"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === "teachers" ? <Payroll {...props} /> : <StaffPayroll {...props} />}
    </div>
  );
}
