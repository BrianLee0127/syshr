import Link from "next/link";
import { logout } from "../actions";
import { db, must } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const allowed = must(await (await db()).from("admins").select("user_id")).length > 0;
  return (
    <>
      <header className="top">
        <strong>syshr</strong>
        <Link href="/">Payroll</Link><Link href="/employees">Employees</Link><Link href="/settings">Settings</Link>
        <form action={logout}><button className="plain">Sign out</button></form>
      </header>
      <main>
        {allowed ? children : <p>This account has no access. Add it to the admins table.</p>}
      </main>
    </>
  );
}
