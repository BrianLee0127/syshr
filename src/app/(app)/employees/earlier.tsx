"use client";
import { useState } from "react";
import type { EmployeeRow } from "@/lib/data";
import { MONTHS, rm } from "@/lib/format";
import { SOCSO_NOTE } from "@/lib/payroll/form-e";

const COLUMNS = [["gross", "Gross pay"], ["bik", "BIK"], ["epf", "Employee EPF"], ["pcb", "PCB paid"], ["socso", "SOCSO"]] as const;
type Line = Record<(typeof COLUMNS)[number][0], string>;
const BLANK: Line = { gross: "", bik: "", epf: "", pcb: "", socso: "" };
const shown = (sen: number) => (sen ? (sen / 100).toFixed(2) : "");
const sen = (v: string) => Math.round(Number(v.replace(/,/g, "")) * 100) || 0;

/** Pay earlier in the year that was not run here, month by month. Unticked, nothing is sent, so saving clears it. */
export function EarlierFields({ e }: { e?: EmployeeRow }) {
  const saved = e?.opening_months ?? [];
  // Totals keyed in before the month table existed stay as they are until the table is opened
  const [totalsOnly, setTotalsOnly] = useState(!!e?.opening_year && !saved.length);
  const [on, setOn] = useState(!!e?.opening_year);
  const [year, setYear] = useState(String(e?.opening_year ?? ""));
  const [from, setFrom] = useState(saved[0]?.month ?? 1);
  const [to, setTo] = useState(saved.at(-1)?.month ?? 0);
  const [lines, setLines] = useState<Record<number, Line>>(() =>
    Object.fromEntries(saved.map((m) => [m.month, { gross: shown(m.gross), bik: shown(m.bik), epf: shown(m.epf), pcb: shown(m.pcb), socso: m.socso == null ? "" : (m.socso / 100).toFixed(2) }])));
  const months = to ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : [];
  const line = (m: number) => lines[m] ?? BLANK;
  const tick = (checked: boolean) => { setOn(checked); setTotalsOnly(false); };

  return (
    <>
      <h2>Earlier pay this year, not run in this system</h2>
      <label className="tick"><input type="checkbox" checked={on} onChange={(x) => tick(x.target.checked)} />This employee was paid in earlier months of the year, outside this system</label>
      {on && totalsOnly && (
        <div className="earlier">
          <input type="hidden" name="earlierKeep" value="1" />
          <p className="soft">Saved as totals for {e!.opening_year}: taxable pay RM {rm(e!.opening_gross)}, employee EPF RM {rm(e!.opening_epf)}, PCB RM {rm(e!.opening_pcb)}.</p>
          <button type="button" className="plain" onClick={() => setTotalsOnly(false)}>Replace with month by month</button>
        </div>
      )}
      {on && !totalsOnly && (
        <div className="earlier">
          <p className="soft">Needed so PCB is right. Use the figures on the old payslips.</p>
          <div className="grid">
            <label>Year<input name="earlierYear" inputMode="numeric" value={year} onChange={(x) => setYear(x.target.value)} required /></label>
            <label>From<select aria-label="From month" value={from} onChange={(x) => { const v = Number(x.target.value); setFrom(v); if (to && to < v) setTo(v); }}>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
            <label>To<select aria-label="To month" value={to || ""} required onChange={(x) => { const v = Number(x.target.value); setTo(v); if (v < from) setFrom(v); }}>
              <option value="" disabled>Choose</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
          </div>
          {months.length > 0 && (
            <>
              <table>
                <thead><tr><th>Month</th>{COLUMNS.map(([k, name]) => <th key={k}>{name} (RM){k === "socso" && <small>({SOCSO_NOTE})</small>}</th>)}</tr></thead>
                <tbody>{months.map((m, i) => (
                  <tr key={m}>
                    <th scope="row">{MONTHS[m - 1]}<input type="hidden" name="earlierMonth" value={m} />
                      {i === 0 && months.length > 1 && <button type="button" className="plain" onClick={() => setLines({ ...lines, ...Object.fromEntries(months.map((x) => [x, line(m)])) })}>Copy to all months</button>}</th>
                    {COLUMNS.map(([k, name]) => (
                      <td key={k} data-label={k === "socso" ? SOCSO_NOTE : name}><input name={`earlier_${k}`} aria-label={`${MONTHS[m - 1]} ${name}`} inputMode="decimal" value={line(m)[k]} required={k === "gross"}
                        onChange={(x) => setLines({ ...lines, [m]: { ...line(m), [k]: x.target.value } })} /></td>
                    ))}
                  </tr>
                ))}</tbody>
                <tfoot><tr><th scope="row">Total</th>{COLUMNS.map(([k, name]) => <td key={k} data-label={k === "socso" ? SOCSO_NOTE : name}>{rm(months.reduce((t, m) => t + sen(line(m)[k]), 0))}</td>)}</tr></tfoot>
              </table>
              <p className="soft">Gross pay is without BIK. Leave BIK, EPF or PCB blank if none. For SOCSO, add together the employee&apos;s SOCSO, EIS and SKBBK (LINDUNG 24 Jam). It is for Borang E only and does not change PCB.</p>
            </>
          )}
        </div>
      )}
    </>
  );
}
