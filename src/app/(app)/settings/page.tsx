import { saveCompany } from "../../actions";
import { Form } from "../../form";
import type { Company } from "@/lib/data";
import { db, must } from "@/lib/supabase";

export default async function Settings() {
  const c = must(await (await db()).from("company").select("*").single()) as Company;
  return (
    <>
      <h1>Company</h1>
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
    </>
  );
}
