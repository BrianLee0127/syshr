"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadRun, worksIn } from "@/lib/data";
import { FormError, date, money, month, required, text } from "@/lib/format";
import { daysInMonth, type PayInput } from "@/lib/payroll/engine";
import { PCB_YEARS } from "@/lib/payroll/tables";
import { db } from "@/lib/supabase";

export type State = { error?: string; ok?: string } | undefined;

/** Run a form action; expected problems come back as a message instead of an error page. */
async function attempt(fn: () => Promise<State | string>): Promise<State> {
  let to: State | string;
  try {
    to = await fn();
  } catch (e) {
    if (e instanceof FormError) return { error: e.message };
    throw e;
  }
  revalidatePath("/", "layout");
  if (typeof to === "string") redirect(to);
  return to;
}
function check(error: { code?: string; message: string } | null) {
  if (!error) return;
  if (error.code === "23505") {
    if (error.message.includes("ic_no")) throw new FormError("Another employee already has this IC number.");
    if (error.message.includes("employee_no")) throw new FormError("Another employee already has this employee number.");
    if (error.message.includes("month")) throw new FormError("That month already has a payroll.");
    throw new FormError("This entry already exists.");
  }
  if (error.code === "23503") throw new FormError("This employee has payslips and cannot be deleted. Set a resign date instead.");
  if (error.code === "P0001") throw new FormError(error.message); // raised by our own database rules
  throw new Error(error.message);
}

export async function login(_: State, f: FormData): Promise<State> {
  const { error } = await (await db()).auth.signInWithPassword({ email: text(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: "Email or password is wrong." };
  redirect("/");
}
export async function logout() {
  await (await db()).auth.signOut();
  redirect("/login");
}

export async function saveCompany(_: State, f: FormData) {
  return attempt(async () => {
    const row = { name: required(f, "name", "Company name"), registration_no: text(f, "registration_no"), address: text(f, "address") };
    check((await (await db()).from("company").update(row).eq("id", 1)).error);
    return { ok: "Saved." };
  });
}

export async function saveEmployee(id: string | null, _: State, f: FormData) {
  return attempt(async () => {
    const ic = required(f, "ic_no", "IC number").replace(/[-\s]/g, "");
    if (!/^\d{12}$/.test(ic)) throw new FormError("IC number must have 12 digits.");
    const skbbk = text(f, "skbbk");
    if (skbbk !== "yes" && skbbk !== "no") throw new FormError("Choose yes or no for SKBBK.");
    const children = Number(text(f, "children") || "0");
    if (!Number.isInteger(children) || children < 0 || children > 30) throw new FormError("Number of children is not valid.");
    const join = date(f, "join_date", "Join date");
    const resign = text(f, "resign_date") ? date(f, "resign_date", "Resign date") : null;
    if (resign && resign < join) throw new FormError("Resign date is before the join date.");
    const year = text(f, "opening_year");
    if (year && !/^20\d\d$/.test(year)) throw new FormError("Year for earlier pay is not valid.");
    const opening = {
      opening_year: year ? Number(year) : null,
      opening_gross: money(f, "opening_gross", "Earlier taxable pay"), opening_epf: money(f, "opening_epf", "Earlier EPF"),
      opening_pcb: money(f, "opening_pcb", "Earlier PCB"), opening_zakat: money(f, "opening_zakat", "Earlier zakat"),
    };
    if (!year && (opening.opening_gross || opening.opening_epf || opening.opening_pcb || opening.opening_zakat))
      throw new FormError("Enter the year for the earlier pay.");
    const row = {
      employee_no: required(f, "employee_no", "Employee number"), full_name: required(f, "full_name", "Name"), ic_no: ic,
      date_of_birth: date(f, "date_of_birth", "Date of birth"), nationality: text(f, "nationality"),
      join_date: join, resign_date: resign, epf_no: text(f, "epf_no"), socso_no: text(f, "socso_no"), tax_no: text(f, "tax_no"),
      socso_category: Number(text(f, "socso_category")), skbbk: skbbk === "yes", marital_status: text(f, "marital_status"),
      spouse_working: text(f, "spouse_working") === "yes", children, bank_name: text(f, "bank_name"), bank_account: text(f, "bank_account"),
      ...opening,
    };
    const s = await db();
    if (id) {
      check((await s.from("employees").update(row).eq("id", id)).error);
      return { ok: "Saved." };
    }
    const amount = money(f, "basic", "Basic salary");
    if (!amount) throw new FormError("Basic salary is required.");
    const { data, error } = await s.from("employees").insert(row).select("id").single();
    check(error);
    const pay = await s.from("salary_history").insert({ employee_id: data!.id, effective_from: join.slice(0, 8) + "01", amount });
    if (pay.error) {
      await s.from("employees").delete().eq("id", data!.id); // do not leave an employee without a salary
      check(pay.error);
    }
    return "/employees";
  });
}
export async function deleteEmployee(id: string, _: State, __: FormData) {
  return attempt(async () => {
    check((await (await db()).from("employees").delete().eq("id", id)).error);
    return "/employees";
  });
}
export async function saveSalary(id: string, _: State, f: FormData) {
  return attempt(async () => {
    const amount = money(f, "amount", "Basic salary");
    if (!amount) throw new FormError("Basic salary is required.");
    const row = { employee_id: id, effective_from: month(f, "from", "Starting month"), amount };
    check((await (await db()).from("salary_history").upsert(row, { onConflict: "employee_id,effective_from" })).error);
    return { ok: "Saved." };
  });
}
export async function addAllowance(id: string, _: State, f: FormData) {
  return attempt(async () => {
    const amount = money(f, "amount", "Amount");
    if (!amount) throw new FormError("Amount is required.");
    check((await (await db()).from("employee_allowances").insert({ employee_id: id, name: required(f, "name", "Name"), amount })).error);
    return { ok: "Added." };
  });
}
export async function removeAllowance(id: string, _: State, __: FormData) {
  return attempt(async () => {
    check((await (await db()).from("employee_allowances").delete().eq("id", id)).error);
    return undefined;
  });
}

async function syncEmployees(runId: string, m: string) {
  const s = await db();
  const [emps, slips] = await Promise.all([
    s.from("employees").select("id, join_date, resign_date"),
    s.from("payslips").select("id, employee_id").eq("run_id", runId),
  ]);
  check(emps.error);
  check(slips.error);
  const active = emps.data!.filter((e) => worksIn(m, e)).map((e) => e.id as string);
  const add = active.filter((id) => !slips.data!.some((p) => p.employee_id === id));
  const drop = slips.data!.filter((p) => !active.includes(p.employee_id)).map((p) => p.id);
  if (add.length) check((await s.from("payslips").insert(add.map((employee_id) => ({ run_id: runId, employee_id })))).error);
  if (drop.length) check((await s.from("payslips").delete().in("id", drop)).error);
}
export async function createRun(_: State, f: FormData) {
  return attempt(async () => {
    const m = month(f, "month", "Month");
    if (!PCB_YEARS[Number(m.slice(0, 4))]) throw new FormError(`Tax tables are only loaded for ${Object.keys(PCB_YEARS).join(", ")}.`);
    const { data, error } = await (await db()).from("payroll_runs").insert({ month: m }).select("id").single();
    check(error);
    await syncEmployees(data!.id, m);
    return `/payroll/${data!.id}`;
  });
}
export async function updateEmployeeList(runId: string, m: string, _: State, __: FormData) {
  return attempt(async () => {
    await syncEmployees(runId, m);
    return { ok: "Employee list updated." };
  });
}
export async function deleteRun(id: string, _: State, __: FormData) {
  return attempt(async () => {
    check((await (await db()).from("payroll_runs").delete().eq("id", id)).error);
    return "/";
  });
}
export async function saveSlip(runId: string, slipId: string, m: string, _: State, f: FormData) {
  return attempt(async () => {
    const days = text(f, "unpaidDays") || "0";
    if (!/^\d+(\.5)?$/.test(days) || Number(days) > daysInMonth(m)) throw new FormError("Unpaid leave must be whole or half days within the month.");
    const input: PayInput = {
      unpaidDays: Number(days),
      allowanceLabel: text(f, "allowanceLabel"), allowance: money(f, "allowance", "Other allowance"),
      bonus: money(f, "bonus", "Bonus"), reimbursement: money(f, "reimbursement", "Reimbursement"),
      deductionLabel: text(f, "deductionLabel"), deduction: money(f, "deduction", "Other deduction"),
      zakat: money(f, "zakat", "Zakat"), cp38: money(f, "cp38", "CP38"),
    };
    check((await (await db()).from("payslips").update({ input }).eq("id", slipId).eq("run_id", runId)).error);
    return { ok: "Saved." };
  });
}
export async function finaliseRun(id: string, _: State, __: FormData) {
  return attempt(async () => {
    const data = await loadRun(id);
    if (!data) throw new FormError("Payroll not found.");
    if (!data.slips.length) throw new FormError("There are no employees in this payroll.");
    const bad = data.slips.find((x) => x.result.errors.length);
    if (bad) throw new FormError(`${bad.who.full_name}: ${bad.result.errors[0]}`);
    const slips = data.slips.map((x) => ({ employee_id: x.employeeId, result: x.result, employee_snapshot: x.who }));
    check((await (await db()).rpc("finalise_run", { p_run: id, p_slips: slips })).error);
    return { ok: "Finalised." };
  });
}
export async function reopenRun(id: string, _: State, f: FormData) {
  return attempt(async () => {
    check((await (await db()).rpc("reopen_run", { p_run: id, p_reason: required(f, "reason", "Reason") })).error);
    return { ok: "Reopened." };
  });
}
