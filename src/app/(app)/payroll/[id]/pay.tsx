import Link from "next/link";
import { Person } from "../../parts";
import type { Slip } from "@/lib/data";
import { rm } from "@/lib/format";

/** One employee's pay: the three main figures, and how they were worked out when opened. */
export function Pay({ slip: { id, who, result: r }, run, open }: { slip: Slip; run: string; open: boolean }) {
  const s = r.steps; // missing on months finalised before the notes were added
  const other = r.totalDeductions - r.epfEmployee - r.socsoEmployee - r.skbbk - r.eisEmployee - r.pcb;
  const top = r.employerCost - r.gross;
  // Item, employee's amount and note, company's amount and note
  const rows: [string, number, string | undefined, number | null, string | undefined][] = [
    ["EPF", r.epfEmployee, s?.epf[0], r.epfEmployer, s?.epf[1]],
    ["SOCSO", r.socsoEmployee, s?.socso[0], r.socsoEmployer, s?.socso[1]],
    ["SKBBK", r.skbbk, s?.skbbk, null, ""],
    ["EIS", r.eisEmployee, s?.eis, r.eisEmployer, s?.eis],
    ["PCB", r.pcb, s?.pcb, null, ""],
    ["Other", other, "", null, ""],
  ];
  return (
    <details className="pay-row" open={open}>
      <summary>
        <Person name={who.full_name}><b>{who.full_name}</b></Person>
        <span><small>Gross pay</small>{rm(r.gross)}</span><span><small>Deductions</small>− {rm(r.totalDeductions)}</span><span className="take"><small>Net pay</small>{rm(r.net)}</span>
      </summary>
      <div className="steps">
        <section>
          <h3><i>1</i>Gross pay</h3>
          <table><tbody>
            {r.earnings.map((l, i) => <tr key={i}><td>{l.label}{s?.pay[i] && <small>{s.pay[i]}</small>}</td><td className="num">{rm(l.amount)}</td></tr>)}
            <tr className="total"><td>Gross pay</td><td className="num">{rm(r.gross)}</td></tr>
          </tbody></table>
        </section>
        <section>
          <h3><i>2</i>Who pays what</h3>
          <table>
            <thead><tr><th></th><th className="num">Employee</th><th className="num">Company</th></tr></thead>
            <tbody>
              {rows.filter(([l, a]) => a || (l !== "SKBBK" && l !== "Other")).map(([l, a, an, c, cn]) => (
                <tr key={l}><td>{l}</td><td className="num">{rm(a)}{an && <small>{an}</small>}</td><td className="num">{c === null ? "-" : rm(c)}{cn && <small>{cn}</small>}</td></tr>
              ))}
              <tr className="total"><td>Total</td><td className="num">{rm(r.totalDeductions)}</td><td className="num">{rm(top)}</td></tr>
            </tbody>
          </table>
        </section>
        <section>
          <h3><i>3</i>Result</h3>
          <div className="answer"><span>Employee takes home</span><strong>RM {rm(r.net)}</strong><small>{rm(r.gross)} − {rm(r.totalDeductions)}</small></div>
          <div className="answer company"><span>Company pays in total</span><strong>RM {rm(r.employerCost)}</strong><small>{rm(r.gross)} + {rm(top)}</small></div>
          <div className="actions"><Link className="button plain" href={`/print/${run}?only=${id}`}>Payslip</Link><Link className="button plain" href={`/payroll/${run}/${id}`}>Claims and deductions</Link></div>
        </section>
      </div>
    </details>
  );
}
