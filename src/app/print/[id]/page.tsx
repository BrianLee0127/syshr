import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "../../form";
import { loadRun } from "@/lib/data";
import { fullIc, monthName, rm } from "@/lib/format";
import { UNCHECKED_TABLES } from "@/lib/payroll/tables";
import type { Line } from "@/lib/payroll/engine";

const Rows = ({ title, lines, total, sum }: { title: string; lines: Line[]; total: string; sum: number }) => (
  <div>
    <h2>{title}</h2>
    <table><tbody>
      {lines.map((l, i) => <tr key={i}><td>{l.label}{l.note && ` (${l.note})`}</td><td className="num">{rm(l.amount)}</td></tr>)}
      <tr className="total"><td>{total}</td><td className="num">{rm(sum)}</td></tr>
    </tbody></table>
  </div>
);

export default async function Print({ params }: { params: Promise<{ id: string }> }) {
  const data = await loadRun((await params).id);
  if (!data) notFound();
  const { run, slips } = data;
  return (
    <>
      <div className="row noprint" style={{ padding: "1rem", justifyContent: "center" }}>
        <Link className="button plain" href={`/payroll/${run.id}`}>Back</Link><PrintButton />
      </div>
      {slips.map(({ id, who, result: r }) => (
        <section key={id} className="slip">
          <div className="between">
            <div><strong>{who.company.name}</strong> {who.company.registration_no && `(${who.company.registration_no})`}
              <div className="soft" style={{ whiteSpace: "pre-line" }}>{who.company.address}</div></div>
            <div><strong>Payslip{run.status === "draft" && " (DRAFT)"}</strong><div>{monthName(run.month)}</div></div>
          </div>
          <div className="cols">
            <dl><dt>Name</dt><dd>{who.full_name}</dd><dt>Employee no.</dt><dd>{who.employee_no}</dd><dt>IC no.</dt><dd>{fullIc(who.ic_no)}</dd><dt>Bank</dt><dd>{who.bank_name} {who.bank_account}</dd></dl>
            <dl><dt>EPF no.</dt><dd>{who.epf_no || "-"}</dd><dt>SOCSO no.</dt><dd>{who.socso_no || "-"}</dd><dt>Tax no.</dt><dd>{who.tax_no || "-"}</dd></dl>
          </div>
          <br />
          <div className="cols">
            <Rows title="Earnings (RM)" lines={r.earnings} total="Gross pay" sum={r.gross} />
            <Rows title="Deductions (RM)" lines={r.deductions} total="Total deductions" sum={r.totalDeductions} />
          </div>
          <div className="net"><span>Net pay</span><span>RM {rm(r.net)}</span></div>
          <Rows title="Employer contributions (RM)" lines={r.employer} total="Total" sum={r.employerCost - r.gross} />
          {UNCHECKED_TABLES.length > 0 && <p className="error">Provisional: {UNCHECKED_TABLES.join(" and ")} not yet checked against the official table.</p>}
        </section>
      ))}
    </>
  );
}
