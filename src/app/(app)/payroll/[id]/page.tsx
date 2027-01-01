import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteRun, finaliseRun, reopenRun, saveOvertime, updateEmployeeList } from "../../../actions";
import { Form } from "../../../form";
import { Person, Pill, Stat } from "../../parts";
import { Icon } from "../../../icons";
import { loadRun, type Slip } from "@/lib/data";
import { monthName, rm } from "@/lib/format";
import type { PayResult } from "@/lib/payroll/engine";
import type { Work } from "@/lib/payroll/explain";

type Cols = [string, (r: PayResult) => number][];
const other = (r: PayResult) => r.totalDeductions - r.epfEmployee - r.socsoEmployee - r.skbbk - r.eisEmployee - r.pcb;
const EMPLOYEE: Cols = [
  ["Gross pay", (r) => r.gross], ["EPF", (r) => r.epfEmployee], ["SOCSO", (r) => r.socsoEmployee], ["SKBBK", (r) => r.skbbk],
  ["EIS", (r) => r.eisEmployee], ["PCB", (r) => r.pcb], ["Other", other], ["Net pay", (r) => r.net],
];
const COMPANY: Cols = [
  ["Gross pay", (r) => r.gross], ["EPF", (r) => r.epfEmployer], ["SOCSO", (r) => r.socsoEmployer], ["EIS", (r) => r.eisEmployer],
  ["On top", (r) => r.employerCost - r.gross], ["Total cost", (r) => r.employerCost],
];

const WorkList = ({ title, rows, company }: { title: string; rows: Work[]; company?: boolean }) => (
  <section>
    <h3 className={`side${company ? " company" : ""}`}>{title}</h3>
    <dl>{rows.map((w) => <div key={w.label} className={w.total ? "total" : undefined}><dt>{w.label}<small>{w.how}</small></dt><dd>{rm(w.amount)}</dd></div>)}</dl>
  </section>
);

/** One row per employee, with a total. */
function PayTable({ cols, slips, href }: { cols: Cols; slips: Slip[]; href: string }) {
  return (
    <table className="stack wide">
      <thead><tr><th>Employee</th>{cols.map(([l]) => <th key={l} className="num">{l}</th>)}</tr></thead>
      <tbody>{slips.map((s) => (
        <tr key={s.id}>
          <td><Person name={s.who.full_name}><Link href={`${href}/${s.id}`}>{s.who.full_name}</Link></Person></td>
          {cols.map(([l, f]) => <td key={l} data-label={l} className="num">{rm(f(s.result))}</td>)}
        </tr>
      ))}</tbody>
      <tfoot><tr><td>Total</td>{cols.map(([l, f]) => <td key={l} data-label={l} className="num">{rm(slips.reduce((t, s) => t + f(s.result), 0))}</td>)}</tr></tfoot>
    </table>
  );
}

export default async function RunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await loadRun(id);
  if (!data) notFound();
  const { run, slips, notes } = data;
  const draft = run.status === "draft";
  const sum = (f: (r: PayResult) => number) => slips.reduce((t, s) => t + f(s.result), 0);
  // Item, employee's part, company's part
  const pay: [string, number, number][] = [
    ["EPF", sum((r) => r.epfEmployee), sum((r) => r.epfEmployer)], ["SOCSO", sum((r) => r.socsoEmployee), sum((r) => r.socsoEmployer)],
    ["SKBBK", sum((r) => r.skbbk), 0], ["EIS", sum((r) => r.eisEmployee), sum((r) => r.eisEmployer)], ["PCB", sum((r) => r.pcb), 0],
  ];
  const statutory = pay.reduce((t, [, a, b]) => t + a + b, 0);
  return (
    <>
      <Link className="back" href="/"><Icon name="back" />All months</Link>
      <div className="between">
        <h1>{monthName(run.month)} {draft ? <Pill tone="wait">Draft</Pill> : <Pill tone="good">Finalised</Pill>}</h1>
        <div className="actions">
          <a className="button plain" href={`/payroll/${id}/csv`}>Download summary (Excel CSV)</a>
          <Link className="button" href={`/print/${id}`}>{draft ? "Preview payslips" : "Payslips"}</Link>
        </div>
      </div>
      <div className="card">
        <h2>Days and overtime</h2>
        {draft ? (
          <>
            <p className="soft">Key in the days worked. Add extra OT only if there is any: the month&apos;s total minutes beyond the usual daily OT. 1 hour = 60.</p>
            {slips.length > 0 && (
              <Form action={saveOvertime.bind(null, id)} submit="Save and calculate">
                <div className="entry">
                  {slips.map(({ id: slip, who, input, result }) => (
                    <div key={slip}>
                      <Person name={who.full_name}><b>{who.full_name}</b></Person>
                      <label>Days worked<input name={`days-${slip}`} inputMode="decimal" defaultValue={input.otDays ?? (result.otDays || "")} required /></label>
                      <label>Extra OT (minutes)<input name={`minutes-${slip}`} inputMode="numeric" defaultValue={input.otMinutes || ""} placeholder="0" /></label>
                    </div>
                  ))}
                </div>
              </Form>
            )}
          </>
        ) : (
          <table><thead><tr><th>Employee</th><th className="num">Days</th><th className="num">Extra OT</th></tr></thead>
            <tbody>{slips.map((s) => <tr key={s.id}><td>{s.who.full_name}</td><td className="num">{s.result.otDays}</td><td className="num">{s.input.otMinutes ? `${s.input.otMinutes} min` : "-"}</td></tr>)}</tbody></table>
        )}
      </div>
      <div className="stats">
        <Stat icon="people" label="Gross pay" value={`RM ${rm(sum((r) => r.gross))}`} />
        <Stat icon="payroll" label="Net pay to staff" value={`RM ${rm(sum((r) => r.net))}`} />
        <Stat icon="bank" label="Statutory to pay" value={`RM ${rm(statutory)}`} />
        <Stat icon="cost" label="Total company cost" value={`RM ${rm(sum((r) => r.employerCost))}`} />
      </div>
      {notes.map((n) => <div key={n} className="notice">{n}</div>)}
      {slips.flatMap((s) => s.result.errors.map((m) => <div key={s.id + m} className="notice bad">{s.who.full_name}: {m}</div>))}
      {slips.flatMap((s) => s.result.warnings.map((m) => <div key={s.id + m} className="notice">{s.who.full_name}: {m}</div>))}
      <div className="card">
        <h2 className="side">Employee&apos;s side</h2>
        <p className="soft">Gross pay, less what is taken from the employee, gives the net pay.</p>
        <PayTable cols={EMPLOYEE} slips={slips} href={`/payroll/${id}`} />
      </div>
      <div className="card">
        <h2 className="side company">Company&apos;s side</h2>
        <p className="soft">Gross pay, plus what the company adds on top, gives the total cost. The extra is not taken from the employee.</p>
        <PayTable cols={COMPANY} slips={slips} href={`/payroll/${id}`} />
      </div>
      {slips.some((s) => s.result.work) && (
        <div className="card">
          <h2>All calculations</h2>
          <p className="soft">How each figure was worked out. Tap a name to close or open it.</p>
          {slips.map(({ id: slip, who, result: { work } }) => work && (
            <details key={slip} className="work" open>
              <summary>{who.full_name}</summary>
              <div>
                <WorkList title="Gross pay" rows={work.pay} />
                <WorkList title="Employee&apos;s side" rows={work.employee} />
                <WorkList title="Company&apos;s side" rows={work.company} company />
              </div>
            </details>
          ))}
        </div>
      )}
      <div className="card">
        <h2>To pay by the 15th of next month</h2>
        <table className="due">
          <thead><tr><th></th><th className="num">From employee</th><th className="num">From company</th><th className="num">Total to pay</th></tr></thead>
          <tbody>{pay.map(([l, a, b]) => <tr key={l}><td>{l}</td><td className="num">{rm(a)}</td><td className="num">{b ? rm(b) : "-"}</td><td className="num"><b>{rm(a + b)}</b></td></tr>)}</tbody>
          <tfoot><tr><td>Total</td><td className="num">{rm(pay.reduce((t, x) => t + x[1], 0))}</td><td className="num">{rm(pay.reduce((t, x) => t + x[2], 0))}</td><td className="num">{rm(statutory)}</td></tr></tfoot>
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
    </>
  );
}
