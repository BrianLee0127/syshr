import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRun, finaliseRun, reopenRun, saveOvertime, updateEmployeeList } from "../../../actions";
import { Form } from "../../../form";
import { Person, Pill, Stat } from "../../parts";
import { Icon } from "../../../icons";
import { loadRun } from "@/lib/data";
import { monthName, cash, dayName } from "@/lib/format";
import type { PayResult } from "@/lib/payroll/engine";
import { statutory } from "@/lib/payroll/summary";
import { BackToTop } from "../../../top";
import { PCB_YEARS } from "@/lib/payroll/tables";
import { Extras } from "./extras";
import { Pay } from "./pay";

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadRun(id);
  if (!data) notFound();
  const { run, slips, notes } = data;
  const draft = run.status === "draft";
  const sum = (f: (r: PayResult) => number) => slips.reduce((t, s) => t + f(s.result), 0);
  const pay = statutory(slips.map((s) => s.result));
  const due = pay.reduce((t, [, a, b]) => t + a + b, 0);
  return (
    <>
      <Link className="back" href="/"><Icon name="back" />All months</Link>
      <div className="between">
        <h1>{monthName(run.month)} {draft ? <Pill tone="wait">Draft</Pill> : <Pill tone="good">Finalised</Pill>}</h1>
        <div className="actions">
          <Link className="button plain" href={`/print/${id}/summary`}>Summary report (PDF)</Link>
          <a className="button plain" href={`/payroll/${id}/csv`}>Download summary (Excel CSV)</a>
          <Link className="button" href={`/print/${id}`}>{draft ? "Preview payslips" : "Payslips"}</Link>
        </div>
      </div>
      <div className="card">
        <h2>Days, overtime and advance</h2>
        {draft ? (
          <>
            <p className="soft">Key in the days worked. Add extra OT only if there is any: the month&apos;s total minutes beyond the usual daily OT. 1 hour = 60. Tick Advance if part of the pay was already given; it is taken off the net pay. Tick Key in PCB only to use your own PCB amount.</p>
            {slips.length > 0 && (
              <Form action={saveOvertime.bind(null, id)} submit="Save and calculate">
                <div className="entry">
                  {slips.map(({ id: slip, who, input, result }) => (
                    <div key={slip}>
                      <Person name={who.full_name}><b>{who.full_name}</b></Person>
                      <label>Days worked<input name={`days-${slip}`} inputMode="decimal" defaultValue={result.resigned?.basicDays ?? input.otDays ?? (result.otDays || "")} required /></label>
                      <label>Extra OT (minutes)<input name={`minutes-${slip}`} inputMode="numeric" defaultValue={input.otMinutes || ""} placeholder="0" /></label>
                      {result.resigned && (
                        <div className="extra">
                          <p>Resigns on {dayName(result.resigned.date)}. Basic salary is paid as days worked ÷ working days in the month. Overtime is for the days worked.</p>
                          <label>Working days in the month<input name={`basicOutOf-${slip}`} inputMode="decimal" defaultValue={result.resigned.outOf} required /></label>
                        </div>
                      )}
                      <Extras slip={slip} advance={input.advance ? (input.advance / 100).toFixed(2) : ""} date={input.advanceDate} pcb={input.pcb === null ? "" : (input.pcb / 100).toFixed(2)} rates={!!PCB_YEARS[Number(run.month.slice(0, 4))]} />
                    </div>
                  ))}
                </div>
              </Form>
            )}
          </>
        ) : (
          <table className="days"><thead><tr><th>Employee</th><th className="num">Days</th><th className="num">Extra OT</th><th className="num">Advance</th></tr></thead>
            <tbody>{slips.map((s) => <tr key={s.id}><td>{s.who.full_name}</td><td className="num">{s.result.otDays}</td><td className="num">{s.input.otMinutes ? `${s.input.otMinutes} min` : "-"}</td><td className="num">{s.input.advance ? cash(s.input.advance) : "-"}</td></tr>)}</tbody></table>
        )}
      </div>
      <div className="stats">
        <Stat icon="people" label="Gross pay" value={cash(sum((r) => r.gross))} />
        <Stat icon="payroll" label="Net pay to staff" value={cash(sum((r) => r.net))} />
        <Stat icon="bank" label="Statutory to pay" value={cash(due)} />
        <Stat icon="cost" label="Total company cost" value={cash(sum((r) => r.employerCost))} />
      </div>
      {notes.map((n) => <div key={n} className="notice">{n}</div>)}
      {slips.flatMap((s) => s.result.errors.map((m) => <div key={s.id + m} className="notice bad">{s.who.full_name}: {m}</div>))}
      {slips.flatMap((s) => s.result.warnings.map((m) => <div key={s.id + m} className="notice">{s.who.full_name}: {m}</div>))}
      <div className="card">
        <h2>Pay for each employee</h2>
        <p className="soft">Tap a name to see how it was worked out.</p>
        {slips.map((s) => <Pay key={s.id} slip={s} run={id} open={slips.length === 1} />)}
        <p className="soft foot">EPF is on basic salary only. SOCSO, SKBBK and EIS are on basic plus overtime. Amounts follow the official KWSP and PERKESO tables, so they can differ a little from the exact percentage.</p>
      </div>
      <div className="card">
        <h2>To pay by the 15th of next month</h2>
        <table className="due">
          <thead><tr><th></th><th className="num">From employee</th><th className="num">From company</th><th className="num">Total to pay</th></tr></thead>
          <tbody>{pay.map(([l, a, b]) => <tr key={l}><td>{l}</td><td className="num">{cash(a)}</td><td className="num">{b ? cash(b) : "-"}</td><td className="num"><b>{cash(a + b)}</b></td></tr>)}</tbody>
          <tfoot><tr><td>Total</td><td className="num">{cash(pay.reduce((t, x) => t + x[1], 0))}</td><td className="num">{cash(pay.reduce((t, x) => t + x[2], 0))}</td><td className="num">{cash(due)}</td></tr></tfoot>
        </table>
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
      <BackToTop />
    </>
  );
}
