import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "../../form";
import { Picker } from "./picker";
import { printUrl, type View } from "./url";
import { loadRun, type Company, type Slip } from "@/lib/data";
import { fullIc, monthName, rm } from "@/lib/format";
import type { Line } from "@/lib/payroll/engine";

const text = (l: Line) => <>{l.label}{l.note && <small>{l.note}</small>}</>;
/** New number first, with the old one in brackets, the way SSM writes them. */
const registration = ({ registration_no: now, old_registration_no: old }: Company) => (now && old ? `${now} (${old})` : now || old);

export default async function Print({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ employer?: string; only?: string; layout?: string }> }) {
  const data = await loadRun((await params).id);
  if (!data) notFound();
  const { run, slips } = data;
  const query = await searchParams;
  const employer = query.employer !== "no";
  const only = slips.find((s) => s.id === query.only)?.id;
  const vertical = query.layout !== "horizontal";
  const view: View = { only, employer, vertical };
  const tab = (label: string, change: Partial<View>) => {
    const to = printUrl(run.id, { ...view, ...change });
    return <Link href={to} aria-current={to === printUrl(run.id, view) ? "page" : undefined}>{label}</Link>;
  };
  const shown = only ? slips.filter((s) => s.id === only) : slips;
  return (
    <>
      <style>{`@page { size: A4 ${vertical ? "portrait" : "landscape"}; }`}</style>
      <div className="toolbar noprint">
        <Link className="button plain" href={`/payroll/${run.id}`}>Back</Link>
        <Picker run={run.id} view={view} people={slips.map((s) => ({ id: s.id, name: s.who.full_name }))} />
        <div className="tabs">{tab("Vertical", { vertical: true })}{tab("Horizontal", { vertical: false })}</div>
        <div className="tabs">{tab("With employer part", { employer: true })}{tab("Without employer part", { employer: false })}</div>
        <PrintButton />
      </div>
      {!vertical && <p className="swipe noprint">Swipe sideways to see the whole payslip.</p>}
      <div className="sheets">
      {shown.map(({ id, who, result: r }) => (
        <section key={id} className={vertical ? "slip vertical" : "slip"}>
          <header className="between">
            <div><h1>{who.company.name}</h1>
              {registration(who.company) && <div>Registration no. {registration(who.company)}</div>}
              <div>{who.company.address?.split(/\s*\n\s*/).join(", ")}</div></div>
            <div className="num"><h1>PAYSLIP / SLIP GAJI{run.status === "draft" && " (DRAFT)"}</h1><div>{monthName(run.month)}</div></div>
          </header>
          {vertical ? <Vertical who={who} r={r} employer={employer} /> : <Horizontal who={who} r={r} employer={employer} />}
          <div className="sign"><div>Prepared by</div><div>Received by</div></div>
        </section>
      ))}
      </div>
    </>
  );
}

type Body = { who: Slip["who"]; r: Slip["result"]; employer: boolean };
const bank = (who: Slip["who"]) => [who.bank_name, who.bank_account].filter(Boolean).join(" ") || "-";

/** Blocks side by side: earnings, the employee's deductions and, if wanted, the employer's share. */
function Horizontal({ who, r, employer }: Body) {
  const blocks = employer ? [r.earnings, r.deductions, r.employer] : [r.earnings, r.deductions];
  const rows = Array.from({ length: Math.max(...blocks.map((b) => b.length)) }, (_, i) => blocks.map((b) => b[i]));
  return (
    <>
      <table className="who"><tbody>
        <tr><th>Name</th><td>{who.full_name}</td><th>IC no.</th><td>{fullIc(who.ic_no)}</td><th>EPF no.</th><td>{who.epf_no || "-"}</td><th>SOCSO no.</th><td>{who.socso_no || "-"}</td></tr>
        <tr><th>Bank</th><td colSpan={3}>{bank(who)}</td><th>Tax no.</th><td colSpan={3}>{who.tax_no || "-"}</td></tr>
      </tbody></table>
      <table className="pay">
        <thead><tr><th>Earnings</th><th className="num">RM</th><th>Employee Deduction</th><th className="num">RM</th>{employer && <><th>Employer Contribution</th><th className="num">RM</th></>}</tr></thead>
        <tbody>
          {rows.map((row, i) => <tr key={i}>{row.map((l, k) => <Fragment key={k}><td>{l && text(l)}</td><td className="num">{l && rm(l.amount)}</td></Fragment>)}</tr>)}
          <tr className="sum"><th>Gross pay</th><th className="num">{rm(r.gross)}</th><th>Total employee deduction</th><th className="num">{rm(r.totalDeductions)}</th>{employer && <><th>Total employer contribution</th><th className="num">{rm(r.employerCost - r.gross)}</th></>}</tr>
          <tr className="netpay"><th colSpan={2}>NET PAY / GAJI BERSIH</th><th className="num" colSpan={2}>RM {rm(r.net)}</th>{employer && <td colSpan={2}></td>}</tr>
        </tbody>
      </table>
    </>
  );
}

/** The same blocks one below the other, for upright paper and phones. */
function Vertical({ who, r, employer }: Body) {
  const details = [["Name", who.full_name], ["IC no.", fullIc(who.ic_no)], ["EPF no.", who.epf_no], ["SOCSO no.", who.socso_no], ["Tax no.", who.tax_no], ["Bank", bank(who)]];
  const block = (title: string, lines: Line[], total: string, amount: number) => (
    <tbody>
      <tr><th>{title}</th><th className="num">RM</th></tr>
      {lines.map((l, i) => <tr key={i}><td>{text(l)}</td><td className="num">{rm(l.amount)}</td></tr>)}
      <tr className="sum"><th>{total}</th><th className="num">{rm(amount)}</th></tr>
    </tbody>
  );
  return (
    <>
      <table className="who"><tbody>{details.map(([label, value]) => <tr key={label}><th>{label}</th><td>{value || "-"}</td></tr>)}</tbody></table>
      <table className="pay">
        {block("Earnings", r.earnings, "Gross pay", r.gross)}
        {block("Employee Deduction", r.deductions, "Total employee deduction", r.totalDeductions)}
        <tbody><tr className="netpay"><th>NET PAY / GAJI BERSIH</th><th className="num">RM {rm(r.net)}</th></tr></tbody>
      </table>
      {employer && <table className="pay">{block("Employer Contribution", r.employer, "Total employer contribution", r.employerCost - r.gross)}</table>}
    </>
  );
}
