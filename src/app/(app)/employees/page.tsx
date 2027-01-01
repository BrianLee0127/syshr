import Link from "next/link";
import { EMPLOYEE_COLUMNS, salaryOn, type EmployeeRow } from "@/lib/data";
import { maskIc, rm } from "@/lib/format";
import { db, must } from "@/lib/supabase";

export default async function Employees() {
  const list = must(await (await db()).from("employees").select(EMPLOYEE_COLUMNS).order("employee_no")) as EmployeeRow[];
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Malaysia
  return (
    <>
      <div className="between"><h1>Employees</h1><Link className="button" href="/employees/new">Add employee</Link></div>
      <div className="card scroll">
        {list.length === 0 ? <p className="soft">No employees yet.</p> : (
          <table>
            <thead><tr><th>No.</th><th>Name</th><th>IC</th><th>SKBBK</th><th>Status</th><th className="num">Basic (RM)</th></tr></thead>
            <tbody>{list.map((e) => {
              const basic = salaryOn(e, today);
              return (
                <tr key={e.id}>
                  <td>{e.employee_no}</td><td><Link href={`/employees/${e.id}`}>{e.full_name}</Link></td><td>{maskIc(e.ic_no)}</td>
                  <td>{e.skbbk ? "Yes" : "No"}</td><td>{e.resign_date && e.resign_date < today ? "Left" : "Active"}</td>
                  <td className="num">{basic === null ? "-" : rm(basic)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
