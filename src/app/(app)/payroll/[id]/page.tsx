import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRun, finaliseRun, reopenRun, savePublicHolidays, updateEmployeeList } from "../../../actions";
import { Form } from "../../../form";
import { loadRun } from "@/lib/data";
import { monthName, rm } from "@/lib/format";
import { OT_DIVISOR_DAYS, type PayResult } from "@/lib/payroll/engine";

const COLS: [string, (r: PayResult) => number][] = [
  ["OT hours", (r) => r.otHours * 100], ["Gross", (r) => r.gross], ["EPF", (r) => r.epfEmployee], ["SOCSO", (r) => r.socsoEmployee], ["SKBBK", (r) => r.skbbk],
  ["EIS", (r) => r.eisEmployee], ["PCB", (r) => r.pcb], ["Other", (r) => r.totalDeductions - r.epfEmployee - r.socsoEmployee - r.skbbk - r.eisEmployee - r.pcb],
  ["Net pay", (r) => r.net], ["Employer cost", (r) => r.employerCost],
];

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadRun(id);
  if (!data) notFound();
  const { run, slips, notes } = data;
  const draft = run.status === "draft";
  const sum = (f: (r: PayResult) => number) => slips.reduce((t, s) => t + f(s.result), 0);
  const pay: [string, number][] = [
    ["EPF (KWSP), employer and employee", sum((r) => r.epfEmployee + r.epfEmployer)],
    ["SOCSO, employer and employee", sum((r) => r.socsoEmployee + r.socsoEmployer)],
    ["SKBBK", sum((r) => r.skbbk)], ["EIS, employer and employee", sum((r) => r.eisEmployee + r.eisEmployer)],
    ["PCB", sum((r) => r.pcb)],
  ];
  return (
    <>
      <div className="between">
        <h1>{monthName(run.month)} <span className="soft">({draft ? "draft" : "finalised"})</span></h1>
        <div className="actions">
          <a className="button plain" href={`/payroll/${id}/csv`}>Download summary (Excel CSV)</a>
          <Link className="button" href={`/print/${id}`}>{draft ? "Preview payslips" : "Payslips"}</Link>
        </div>
      </div>
      {notes.map((n) => <div key={n} className="notice">{n}</div>)}
      {slips.flatMap((s) => s.result.errors.map((m) => <div key={s.id + m} className="notice bad">{s.who.full_name}: {m}</div>))}
      {slips.flatMap((s) => s.result.warnings.map((m) => <div key={s.id + m} className="notice">{s.who.full_name}: {m}</div>))}
      <div className="card">
        {draft ? (
          <Form action={savePublicHolidays.bind(null, id)} submit="Save" className="row">
            <label>Public holidays not worked<input key={run.public_holidays} type="number" min={0} max={9} name="public_holidays" defaultValue={run.public_holidays} required /><small>Count Monday to Saturday only.</small></label>
          </Form>
        ) : <p>Public holidays not worked: {run.public_holidays}</p>}
        <span className="soft">Usual overtime is for {OT_DIVISOR_DAYS - run.public_holidays} days ({OT_DIVISOR_DAYS} less public holidays).</span>
      </div>
      <div className="card scroll">
        <table>
          <thead><tr><th>Employee</th>{COLS.map(([l]) => <th key={l} className="num">{l}</th>)}</tr></thead>
          <tbody>{slips.map((s) => (
            <tr key={s.id}>
              <td><Link href={`/payroll/${id}/${s.id}`}>{s.who.full_name}</Link></td>
              {COLS.map(([l, f]) => <td key={l} className="num">{rm(f(s.result))}</td>)}
            </tr>
          ))}</tbody>
          <tfoot><tr><td>Total</td>{COLS.map(([l, f]) => <td key={l} className="num">{rm(sum(f))}</td>)}</tr></tfoot>
        </table>
      </div>
      <div className="card">
        <h2>To pay by the 15th of next month</h2>
        <table><tbody>{pay.map(([l, v]) => <tr key={l}><td>{l}</td><td className="num">{rm(v)}</td></tr>)}</tbody></table>
      </div>
      {draft ? (
        <div className="row">
          <Form action={finaliseRun.bind(null, id)} submit="Finalise payroll" confirm="Finalise this month? The figures will be locked." />
          <Form action={updateEmployeeList.bind(null, id, run.month)} submit="Update employee list" />
          <Form action={deleteRun.bind(null, id)} submit="Delete draft" danger confirm="Delete this draft and everything keyed in for it?" />
        </div>
      ) : (
        <div className="card">
          <h2>Need to correct something?</h2>
          <Form action={reopenRun.bind(null, id)} submit="Reopen" danger className="row"><label>Reason<input name="reason" required /></label></Form>
        </div>
      )}
      {run.reopen_log.map((l) => <p key={l.at} className="soft">Reopened {l.at.slice(0, 10)}: {l.reason}</p>)}
    </>
  );
}
