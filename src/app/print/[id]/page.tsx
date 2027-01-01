import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "../../form";
import { loadRun } from "@/lib/data";
import { fullIc, monthName, rm } from "@/lib/format";
import type { Line } from "@/lib/payroll/engine";

const text = (l: Line) => l.label + (l.note ? ` (${l.note})` : "");

export default async function Print({ params }: { params: Promise<{ id: string }> }) {
  const data = await loadRun((await params).id);
  if (!data) notFound();
  const { run, slips } = data;
  return (
    <>
      <div className="row noprint" style={{ padding: "1rem", justifyContent: "center" }}>
        <Link className="button plain" href={`/payroll/${run.id}`}>Back</Link><PrintButton />
      </div>
      <p className="swipe noprint">Swipe sideways to see the whole payslip.</p>
      <div className="sheets">
      {slips.map(({ id, who, result: r }) => {
        // Three separate blocks side by side: earnings, the employee's deductions, the employer's share.
        const rows = Array.from({ length: Math.max(r.earnings.length, r.deductions.length, r.employer.length) }, (_, i) => [r.earnings[i], r.deductions[i], r.employer[i]]);
        return (
          <section key={id} className="slip">
            <header className="between">
              <div><h1>{who.company.name}</h1>
                <div>{who.company.registration_no && `(${who.company.registration_no}) `}{who.company.address?.split(/\s*\n\s*/).join(", ")}</div></div>
              <div className="num"><h1>PAYSLIP / SLIP GAJI{run.status === "draft" && " (DRAFT)"}</h1><div>{monthName(run.month)}</div></div>
            </header>
            <table className="who"><tbody>
              <tr><th>Name</th><td>{who.full_name}</td><th>IC no.</th><td>{fullIc(who.ic_no)}</td><th>EPF no.</th><td>{who.epf_no || "-"}</td><th>Tax no.</th><td>{who.tax_no || "-"}</td></tr>
              <tr><th>Employee no.</th><td>{who.employee_no}</td><th>Bank</th><td colSpan={3}>{[who.bank_name, who.bank_account].filter(Boolean).join(" ") || "-"}</td><th>SOCSO no.</th><td>{who.socso_no || "-"}</td></tr>
            </tbody></table>
            <table className="pay">
              <thead><tr><th>Earnings</th><th className="num">RM</th><th>Deducted from employee</th><th className="num">RM</th><th>Paid by employer (not deducted)</th><th className="num">RM</th></tr></thead>
              <tbody>
                {rows.map((row, i) => <tr key={i}>{row.map((l, k) => <Fragment key={k}><td>{l && text(l)}</td><td className="num">{l && rm(l.amount)}</td></Fragment>)}</tr>)}
                <tr className="sum"><th>Gross pay</th><th className="num">{rm(r.gross)}</th><th>Total deducted</th><th className="num">{rm(r.totalDeductions)}</th><th>Total paid by employer</th><th className="num">{rm(r.employerCost - r.gross)}</th></tr>
                <tr className="netpay"><th colSpan={2}>NET PAY / GAJI BERSIH</th><th className="num" colSpan={2}>RM {rm(r.net)}</th><td colSpan={2}></td></tr>
              </tbody>
            </table>
            <div className="sign"><div>Prepared by</div><div>Received by</div></div>
          </section>
        );
      })}
      </div>
    </>
  );
}
