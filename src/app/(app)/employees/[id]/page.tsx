import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteEmployee, saveEmployee, saveSalary } from "../../../actions";
import { Form } from "../../../form";
import { Icon } from "../../../icons";
import { EmployeeFields } from "../fields";
import { EMPLOYEE_COLUMNS, type EmployeeRow } from "@/lib/data";
import { monthName, rm } from "@/lib/format";
import { db, must } from "@/lib/supabase";

export default async function EmployeePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const e = must(await (await db()).from("employees").select(EMPLOYEE_COLUMNS).eq("id", id).limit(1))[0] as EmployeeRow | undefined;
  if (!e) notFound();
  return (
    <>
      <Link className="back" href="/employees"><Icon name="back" />All employees</Link>
      <h1>{e.full_name}</h1>
      <div>
        <div className="card">
          <h2>Basic salary</h2>
          <table><tbody>{[...e.salary_history].sort((a, b) => b.effective_from.localeCompare(a.effective_from)).map((s) => (
            <tr key={s.id}><td>From {monthName(s.effective_from)}</td><td className="num">{rm(s.amount)}</td></tr>
          ))}</tbody></table>
          <br />
          <Form action={saveSalary.bind(null, id)} submit="Save salary">
            <div className="grid">
              <label>From month<input type="month" name="from" required /></label>
              <label>New basic (RM)<input name="amount" inputMode="decimal" required /></label>
            </div>
          </Form>
        </div>
      </div>
      <div className="card"><Form action={saveEmployee.bind(null, id)} submit="Save details"><EmployeeFields e={e} /></Form></div>
      <Form action={deleteEmployee.bind(null, id)} submit="Delete employee" danger confirm="Delete this employee? This cannot be undone." />
    </>
  );
}
