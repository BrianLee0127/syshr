import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "../../../form";
import { BackToTop } from "../../../top";
import { loadFormE } from "@/lib/data";
import { registration } from "@/lib/format";
import { JOB_STATUS, SOCSO_NOTE, ready, ringgit } from "@/lib/payroll/form-e";

type Props = { params: Promise<{ year: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Borang E ${(await params).year}` };
}

const whole = (sen: number) => ringgit(sen).toLocaleString("en-MY");
const cents = (sen: number) => (sen / 100).toLocaleString("en-MY", { minimumFractionDigits: 2 });

export default async function FormEPrint({ params }: Props) {
  const { year } = await params;
  const data = await loadFormE(year);
  if (!data) notFound();
  const { form, company } = data;
  const done = ready(form, company.employer_tin);
  const total = (k: "gross" | "bik" | "epf" | "socso") => form.rows.reduce((t, r) => t + ringgit(r[k]), 0).toLocaleString("en-MY");
  return (
    <>
      <style>{"@page { size: A4 landscape; }"}</style>
      <div className="toolbar noprint"><Link className="button plain" href={`/form-e/${year}`}>Back</Link><PrintButton /></div>
      <p className="swipe noprint">Swipe sideways to see the whole page.</p>
      <div className="sheets">
        <section className="slip summary form-e">
          <header className="between">
            <div><h1>{company.name}</h1>{registration(company) && <div>Registration no. {registration(company)}</div>}<div>Employer&apos;s TIN: {company.employer_tin ? `E ${company.employer_tin}` : "-"}</div></div>
            <div className="num"><h1>BORANG E {year}{!done && " (NOT COMPLETE)"}</h1><div>Remuneration for the year {year}</div><div>Company copy. Submit through MyTax.</div></div>
          </header>
          <div className="part-a">
            <h2>Part A: Number of employees</h2>
            <table>
              <tbody>
                <tr><th>A1</th><td>Employees as at 31/12/{year}</td><td className="num">{form.atYearEnd}</td><th>A2</th><td>Employees subject to PCB (MTD)</td><td className="num">{form.withPcb}</td></tr>
                <tr><th>A3</th><td>New employees</td><td className="num">{form.joined}</td><th>A4</th><td>Employees who ceased employment / died</td><td className="num">{form.ceased}</td></tr>
              </tbody>
            </table>
            <h2>C.P.8D: Employees&apos; pay and deductions</h2>
          </div>
          <table>
            <thead>
              <tr className="edge"><td colSpan={15}></td></tr>
              <tr>{["No.", "Name", "Tax no. (TIN)", "IC no.", "Category", "Status", "Retirement / end of contract", "Tax borne by employer", "Children", "Child relief", "Total gross (with BIK)", "Benefits in kind", "EPF", "PCB", "SOCSO"].map((h, i) => <th key={h} className={i > 7 ? "num" : undefined}>{h}{h === "SOCSO" && <small>({SOCSO_NOTE})</small>}</th>)}</tr>
              <tr className="nos">{["", 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 17, 19, 22].map((n, i) => <th key={i} className={i > 7 ? "num" : undefined}>{n}</th>)}</tr>
            </thead>
            <tbody>{form.rows.map((r, i) => (
              <tr key={r.id}><td>{i + 1}</td><td className="name">{r.name}</td><td>{r.tin || "-"}</td><td>{r.ic}</td><td>{r.category}</td><td>{r.status}</td><td>{r.end.split("-").reverse().join("-")}</td><td>2 (No)</td>
                <td className="num">{r.children}</td><td className="num">{whole(r.relief)}</td><td className="num">{whole(r.gross)}</td><td className="num">{whole(r.bik)}</td><td className="num">{whole(r.epf)}</td><td className="num">{cents(r.pcb)}</td><td className="num">{whole(r.socso)}</td></tr>
            ))}
              <tr className="sum"><th colSpan={10}>Total ({form.rows.length})</th><th className="num">{total("gross")}</th><th className="num">{total("bik")}</th><th className="num">{total("epf")}</th><th className="num">{cents(form.rows.reduce((t, r) => t + r.pcb, 0))}</th><th className="num">{total("socso")}</th></tr>
            </tbody>
            <tfoot><tr className="edge"><td colSpan={15}></td></tr></tfoot>
          </table>
          <div className="key">
            <p>Amounts in RM. Sen are left out except for PCB, as LHDN asks. The small numbers are LHDN&apos;s C.P.8D column numbers. Columns 12 to 16, 18, 20 and 21 are not used.</p>
            <p>Category: 1 single; 2 married, spouse not working; 3 married with spouse working, divorced or widowed. Status: {JOB_STATUS.map((s, i) => `${i + 1} ${s.toLowerCase()}`).join("; ")}.</p>
            {!done && <p><strong>Not complete:</strong> some pay or details are still missing, so do not use these figures yet.</p>}
          </div>
        </section>
      </div>
      <BackToTop />
    </>
  );
}
