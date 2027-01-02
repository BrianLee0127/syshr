import Link from "next/link";
import { EMPLOYEE_COLUMNS, salaryOn, type EmployeeRow } from "@/lib/data";
import { maskIc, rm } from "@/lib/format";
import { Person, Pill } from "../parts";
import { db, must } from "@/lib/supabase";

export default async function Employees() {
  const list = must(await (await db()).from("employees").select(EMPLOYEE_COLUMNS).order("full_name")) as EmployeeRow[];
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // Malaysia
  return (
    <>
      <div className="between"><h1>Employees</h1><Link className="button" href="/employees/new">Add employee</Link></div>
      <div className="card">
        {list.length === 0 ? <p className="soft">No employees yet.</p> : (
          <table className="stack">
            <thead><tr><th>Employee</th><th>IC</th><th>SKBBK (LINDUNG 24 Jam)</th><th>Status</th><th className="num">Basic (RM)</th></tr></thead>
            <tbody>{list.map((e) => {
              const basic = salaryOn(e, today);
              return (
                <tr key={e.id}>
                  <td><Person name={e.full_name}><Link href={`/employees/${e.id}`}>{e.full_name}</Link></Person></td><td data-label="IC">{maskIc(e.ic_no)}</td>
                  <td data-label="SKBBK (LINDUNG 24 Jam)">{e.skbbk ? "Yes" : "No"}</td><td data-label="Status">{e.resign_date && e.resign_date < today ? <Pill tone="off">Left</Pill> : <Pill tone="good">Active</Pill>}</td>
                  <td data-label="Basic (RM)" className="num">{basic === null ? "-" : rm(basic)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        )}
      </div>
    </>
  );
}
