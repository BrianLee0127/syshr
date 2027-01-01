import { logout } from "../actions";
import { Icon, Logo } from "../icons";
import { Nav } from "./nav";
import { db, must } from "@/lib/supabase";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const allowed = must(await (await db()).from("admins").select("user_id")).length > 0;
  return (
    <div className="shell">
      <aside>
        <Logo />
        <Nav />
        <form action={logout}><button className="signout"><Icon name="logout" />Sign out</button></form>
      </aside>
      <main>
        {allowed ? children : <p className="card">This account has no access. Add it to the admins table.</p>}
      </main>
    </div>
  );
}
