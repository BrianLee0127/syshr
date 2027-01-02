import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEmployee, saveEmployee, saveSalary } from "../../../actions";
import { Form } from "../../../form";
import { Icon } from "../../../icons";
import { EmployeeFields } from "../fields";
import { EMPLOYEE_COLUMNS, type EmployeeRow } from "@/lib/data";
import { dayName, rm } from "@/lib/format";
import { db, must } from "@/lib/supabase";

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = must(await (await db()).from("employees").select(EMPLOYEE_COLUMNS).eq("id", id).limit(1))[0] as EmployeeRow | undefined;
  if (!e) notFound();
  return (
    <>
      <Link className="back" href="/employees"><Icon name="back" />All employees</Link>
      <h1>{e.full_name}</h1>
      <div className="card"><Form action={saveEmployee.bind(null, id)} submit="Save details"><EmployeeFields e={e} /></Form></div>
      <div className="card">
        <h2>Salary history</h2>
        <table className="salary">
          <thead><tr><th>Effective date</th><th className="num">Basic salary (RM a month)</th></tr></thead>
          <tbody>{[...e.salary_history].sort((a, b) => b.effective_from.localeCompare(a.effective_from)).map((s) => (
            <tr key={s.id}><td>{dayName(s.effective_from)}</td><td className="num">{rm(s.amount)}</td></tr>
          ))}</tbody>
        </table>
        <details className="change">
          <summary className="button plain">Change salary</summary>
          <p className="soft">Only when the basic salary changes. Payroll uses the new salary for the whole month of its effective date, and every month after.</p>
          <Form action={saveSalary.bind(null, id)} submit="Save new salary">
            <div className="grid">
              <label>Effective date<input type="date" name="from" required /></label>
              <label>New basic salary (RM a month)<input name="amount" inputMode="decimal" required /></label>
            </div>
          </Form>
        </details>
      </div>
      <Form action={deleteEmployee.bind(null, id)} submit="Delete employee" danger confirm="Delete this employee? This cannot be undone." />
    </>
  );
}
