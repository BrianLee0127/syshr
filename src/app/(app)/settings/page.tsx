import { changePassword, saveCompany } from "../../actions";
import { Form } from "../../form";
import { PasswordInput } from "../../password";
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
            <label>New registration no.<input name="registration_no" defaultValue={c.registration_no} /><small>12 digits, for example 202001012345.</small></label>
            <label>Old registration no.<input name="old_registration_no" defaultValue={c.old_registration_no} /><small>For example 1234567-A.</small></label>
            <label>Address<textarea name="address" rows={3} defaultValue={c.address} /></label>
          </div>
        </Form>
      </div>
      <h2>Change password</h2>
      <div className="card">
        <p className="soft">Use at least 10 characters, and a password you do not use anywhere else. Other phones and computers will be signed out.</p>
        <Form action={changePassword} submit="Change password" clear>
          <div className="grid">
            <PasswordInput name="current" label="Current password" autoComplete="current-password" />
            <PasswordInput name="password" label="New password" autoComplete="new-password" minLength={10} />
            <PasswordInput name="again" label="New password again" autoComplete="new-password" />
          </div>
        </Form>
      </div>
    </>
  );
}
