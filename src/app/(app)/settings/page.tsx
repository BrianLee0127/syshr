import { changePassword, saveCompany } from "../../actions";
import { Form } from "../../form";
import type { Company } from "@/lib/data";
import { db, must } from "@/lib/supabase";

export default async function Settings() {
  const c = must(await (await db()).from("company").select("*").single()) as Company;
  return (
    <>
      <h1>Settings</h1>
      <h2>Company</h2>
      <div className="card">
        <p className="soft">Shown at the top of each payslip.</p>
        <Form action={saveCompany} submit="Save">
          <div className="grid">
            <label>Company name<input name="name" defaultValue={c.name} required /></label>
            <label>Registration no.<input name="registration_no" defaultValue={c.registration_no} /></label>
            <label>Address<textarea name="address" rows={3} defaultValue={c.address} /></label>
          </div>
        </Form>
      </div>
      <h2>Change password</h2>
      <div className="card">
        <p className="soft">Use at least 10 characters, and a password you do not use anywhere else. Other phones and computers will be signed out.</p>
        <Form action={changePassword} submit="Change password" clear>
          <div className="grid">
            <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
            <label>New password<input name="password" type="password" autoComplete="new-password" minLength={10} required /></label>
            <label>New password again<input name="again" type="password" autoComplete="new-password" required /></label>
          </div>
        </Form>
      </div>
    </>
  );
}
