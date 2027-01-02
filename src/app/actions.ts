"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { loadRun, worksIn } from "@/lib/data";
import { FormError, MONTHS, date, hours, money, month, required, text } from "@/lib/format";
import type { PayInput } from "@/lib/payroll/engine";
import { sixtieth } from "@/lib/payroll/form-e";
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
    if (error.message.includes("month")) throw new FormError("That month already has a payroll.");
    throw new FormError("This entry already exists.");
  }
  if (error.code === "23503") throw new FormError("This employee has payslips and cannot be deleted. Set a resign date instead.");
  if (error.code === "P0001") throw new FormError(error.message); // raised by our own database rules
  throw new Error(error.message);
}

/** Supabase signs in by email, so a username is stored as an address that can never receive mail. */
const loginEmail = (name: string) => (name.includes("@") ? name : `${name.toLowerCase()}@sys-payroll.invalid`);

export async function login(_: State, f: FormData): Promise<State> {
  const { error } = await (await db()).auth.signInWithPassword({ email: loginEmail(text(f, "username")), password: String(f.get("password") ?? "") });
  if (error?.code === "invalid_credentials") return { error: "Username or password is wrong." };
  if (error?.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
  if (error) return { error: "Cannot reach the database. If it has not been used for a while, it may be paused: open Supabase and resume the syshr project." };
  redirect("/");
}
export async function logout() {
  await (await db()).auth.signOut();
  redirect("/login");
}

export async function changePassword(_: State, f: FormData): Promise<State> {
  const [current, password, again] = ["current", "password", "again"].map((k) => String(f.get(k) ?? ""));
  if (password.length < 10) return { error: "The new password needs at least 10 characters." };
  if (new TextEncoder().encode(password).length > 72) return { error: "The new password is too long. Use 72 characters or fewer." };
  if (password !== again) return { error: "The two new passwords are not the same." };
  if (password === current) return { error: "The new password is the same as the current one." };
  const { auth } = await db();
  const { data: { user } } = await auth.getUser();
  if (!user?.email) redirect("/login");
  // Ask for the current password again, so an unlocked phone is not enough to take over the account.
  const signIn = await auth.signInWithPassword({ email: user.email, password: current });
  if (signIn.error?.code === "invalid_credentials") return { error: "The current password is wrong." };
  if (signIn.error?.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
  if (signIn.error) return { error: "Cannot reach the database. The password was not changed." };
  const { error } = await auth.updateUser({ password });
  if (error?.code === "weak_password") return { error: "That password is too easy to guess. Choose another." };
  if (error) return { error: "The password was not changed. Try again." };
  const others = await auth.signOut({ scope: "others" });
  return { ok: others.error ? "Password changed, but other devices may still be signed in." : "Password changed." };
}

export async function saveCompany(_: State, f: FormData) {
  return attempt(async () => {
    const row = { name: required(f, "name", "Company name"), registration_no: text(f, "registration_no"), old_registration_no: text(f, "old_registration_no"), address: text(f, "address") };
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
    const numbers = f.getAll("earlierMonth").map(Number);
    if (numbers.some((m, i) => !Number.isInteger(m) || m < 1 || m > 12 || numbers.indexOf(m) !== i)) throw new FormError("Earlier pay: the months are not valid.");
    const months = numbers.map((m, i) => {
      const cell = (k: string, name: string) => {
        const one = new FormData();
        one.set("v", f.getAll(`earlier_${k}`)[i] ?? "");
        return money(one, "v", `Earlier pay, ${MONTHS[m - 1]} ${name}`);
      };
      return { month: m, gross: cell("gross", "gross pay"), socso: f.getAll("earlier_socso")[i] ? cell("socso", "SOCSO") : null, bik: cell("bik", "BIK"), epf: cell("epf", "EPF"), pcb: cell("pcb", "PCB") };
    });
    const year = text(f, "earlierYear");
    if (months.length && !/^20\d\d$/.test(year)) throw new FormError("Enter the year for the earlier pay, such as 2026.");
    // Older totals are left alone until the month table replaces them
    const opening = text(f, "earlierKeep") ? {} : {
      opening_year: months.length ? Number(year) : null, opening_months: months, opening_gross: 0, opening_epf: 0, opening_pcb: 0,
    };
    const amounts = f.getAll("bikAmount");
    const bik = f.getAll("bikFrom").map((from, i) => {
      const line = new FormData();
      line.set("from", from); line.set("amount", amounts[i] ?? "");
      required(line, "amount", "Benefit in kind amount");
      return { from: date(line, "from", "Benefit in kind effective date"), amount: money(line, "amount", "Benefit in kind amount") };
    }).sort((a, b) => a.from.localeCompare(b.from));
    if (new Set(bik.map((b) => b.from.slice(0, 7))).size < bik.length) throw new FormError("Benefit in kind: use one line for each month.");
    const row: Record<string, unknown> = {
      full_name: required(f, "full_name", "Name"), ic_no: ic,
      date_of_birth: date(f, "date_of_birth", "Date of birth"), nationality: text(f, "nationality"),
      join_date: join, resign_date: resign, epf_no: text(f, "epf_no"), socso_no: text(f, "socso_no") || ic, tax_no: text(f, "tax_no"),
      socso_category: Number(text(f, "socso_category")), skbbk: skbbk === "yes", marital_status: text(f, "marital_status"),
      spouse_working: text(f, "spouse_working") === "yes", children, ot_hours_per_day: hours(f, "ot_hours_per_day", "Usual OT hours a day") ?? 0, bank_name: text(f, "bank_name"), bank_account: text(f, "bank_account"),
      ...opening, bik,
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
    const pay = await s.from("salary_history").insert({ employee_id: data!.id, effective_from: join, amount });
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
    const row = { employee_id: id, effective_from: date(f, "from", "Effective date"), amount };
    check((await (await db()).from("salary_history").upsert(row, { onConflict: "employee_id,effective_from" })).error);
    return { ok: "Saved." };
  });
}
export async function saveFormE(year: number, _: State, f: FormData) {
  return attempt(async () => {
    const tin = text(f, "employer_tin").replace(/^E/i, "").replace(/[-\s]/g, "");
    if (tin && !/^\d{10}$/.test(tin)) throw new FormError("The E number must have 10 digits, such as 0123456708.");
    const s = await db();
    const people = await s.from("employees").select("id, full_name, date_of_birth, children");
    check(people.error);
    const rows = people.data!.filter((e) => f.has(`status-${e.id}`)).map((e) => {
      const row: Record<string, unknown> = { job_status: Number(text(f, `status-${e.id}`)) };
      if (f.has(`end-${e.id}`)) {
        const end = date(f, `end-${e.id}`, `${e.full_name}: Retirement or contract end`);
        row.contract_end = end === sixtieth(e.date_of_birth) ? null : end; // stays right if the birth date is corrected
        if (end < `${year}-01-01`) throw new FormError(`${e.full_name}: The retirement or contract end date is before ${year}.`);
      }
      if (f.has(`children-${e.id}`)) {
        const n = Number(text(f, `children-${e.id}`));
        if (!Number.isInteger(n) || n < 1 || n > 30) throw new FormError(`${e.full_name}: Number of children is not valid.`);
        row.children_count = n === e.children ? null : n;
      }
      return { id: e.id as string, row };
    });
    check((await s.from("company").update({ employer_tin: tin }).eq("id", 1)).error);
    for (const r of await Promise.all(rows.map(({ id, row }) => s.from("employees").update(row).eq("id", id)))) check(r.error);
    return { ok: "Saved." };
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
function days(f: FormData, key: string, who = "") {
  const v = text(f, key);
  if (!v) throw new FormError(`${who}Key in the number of days.`);
  if (!/^\d{1,2}(\.5)?$/.test(v) || Number(v) > 31) throw new FormError(`${who}Days must be a whole or half number from 0 to 31.`);
  return Number(v);
}
/** Days worked and extra overtime for everyone in the month, saved together so a mistake saves nothing. */
export async function saveOvertime(runId: string, _: State, f: FormData) {
  return attempt(async () => {
    const s = await db();
    const slips = await s.from("payslips").select("id, run_id, employee_id, input, employees(full_name)").eq("run_id", runId);
    check(slips.error);
    const rows = (slips.data as unknown as { id: string; run_id: string; employee_id: string; input: Partial<PayInput>; employees: { full_name: string } }[])
      .filter((p) => f.has(`days-${p.id}`))
      .map(({ employees: { full_name }, input, ...p }) => {
        const minutes = text(f, `minutes-${p.id}`) || "0";
        if (!/^\d{1,4}$/.test(minutes)) throw new FormError(`${full_name}: Extra OT must be a whole number of minutes.`);
        const ticked = f.has(`advance-${p.id}`);
        const advance = ticked ? money(f, `advanceAmount-${p.id}`, `${full_name}: Advance amount`) : 0;
        if (ticked && !advance) throw new FormError(`${full_name}: Key in the advance amount, or untick Advance.`);
        const advanceDate = ticked ? date(f, `advanceDate-${p.id}`, `${full_name}: Advance date`) : "";
        const ownPcb = text(f, `pcbAmount-${p.id}`);
        if (f.has(`pcbOwn-${p.id}`) && !ownPcb) throw new FormError(`${full_name}: Key in the PCB amount, or 0 if there is no tax.`);
        const pcb = ownPcb ? money(f, `pcbAmount-${p.id}`, `${full_name}: PCB`) : null;
        const otDays = days(f, `days-${p.id}`, `${full_name}: `);
        const resigned = f.has(`basicOutOf-${p.id}`); // on the form only when the employee resigns this month
        const basicDays = resigned ? otDays : input.basicDays ?? null;
        const basicOutOf = resigned ? days(f, `basicOutOf-${p.id}`, `${full_name}: Working days in the month. `) : input.basicOutOf ?? null;
        if (basicOutOf === 0) throw new FormError(`${full_name}: Working days in the month cannot be 0.`);
        if (resigned && otDays > basicOutOf!) throw new FormError(`${full_name}: Days worked cannot be more than the ${basicOutOf} working days in the month.`);
        return { ...p, input: { ...input, advance, advanceDate, pcb, basicDays, basicOutOf, otDays, otMinutes: Number(minutes) } };
      });
    if (rows.length) check((await s.from("payslips").upsert(rows)).error);
    return { ok: "Saved. The pay below is updated." };
  });
}
export async function createRun(_: State, f: FormData) {
  return attempt(async () => {
    const m = month(f, "month", "Month");
    // A newer year can start before its PCB rates are here: PCB is keyed in by hand until then
    const year = Number(m.slice(0, 4)), first = Math.min(...Object.keys(PCB_YEARS).map(Number)), latest = Math.max(...Object.keys(PCB_YEARS).map(Number), new Date().getFullYear() + 1);
    if (year < first || year > latest) throw new FormError(`Choose a month from ${first} to ${latest}.`);
    const { data, error } = await (await db()).from("payroll_runs").insert({ month: m, ot_days: days(f, "otDays") }).select("id").single();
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
export async function saveSlip(runId: string, slipId: string, _: State, f: FormData) {
  return attempt(async () => {
    const s = await db();
    const slip = await s.from("payslips").select("input").eq("id", slipId).eq("run_id", runId).single();
    check(slip.error);
    const input: Partial<PayInput> = {
      ...slip.data!.input, reimbursement: money(f, "reimbursement", "Reimbursement"),
      deductionLabel: text(f, "deductionLabel"), deduction: money(f, "deduction", "Other deduction"),
    };
    check((await s.from("payslips").update({ input }).eq("id", slipId).eq("run_id", runId)).error);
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
