import Link from "next/link";
import { notFound } from "next/navigation";
import { saveSlip } from "../../../../actions";
import { Form } from "../../../../form";
import { Icon } from "../../../../icons";
import { loadRun } from "@/lib/data";
import { monthName, cash } from "@/lib/format";
import type { Line } from "@/lib/payroll/engine";

const amount = (sen: number) => (sen ? (sen / 100).toFixed(2) : "");
function Lines({ title, lines, total, sum }: { title: string; lines: Line[]; total?: string; sum?: number }) {
  return (
    <>
      <h3>{title}</h3>
      <table><tbody>
        {lines.map((l, i) => <tr key={i}><td>{l.label}{l.note && <small className="note">{l.note}</small>}</td><td className="num">{cash(l.amount)}</td></tr>)}
        {total && <tr className="total"><td>{total}</td><td className="num">{cash(sum!)}</td></tr>}
      </tbody></table><br />
    </>
  );
}

export default async function SlipPage({ params }: { params: Promise<{ id: string; slipId: string }> }) {
  const { id, slipId } = await params;
  const data = await loadRun(id);
  const slip = data?.slips.find((s) => s.id === slipId);
  if (!data || !slip) notFound();
  const { input: i, result: r } = slip;
  return (
    <>
      <Link className="back" href={`/payroll/${id}`}><Icon name="back" />Back to {monthName(data.run.month)}</Link>
      <div className="between"><h1>{slip.who.full_name}</h1><div className="actions"><Link className="button" href={`/print/${id}?only=${slipId}`}>View payslip</Link></div></div>
      {r.errors.map((m) => <div key={m} className="notice bad">{m}</div>)}
      {r.warnings.map((m) => <div key={m} className="notice">{m}</div>)}
      <div className="cols">
        {data.run.status === "draft" && (
          <div className="card">
            <h2>Other items this month</h2>
            <p className="soft">Days and overtime are keyed in on the month page.</p>
            <Form action={saveSlip.bind(null, id, slipId)} submit="Save and recalculate">
              <div className="grid">
                <label>Reimbursement (RM)<input name="reimbursement" inputMode="decimal" defaultValue={amount(i.reimbursement)} /></label>
                <label>Other deduction (RM)<input name="deduction" inputMode="decimal" defaultValue={amount(i.deduction)} /></label>
                <label>Deduction name<input name="deductionLabel" defaultValue={i.deductionLabel} /></label>
              </div>
            </Form>
          </div>
        )}
        <div className="card">
          <h2 className="side">Employee&apos;s side</h2>
          <Lines title="Earnings" lines={r.earnings} total="Gross pay" sum={r.gross} />
          <Lines title="Taken from the employee" lines={r.deductions} total="Total deductions" sum={r.totalDeductions} />
          <div className="net"><span>Net pay</span><span>{cash(r.net)}</span></div>
          <p className="soft">EPF is based on {cash(r.epfWages)}. SOCSO{r.skbbk ? ", SKBBK" : ""} and EIS are based on {cash(r.socsoWages)}.</p>
        </div>
        <div className="card">
          <h2 className="side company">Company&apos;s side</h2>
          <p className="soft">The company pays {cash(r.employerCost - r.gross)} on top of the gross pay. It is not taken from the employee.</p>
          <Lines title="Cost to the company" lines={[{ label: "Gross pay", amount: r.gross }, ...r.employer]} total="Total cost" sum={r.employerCost} />
        </div>
      </div>
    </>
  );
}
