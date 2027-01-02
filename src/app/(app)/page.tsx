import Link from "next/link";
import { createRun } from "../actions";
import { Form } from "../form";
import { Pill, Stat } from "./parts";
import { loadRun, type Run } from "@/lib/data";
import { monthName, rm } from "@/lib/format";
import { db, must } from "@/lib/supabase";

export default async function Runs() {
  const runs = must(await (await db()).from("payroll_runs").select("*").order("month", { ascending: false })) as Run[];
  const latest = runs[0] && await loadRun(runs[0].id);
  const sum = (k: "net" | "employerCost") => (latest ? `RM ${rm(latest.slips.reduce((t, s) => t + s.result[k], 0))}` : "-");
  const note = latest ? monthName(latest.run.month) : "No payroll yet";
  // A year can be filed once it is over, or once its December is here
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Malaysia
  const years = [...new Set(runs.map((r) => r.month.slice(0, 4)))].filter((y) => y < today.slice(0, 4) || runs.some((r) => r.month === `${y}-12-01`));
  return (
    <>
      <h1>Payroll</h1>
      <div className="home">
      <div className="card">
        <h2>Start a month</h2>
        <Form action={createRun} submit="Let's go" className="row">
          <label>Month<input type="month" name="month" required /></label>
          <label>Days worked<input name="otDays" inputMode="decimal" defaultValue={26} required /><small>For example, 25 if there was one public holiday. You can change it for each employee next.</small></label>
        </Form>
      </div>
      <Stat icon="payroll" label="Net pay to staff" value={sum("net")} note={note} />
      <Stat icon="cost" label="Total company cost" value={sum("employerCost")} note={note} />
      </div>
      <div className="card">
        {runs.length === 0 ? <p className="soft">No payroll yet. Add your employees first, then create a month.</p> : (
          <table className="list">
            <thead><tr><th>Month</th><th>Status</th></tr></thead>
            <tbody>{runs.map((r) => (
              <tr key={r.id}><td><Link href={`/payroll/${r.id}`}>{monthName(r.month)}</Link></td><td>{r.status === "draft" ? <Pill tone="wait">Draft</Pill> : <Pill tone="good">Finalised</Pill>}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
      {years.length > 0 && (
        <div className="card">
          <h2>Year end</h2>
          <p className="soft">The yearly return to LHDN, with every employee&apos;s pay.</p>
          <div className="actions">{years.map((y) => <Link key={y} className="button plain" href={`/form-e/${y}`}>Borang E {y}</Link>)}</div>
        </div>
      )}
    </>
  );
}
