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
  return (
    <>
      <h1>Payroll</h1>
      <div className="home">
      <div className="card">
        <h2>Start a month</h2>
        <Form action={createRun} submit="Next: days and overtime" className="row">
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
    </>
  );
}
