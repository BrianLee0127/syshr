import Link from "next/link";
import { notFound } from "next/navigation";
import { saveSlip } from "../../../../actions";
import { Form } from "../../../../form";
import { Icon } from "../../../../icons";
import { loadRun } from "@/lib/data";
import { monthName, rm } from "@/lib/format";
import type { Line } from "@/lib/payroll/engine";

const amount = (sen: number) => (sen ? (sen / 100).toFixed(2) : "");
function Lines({ title, lines, total, sum }: { title: string; lines: Line[]; total?: string; sum?: number }) {
  return (
    <>
      <h2>{title}</h2>
      <table><tbody>
        {lines.map((l, i) => <tr key={i}><td>{l.label}{l.note && <span className="soft"> ({l.note})</span>}</td><td className="num">{rm(l.amount)}</td></tr>)}
        {total && <tr className="total"><td>{total}</td><td className="num">{rm(sum!)}</td></tr>}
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
      <h1>{slip.who.full_name}</h1>
      {r.errors.map((m) => <div key={m} className="notice bad">{m}</div>)}
      {r.warnings.map((m) => <div key={m} className="notice">{m}</div>)}
      <div className="cols">
        {data.run.status === "draft" && (
          <div className="card">
            <h2>This month</h2>
            <Form action={saveSlip.bind(null, id, slipId)} submit="Save and recalculate">
              <div className="grid">
                <label>Days worked<input name="otDays" inputMode="decimal" defaultValue={i.otDays ?? ""} placeholder={i.otDays === null ? `Now ${r.otDays}` : undefined} />
                  <small>Used for overtime only. Blank means the same as everyone else.</small></label>
                <label>Extra OT (minutes)<input name="otMinutes" inputMode="numeric" defaultValue={i.otMinutes || ""} />
                  <small>Month total, beyond the usual daily OT. 1 hour = 60.</small></label>
                <label>Reimbursement (RM)<input name="reimbursement" inputMode="decimal" defaultValue={amount(i.reimbursement)} /></label>
                <label>Other deduction (RM)<input name="deduction" inputMode="decimal" defaultValue={amount(i.deduction)} /></label>
                <label>Deduction name<input name="deductionLabel" defaultValue={i.deductionLabel} /></label>
              </div>
            </Form>
          </div>
        )}
        <div className="card">
          <Lines title="Earnings" lines={r.earnings} total="Gross pay" sum={r.gross} />
          <Lines title="Deductions" lines={r.deductions} total="Total deductions" sum={r.totalDeductions} />
          <div className="net"><span>Net pay</span><span>RM {rm(r.net)}</span></div>
          <Lines title="Employer contributions" lines={r.employer} total="Total employer cost" sum={r.employerCost} />
          <p className="soft">EPF is based on RM{rm(r.epfWages)}. SOCSO{r.skbbk ? ", SKBBK" : ""} and EIS are based on RM{rm(r.socsoWages)}.</p>
        </div>
      </div>
    </>
  );
}
