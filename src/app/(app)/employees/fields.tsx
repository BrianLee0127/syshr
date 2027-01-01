"use client";
import { useState } from "react";
import type { EmployeeRow } from "@/lib/data";
import { USUAL_OT_HOURS_PER_DAY } from "@/lib/payroll/engine";

const digits = (v: string) => v.replace(/\D/g, "");
const amount = (sen?: number) => (sen ? (sen / 100).toFixed(2) : "");

/** Birth date from the first six IC digits; the century is the latest one that is not in the future. */
function dobFromIc(ic: string) {
  const d = digits(ic);
  if (d.length < 6) return "";
  const now = new Date().toISOString().slice(0, 10);
  for (const c of ["20", "19"]) {
    const v = `${c}${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 6)}`;
    const t = new Date(v + "T00:00:00Z");
    if (!isNaN(+t) && t.toISOString().slice(0, 10) === v && v <= now) return v;
  }
  return "";
}

export function EmployeeFields({ e }: { e?: EmployeeRow }) {
  const [dob, setDob] = useState(e?.date_of_birth ?? "");
  const [ic, setIc] = useState(e?.ic_no ?? "");
  const [socso, setSocso] = useState(e?.socso_no || e?.ic_no || "");
  const typeIc = (v: string) => {
    const d = dobFromIc(v);
    if (d) setDob(d);
    if (!socso || socso === digits(ic)) setSocso(digits(v)); // keep a different number that was typed by hand
    setIc(v);
  };
  return (
    <>
      <h2>Details</h2>
      <div className="grid">
        <label>Full name (as in IC)<input name="full_name" defaultValue={e?.full_name} required /></label>
        <label>IC no.<input name="ic_no" inputMode="numeric" value={ic} required onChange={(x) => typeIc(x.target.value)} /></label>
        <label>Date of birth<input type="date" name="date_of_birth" value={dob} onChange={(x) => setDob(x.target.value)} required /></label>
        <label>Nationality<select name="nationality" defaultValue={e?.nationality ?? "citizen"}><option value="citizen">Malaysian</option><option value="pr">Permanent resident</option></select></label>
        <label>Join date<input type="date" name="join_date" defaultValue={e?.join_date} required /></label>
        {e ? <label>Resign date<input type="date" name="resign_date" defaultValue={e.resign_date ?? ""} /></label>
          : <label>Basic salary (RM a month)<input name="basic" inputMode="decimal" required /></label>}
        <label>Usual OT hours a day<input name="ot_hours_per_day" inputMode="decimal" defaultValue={e?.ot_hours_per_day ?? USUAL_OT_HOURS_PER_DAY} />
          <small>Multiplied by the days worked each month. Use 0 for no OT.</small></label>
      </div>
      <h2>Statutory</h2>
      <div className="grid">
        <label>SKBBK (LINDUNG 24 Jam)
          <select name="skbbk" defaultValue={e ? (e.skbbk ? "yes" : "no") : ""} required>
            <option value="" disabled>Choose</option><option value="yes">Yes, deduct</option><option value="no">No, opted out</option>
          </select>
          <small>If no, keep the signed release form.</small></label>
        <label>SOCSO category<select name="socso_category" defaultValue={e?.socso_category ?? 1}><option value="1">1: normal, under 60</option><option value="2">2: employer share only</option></select></label>
        <label>EPF (KWSP) no.<input name="epf_no" defaultValue={e?.epf_no} /></label>
        <label>SOCSO no.<input name="socso_no" value={socso} onChange={(x) => setSocso(x.target.value)} />
          <small>Same as the IC number. Change it only if PERKESO gave a different one.</small></label>
        <label>Income tax no.<input name="tax_no" defaultValue={e?.tax_no} /></label>
        <label>Marital status<select name="marital_status" defaultValue={e?.marital_status ?? "single"}><option value="single">Single</option><option value="married">Married</option><option value="divorced_widowed">Divorced or widowed</option></select></label>
        <label>Spouse working?<select name="spouse_working" defaultValue={e?.spouse_working ? "yes" : "no"}><option value="no">No, or not married</option><option value="yes">Yes</option></select></label>
        <label>Children claimed for tax<input type="number" min={0} max={30} name="children" defaultValue={e?.children ?? 0} />
          <small>Count a child aged 18+ in a diploma or degree course, or a disabled child, as 4.</small></label>
      </div>
      <h2>Bank</h2>
      <div className="grid">
        <label>Bank<input name="bank_name" defaultValue={e?.bank_name} /></label>
        <label>Account no.<input name="bank_account" defaultValue={e?.bank_account} /></label>
      </div>
      <h2>Benefit in kind</h2>
      <p className="soft">For a company car, phone or similar that is taxable. It is counted for PCB only, every month of that year, and never added to the pay. Enter it again each January. Leave blank if none.</p>
      <div className="grid">
        <label>Year<input name="bik_year" inputMode="numeric" defaultValue={e?.bik_year ?? ""} /></label>
        <label>Amount a month (RM)<input name="bik_month" inputMode="decimal" defaultValue={amount(e?.bik_month)} /></label>
      </div>
      <h2>Earlier pay this year, not run in this system</h2>
      <p className="soft">For a new joiner, or if you start using this system mid-year. Needed for PCB. Otherwise leave blank.</p>
      <div className="grid">
        <label>Year<input name="opening_year" inputMode="numeric" defaultValue={e?.opening_year ?? ""} /></label>
        <label>Taxable pay (RM)<input name="opening_gross" inputMode="decimal" defaultValue={amount(e?.opening_gross)} />
          <small>Gross pay plus benefit in kind for those months.</small></label>
        <label>Employee EPF (RM)<input name="opening_epf" inputMode="decimal" defaultValue={amount(e?.opening_epf)} /></label>
        <label>PCB paid (RM)<input name="opening_pcb" inputMode="decimal" defaultValue={amount(e?.opening_pcb)} /></label>
      </div>
    </>
  );
}
