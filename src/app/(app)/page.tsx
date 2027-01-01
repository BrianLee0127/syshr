import Link from "next/link";
import { createRun } from "../actions";
import { Form } from "../form";
import type { Run } from "@/lib/data";
import { monthName } from "@/lib/format";
import { db, must } from "@/lib/supabase";

export default async function Runs() {
  const runs = must(await (await db()).from("payroll_runs").select("*").order("month", { ascending: false })) as Run[];
  return (
    <>
      <h1>Payroll</h1>
      <div className="card">
        <h2>Start a month</h2>
        <Form action={createRun} submit="Create payroll" className="row">
          <label>Month<input type="month" name="month" required /></label>
          <label>Days worked<input name="otDays" inputMode="decimal" defaultValue={26} required /><small>Used for overtime. For example, 25 if there was one public holiday.</small></label>
        </Form>
      </div>
      <div className="card">
        {runs.length === 0 ? <p className="soft">No payroll yet. Add your employees first, then create a month.</p> : (
          <table>
            <thead><tr><th>Month</th><th>Status</th></tr></thead>
            <tbody>{runs.map((r) => (
              <tr key={r.id}><td><Link href={`/payroll/${r.id}`}>{monthName(r.month)}</Link></td><td>{r.status === "draft" ? "Draft" : "Finalised"}</td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
