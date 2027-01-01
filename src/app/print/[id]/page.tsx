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
        // One row per deduction, with the employer's share of the same item beside it.
        const right = r.deductions.map((d) => ({ ...d, employer: r.employer.find((e) => e.label === d.label)?.amount }));
        for (const e of r.employer) if (!right.some((d) => d.label === e.label)) right.push({ label: e.label, amount: 0, employer: e.amount });
        const rows = Array.from({ length: Math.max(r.earnings.length, right.length) }, (_, i) => [r.earnings[i], right[i]] as const);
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
              <thead><tr><th>Earnings</th><th className="num">RM</th><th>Deductions</th><th className="num">Employee (RM)</th><th className="num">Employer (RM)</th></tr></thead>
              <tbody>
                {rows.map(([e, d], i) => (
                  <tr key={i}>
                    <td>{e && text(e)}</td><td className="num">{e && rm(e.amount)}</td>
                    <td>{d && text(d)}</td><td className="num">{d && rm(d.amount)}</td><td className="num">{d && (d.employer === undefined ? "-" : rm(d.employer))}</td>
                  </tr>
                ))}
                <tr className="sum"><th>Gross pay</th><th className="num">{rm(r.gross)}</th><th>Total</th><th className="num">{rm(r.totalDeductions)}</th><th className="num">{rm(r.employerCost - r.gross)}</th></tr>
                <tr className="netpay"><th colSpan={3}>NET PAY / GAJI BERSIH</th><th className="num" colSpan={2}>RM {rm(r.net)}</th></tr>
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
