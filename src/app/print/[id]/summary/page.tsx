import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PrintButton } from "../../../form";
import { BackToTop } from "../../../top";
import { loadRun } from "@/lib/data";
import { monthName, registration, rm } from "@/lib/format";
import { statutory, summaryGroups } from "@/lib/payroll/summary";

type Props = { params: Promise<{ id: string }> };
const load = cache(loadRun);

/** The browser suggests the page title as the PDF's file name. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).id);
  return { title: data ? `Payroll summary ${monthName(data.run.month)}${data.run.status === "draft" ? " (draft)" : ""}` : "Payroll summary" };
}

export default async function Summary({ params }: Props) {
  const data = await load((await params).id);
  if (!data?.slips.length) notFound();
  const { run, slips } = data;
  const results = slips.map((s) => s.result);
  const groups = summaryGroups(results);
  const columns = groups.flatMap((g) => g.columns.map((c, i) => ({ ...c, first: i === 0 })));
  const look = (c: (typeof columns)[number]) => ["num", c.total && "total", c.first && "first"].filter(Boolean).join(" ");
  const due = statutory(results);
  const { company } = slips[0].who;
  return (
    <>
      <style>{"@page { size: A4 landscape; }"}</style>
      <div className="toolbar noprint">
        <Link className="button plain" href={`/payroll/${run.id}`}>Back</Link>
        <PrintButton />
      </div>
      <p className="swipe noprint">Swipe sideways to see the whole report.</p>
      <div className="sheets">
        <section className={columns.length > 16 ? "slip summary many" : "slip summary"}>
          <header className="between">
            <div><h1>{company.name}</h1>{registration(company) && <div>Registration no. {registration(company)}</div>}</div>
            <div className="num"><h1>PAYROLL SUMMARY{run.status === "draft" && " (DRAFT)"}</h1><div>{monthName(run.month)}</div><div>All amounts in RM</div></div>
          </header>
          <table>
            <thead>
              <tr className="edge"><td colSpan={columns.length + 2}></td></tr>
              <tr><th rowSpan={2}>No.</th><th rowSpan={2}>Employee</th>{groups.map((g, i) => <th key={i} className="group first" colSpan={g.columns.length}>{g.title}</th>)}</tr>
              <tr>{columns.map((c, i) => <th key={i} className={look(c)}>{c.label}</th>)}</tr>
            </thead>
            <tbody>{slips.map((s, n) => (
              <tr key={s.id}><td>{n + 1}</td><td className="name">{s.who.full_name}</td>{columns.map((c, i) => <td key={i} className={look(c)}>{rm(c.of(s.result))}</td>)}</tr>
            ))}
              <tr className="sum"><th colSpan={2}>Total ({slips.length})</th>{columns.map((c, i) => <th key={i} className={look(c)}>{rm(results.reduce((t, r) => t + c.of(r), 0))}</th>)}</tr>
            </tbody>
            <tfoot><tr className="edge"><td colSpan={columns.length + 2}></td></tr></tfoot>
          </table>
          <div className="closing">
            <table>
              <thead><tr><th>To pay by the 15th of next month</th><th className="num">From employee</th><th className="num">From company</th><th className="num">Total to pay</th></tr></thead>
              <tbody>{due.map(([name, a, b]) => <tr key={name}><td>{name}</td><td className="num">{rm(a)}</td><td className="num">{rm(b)}</td><td className="num total">{rm(a + b)}</td></tr>)}
                <tr className="sum"><th>Total</th>{[1, 2].map((k) => <th key={k} className="num">{rm(due.reduce((t, d) => t + (d[k] as number), 0))}</th>)}<th className="num">{rm(due.reduce((t, [, a, b]) => t + a + b, 0))}</th></tr>
              </tbody>
            </table>
            <div className="sign"><div>Prepared by</div><div>Checked by</div></div>
          </div>
        </section>
      </div>
      <BackToTop />
    </>
  );
}
