import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "../../form";
import { Picker } from "./picker";
import { loadRun, type Company } from "@/lib/data";
import { fullIc, monthName, rm } from "@/lib/format";
import type { Line } from "@/lib/payroll/engine";

const text = (l: Line) => <>{l.label}{l.note && <small>{l.note}</small>}</>;
/** New number first, with the old one in brackets, the way SSM writes them. */
const registration = ({ registration_no: now, old_registration_no: old }: Company) => (now && old ? `${now} (${old})` : now || old);

export default async function Print({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ employer?: string; only?: string }> }) {
  const data = await loadRun((await params).id);
  if (!data) notFound();
  const { run, slips } = data;
  const query = await searchParams;
  const employer = query.employer !== "no";
  const only = slips.find((s) => s.id === query.only)?.id;
  const shown = only ? slips.filter((s) => s.id === only) : slips;
  return (
    <>
      <div className="row noprint" style={{ padding: "1rem", justifyContent: "center" }}>
        <Link className="button plain" href={`/payroll/${run.id}`}>Back</Link><PrintButton />
      </div>
      <Picker run={run.id} only={only} employer={employer} people={slips.map((s) => ({ id: s.id, name: s.who.full_name }))} />
      <div className="tabs noprint">
        <Link href={`/print/${run.id}${only ? `?only=${only}` : ""}`} aria-current={employer ? "page" : undefined}>With employer part</Link>
        <Link href={`/print/${run.id}?employer=no${only ? `&only=${only}` : ""}`} aria-current={employer ? undefined : "page"}>Without employer part</Link>
      </div>
      <p className="swipe noprint">Swipe sideways to see the whole payslip.</p>
      <div className="sheets">
      {shown.map(({ id, who, result: r }) => {
        // Separate blocks side by side: earnings, the employee's deductions and, if wanted, the employer's share.
        const blocks = employer ? [r.earnings, r.deductions, r.employer] : [r.earnings, r.deductions];
        const rows = Array.from({ length: Math.max(...blocks.map((b) => b.length)) }, (_, i) => blocks.map((b) => b[i]));
        return (
          <section key={id} className="slip">
            <header className="between">
              <div><h1>{who.company.name}</h1>
                {registration(who.company) && <div>Registration no. {registration(who.company)}</div>}
                <div>{who.company.address?.split(/\s*\n\s*/).join(", ")}</div></div>
              <div className="num"><h1>PAYSLIP / SLIP GAJI{run.status === "draft" && " (DRAFT)"}</h1><div>{monthName(run.month)}</div></div>
            </header>
            <table className="who"><tbody>
              <tr><th>Name</th><td>{who.full_name}</td><th>IC no.</th><td>{fullIc(who.ic_no)}</td><th>EPF no.</th><td>{who.epf_no || "-"}</td><th>SOCSO no.</th><td>{who.socso_no || "-"}</td></tr>
              <tr><th>Bank</th><td colSpan={3}>{[who.bank_name, who.bank_account].filter(Boolean).join(" ") || "-"}</td><th>Tax no.</th><td colSpan={3}>{who.tax_no || "-"}</td></tr>
            </tbody></table>
            <table className="pay">
              <thead><tr><th>Earnings</th><th className="num">RM</th><th>Employee Deduction</th><th className="num">RM</th>{employer && <><th>Employer Contribution</th><th className="num">RM</th></>}</tr></thead>
              <tbody>
                {rows.map((row, i) => <tr key={i}>{row.map((l, k) => <Fragment key={k}><td>{l && text(l)}</td><td className="num">{l && rm(l.amount)}</td></Fragment>)}</tr>)}
                <tr className="sum"><th>Gross pay</th><th className="num">{rm(r.gross)}</th><th>Total employee deduction</th><th className="num">{rm(r.totalDeductions)}</th>{employer && <><th>Total employer contribution</th><th className="num">{rm(r.employerCost - r.gross)}</th></>}</tr>
                <tr className="netpay"><th colSpan={2}>NET PAY / GAJI BERSIH</th><th className="num" colSpan={2}>RM {rm(r.net)}</th>{employer && <td colSpan={2}></td>}</tr>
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
