import Link from "next/link";
import { notFound } from "next/navigation";
import { saveFormE } from "../../../actions";
import { Form } from "../../../form";
import { BackToTop } from "../../../top";
import { Person, Pill } from "../../parts";
import { formEYears, loadFormE } from "@/lib/data";
import { dayName, monthName, rm } from "@/lib/format";
import { JOB_STATUS, LAYOUT_YEAR, SOCSO_NOTE, filingDates, filingState, ready } from "@/lib/payroll/form-e";

const AMOUNTS = [["gross", "Gross"], ["bik", "BIK"], ["epf", "EPF"], ["pcb", "PCB"], ["socso", "SOCSO"]] as const;

export default async function FormEPage({ params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  const [data, years] = await Promise.all([loadFormE(year), formEYears()]);
  if (!data) notFound();
  const { form, company } = data;
  const todo = form.rows.filter((r) => r.problems.length);
  const notes = form.rows.filter((r) => r.notes.length);
  const done = ready(form, company.employer_tin);
  const next = Number(year) + 1;
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Malaysia
  const counts: [string, string, number | string][] = [
    ["A1", `Employees on 31 December ${year}`, form.atYearEnd], ["A2", "Employees with PCB", form.withPcb],
    ["A3", "New employees", form.joined], ["A4", "Employees who left", form.ceased],
  ];
  return (
    <>
      <div className="between"><h1>Borang E {year}</h1><Link className="button plain" href={`/print/form-e/${year}`}>View or print</Link></div>
      {years.length > 1 && <div className="tabs years">{years.map((y) => <Link key={y} href={`/form-e/${y}`} aria-current={y === year ? "page" : undefined}>{y}</Link>)}</div>}

      <div className="card">
        <h2>{done ? "Ready to submit" : "To complete first"}</h2>
        {done && <p className="soft">All the figures are in. Check them against your records, then follow the steps at the bottom.</p>}
        {!company.employer_tin && <div className="notice">Key in the employer&apos;s E number below.</div>}
        {form.drafts.map((m) => <div key={m} className="notice">{monthName(m)} is still a draft. Finalise it, so its pay is counted.</div>)}
        {todo.map((r) => <div key={r.id} className="notice"><Link href={`/employees/${r.id}`}>{r.name}</Link>: {r.problems.join(" ")}</div>)}
        {todo.length > 0 && <p className="soft">Open the employee, tick &quot;This employee was paid in earlier months&quot; at the bottom, and key in each month from the old payslips.</p>}
        {notes.length > 0 && <><h3>Please check</h3><ul className="soft">{notes.map((r) => <li key={r.id}><Link href={`/employees/${r.id}`}>{r.name}</Link>: {r.notes.join(" ")}</li>)}</ul></>}
      </div>

      <div className="card">
        <h2>Number of employees (Part A)</h2>
        <table><tbody>{counts.map(([no, label, n]) => <tr key={no}><th scope="row">{no}</th><td>{label}</td><td className="num"><strong>{n}</strong></td></tr>)}</tbody></table>
        <p className="soft foot">A5, employees who left Malaysia, is not tracked here. Enter 0 in MyTax if there were none.</p>
      </div>

      <div className="card">
        <h2>Details LHDN asks for</h2>
        <Form action={saveFormE.bind(null, Number(year))} submit="Save">
          <div className="grid"><label>Employer&apos;s E number<input name="employer_tin" inputMode="numeric" defaultValue={company.employer_tin} placeholder="0123456708" />
            <small>10 digits, without the letter E. It is on your PCB receipts and in MyTax.</small></label></div>
          <div className="year-rows">{form.rows.map((r) => (
            <div key={r.id}>
              <Person name={r.name}><strong>{r.name}</strong></Person>
              <label>Status<select name={`status-${r.id}`} defaultValue={r.status}>{JOB_STATUS.map((s, i) => <option key={s} value={i + 1}>{s}</option>)}</select></label>
              {r.left ? <div><small className="soft">Left on</small><div>{dayName(r.end)}</div></div>
                : <label>Retires or contract ends<input type="date" name={`end-${r.id}`} defaultValue={r.end} required /></label>}
              {r.relief > 0 && <label>Number of children<input type="number" min={1} max={30} name={`children-${r.id}`} defaultValue={r.children} required /></label>}
            </div>
          ))}</div>
          <p className="soft">For a company director, choose &quot;Management&quot;. The retirement date is filled in as the 60th birthday. Change it if the contract says otherwise.</p>
        </Form>
      </div>

      <div className="card">
        <h2>Amounts for the year (RM)</h2>
        <table className="stack amounts">
          <thead><tr><th>Employee</th>{AMOUNTS.map(([k, name]) => <th key={k} className="num">{name}{k === "socso" && <small>({SOCSO_NOTE})</small>}</th>)}</tr></thead>
          <tbody>{form.rows.map((r) => (
            <tr key={r.id}><td><Person name={r.name}><Link href={`/employees/${r.id}`}>{r.name}</Link></Person></td>
              {AMOUNTS.map(([k, name]) => <td key={k} className="num" data-label={k === "socso" ? SOCSO_NOTE : name}>{rm(r[k])}</td>)}</tr>
          ))}</tbody>
          <tfoot><tr><td>Total</td>{AMOUNTS.map(([k, name]) => <td key={k} className="num" data-label={k === "socso" ? SOCSO_NOTE : name}>{rm(form.rows.reduce((t, r) => t + r[k], 0))}</td>)}</tr></tfoot>
        </table>
        <p className="soft foot">Gross includes benefits in kind (BIK), as LHDN asks. EPF, PCB and SOCSO are the employee&apos;s share. Claims and advances are not counted.</p>
      </div>

      <div className="card">
        <h2>When to submit</h2>
        <table className="when">
          <thead><tr><th>What</th><th>Opens</th><th>Last day</th><th>Today</th></tr></thead>
          <tbody>{filingDates(Number(year)).map((d) => {
            const state = filingState(d, today);
            return <tr key={d.what}><th scope="row">{d.what}</th><td data-label="Opens">{dayName(d.opens)}</td><td data-label="Last day">{dayName(d.closes)}</td><td><Pill tone={state === "Open now" ? "good" : state === "Not open yet" ? "off" : "wait"}>{state}</Pill></td></tr>;
          })}</tbody>
        </table>
        <p className="soft foot">{Number(year) === LAYOUT_YEAR ? "Dates are from LHDN's filing programme." : `These are the usual dates. LHDN confirms the dates for ${next} around the end of ${year}.`} If you miss the CP8D date, you can still upload the file in MyTax until 31 March {next}, with Borang E.</p>
      </div>

      <div className="card">
        <h2>How to submit</h2>
        {Number(year) !== LAYOUT_YEAR && <div className="notice">The file follows LHDN&apos;s {LAYOUT_YEAR} layout. Check that LHDN has not changed it for {year}.</div>}
        <ol>
          <li>Download the employee list file (CP8D).
            <div className="actions">{done ? <a className="button" href={`/form-e/${year}/file`} download>Download CP8D file</a> : <span className="soft">The button appears here when everything above is complete.</span>}</div></li>
          <li>Sign in to MyTax (mytax.hasil.gov.my), then ezHASiL Services, then e-Data Praisi/e-CP8D, and upload the file. Do not rename it.</li>
          <li>From 1 March {next}, open e-Filing in MyTax, then e-E, and fill in the Part A numbers from this page.</li>
        </ol>
        <p className="soft">LHDN only accepts Borang E online, so the printed copy is for your own records.</p>
      </div>
      <BackToTop />
    </>
  );
}
