import Link from "next/link";
import { logout } from "../actions";
import { TABLES_VERIFIED } from "@/lib/payroll/tables";
import { db, must } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const allowed = must(await (await db()).from("admins").select("user_id")).length > 0;
  return (
    <>
      <header className="top">
        <strong>syshr</strong>
        <Link href="/">Payroll</Link><Link href="/employees">Employees</Link><Link href="/settings">Company</Link>
        <form action={logout}><button className="plain">Sign out</button></form>
      </header>
      <main>
        {allowed && !TABLES_VERIFIED && (
          <div className="notice">Statutory amounts are provisional. Do not pay staff from them until the official tables have been checked. Overtime is not included yet.</div>
        )}
        {allowed ? children : <p>This account has no access. Add it to the admins table.</p>}
      </main>
    </>
  );
}
