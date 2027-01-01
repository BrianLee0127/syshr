import { notFound } from "next/navigation";
import { addAllowance, deleteEmployee, removeAllowance, saveEmployee, saveSalary } from "../../../actions";
import { Form } from "../../../form";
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
      <h1>{e.full_name}</h1>
      <div className="cols">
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
        <div className="card">
          <h2>Fixed monthly allowances</h2>
          {e.employee_allowances.map((a) => (
            <div key={a.id} className="between"><span>{a.name}: RM{rm(a.amount)}</span><Form action={removeAllowance.bind(null, a.id)} submit="Remove" danger /></div>
          ))}
          <Form action={addAllowance.bind(null, id)} submit="Add allowance">
            <div className="grid">
              <label>Name<input name="name" required /></label>
              <label>Amount (RM)<input name="amount" inputMode="decimal" required /></label>
            </div>
          </Form>
          <p className="soft">Counted for EPF, SOCSO, EIS, SKBBK and PCB.</p>
        </div>
      </div>
      <div className="card"><Form action={saveEmployee.bind(null, id)} submit="Save details"><EmployeeFields e={e} /></Form></div>
      <Form action={deleteEmployee.bind(null, id)} submit="Delete employee" danger confirm="Delete this employee? This cannot be undone." />
    </>
  );
}
