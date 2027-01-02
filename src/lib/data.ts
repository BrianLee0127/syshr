import { EMPTY_INPUT, bikOn, calculate, daysEmployed, earlierPay, monthEnd, type Bik, type EarlierMonth, type PayInput, type PayResult } from "./payroll/engine";
import { formE, type YearRun } from "./payroll/form-e";
import type { Ytd } from "./payroll/pcb";
import { PCB_YEARS } from "./payroll/tables";
import { db, must } from "./supabase";

export type EmployeeRow = {
  id: string; full_name: string; ic_no: string; date_of_birth: string;
  nationality: "citizen" | "pr"; join_date: string; resign_date: string | null;
  epf_no: string; socso_no: string; tax_no: string; socso_category: 1 | 2; skbbk: boolean;
  marital_status: "single" | "married" | "divorced_widowed"; spouse_working: boolean; children: number; ot_hours_per_day: number;
  bank_name: string; bank_account: string; bik: Bik[]; opening_year: number | null;
  opening_months: EarlierMonth[]; opening_gross: number; opening_epf: number; opening_pcb: number;
  job_status: number; contract_end: string | null; children_count: number | null;
  salary_history: { id: string; effective_from: string; amount: number }[];
};
export type Run = {
  id: string; month: string; ot_days: number; status: "draft" | "finalised"; finalised_at: string | null;
  reopen_log: { at: string; reason: string }[];
};
export type Company = { name: string; registration_no: string; old_registration_no?: string; address: string };
export type Snapshot = Pick<EmployeeRow, "full_name" | "ic_no" | "epf_no" | "socso_no" | "tax_no" | "bank_name" | "bank_account"> & { company: Company };
export type Slip = { id: string; employeeId: string; input: PayInput; result: PayResult; who: Snapshot };

export const EMPLOYEE_COLUMNS = "*, salary_history(id, effective_from, amount)";

export const worksIn = (month: string, e: { join_date: string; resign_date: string | null }) =>
  daysEmployed(month, e.join_date, e.resign_date) > 0;

/** A run with every payslip: stored results when finalised, otherwise calculated from current data. */
export async function loadRun(id: string): Promise<{ run: Run; slips: Slip[]; notes: string[] } | null> {
  const s = await db();
  const run = must(await s.from("payroll_runs").select("*").eq("id", id).limit(1))[0] as Run | undefined;
  if (!run) return null;
  const rows = must(
    await s.from("payslips").select("id, employee_id, input, result, employee_snapshot").eq("run_id", id),
  ) as { id: string; employee_id: string; input: Partial<PayInput>; result: PayResult | null; employee_snapshot: Snapshot | null }[];
  const sort = (a: Slip, b: Slip) => a.who.full_name.localeCompare(b.who.full_name, "en");

  if (run.status === "finalised") {
    const slips = rows.map((r) => ({
      id: r.id, employeeId: r.employee_id, input: { ...EMPTY_INPUT, ...r.input }, result: r.result!, who: r.employee_snapshot!,
    }));
    return { run, slips: slips.sort(sort), notes: [] };
  }

  const year = Number(run.month.slice(0, 4));
  const [emps, company, earlier] = await Promise.all([
    s.from("employees").select(EMPLOYEE_COLUMNS).then((r) => must(r) as EmployeeRow[]),
    s.from("company").select("name, registration_no, old_registration_no, address").single().then((r) => must(r) as Company),
    s.from("payroll_runs").select("month, status, payslips(employee_id, result)")
      .gte("month", `${year}-01-01`).lt("month", run.month)
      .then((r) => must(r) as { month: string; status: string; payslips: { employee_id: string; result: PayResult | null }[] }[]),
  ]);

  const notes: string[] = [];
  if (!PCB_YEARS[year]) notes.push(`The PCB rates for ${year} are not in the system yet, so PCB cannot be worked out or checked here. Key in PCB for each employee, using LHDN's PCB calculator.`);
  if (earlier.some((r) => r.status === "draft"))
    notes.push("An earlier month is still a draft. Finalise it first, because PCB here depends on it.");
  const missing = Number(run.month.slice(5, 7)) - 1 - earlier.length;
  if (missing > 0 && emps.some((e) => e.join_date < run.month && e.opening_year !== year && rows.some((r) => r.employee_id === e.id)))
    notes.push(`${missing} earlier month(s) of ${year} have no payroll here. Enter each employee's earlier pay on their employee page so PCB is right.`);
  const added = emps.filter((e) => worksIn(run.month, e) && !rows.some((r) => r.employee_id === e.id));
  if (added.length) notes.push(`Not in this payroll: ${added.map((e) => e.full_name).join(", ")}. Use "Update employee list".`);

  const slips = rows.map((r) => {
    const e = emps.find((x) => x.id === r.employee_id)!;
    const open = e.opening_year === year;
    const ran = earlier.filter((x) => x.payslips.some((p) => p.employee_id === e.id)).map((x) => Number(x.month.slice(5, 7)));
    const ytd: Ytd = !open ? { gross: 0, epf: 0, pcb: 0 }
      : e.opening_months.length ? earlierPay(e.opening_months, run.month, ran)
      : { gross: e.opening_gross, epf: e.opening_epf, pcb: e.opening_pcb };
    for (const p of earlier.flatMap((x) => x.payslips)) {
      if (p.employee_id !== e.id || !p.result) continue;
      ytd.gross += p.result.taxable; ytd.epf += p.result.epfEmployee;
      ytd.pcb += p.result.pcb;
    }
    const input = { ...EMPTY_INPUT, ...r.input };
    const bik = bikOn(e.bik, run.month);
    const result = calculate({
      month: run.month,
      employee: {
        dateOfBirth: e.date_of_birth, joinDate: e.join_date, resignDate: e.resign_date,
        socsoCategory: e.socso_category, skbbk: e.skbbk, maritalStatus: e.marital_status,
        spouseWorking: e.spouse_working, children: e.children, otHoursPerDay: e.ot_hours_per_day,
      },
      basic: salaryOn(e, monthEnd(run.month)),
      otDays: run.ot_days,
      input,
      ytd,
      benefitInKind: bik.amount,
    });
    if (!e.epf_no) result.warnings.push("Missing EPF number.");
    if (bik.expired) result.warnings.push(`The benefit in kind is from an earlier year, so it is not counted. Add a line for ${year} on the employee page.`);
    if (!worksIn(run.month, e)) result.errors.push("Not employed in this month. Use \"Update employee list\" to remove.");
    const { full_name, ic_no, epf_no, tax_no, bank_name, bank_account } = e;
    return {
      id: r.id, employeeId: e.id, input, result,
      // PERKESO uses the IC number as the SOCSO number
      who: { full_name, ic_no, epf_no, socso_no: e.socso_no || ic_no, tax_no, bank_name, bank_account, company },
    };
  });
  return { run, slips: slips.sort(sort), notes };
}

/** Years with payroll here that can be filed: over already, or with a December payroll. Latest first. */
export async function formEYears() {
  const runs = must(await (await db()).from("payroll_runs").select("month").order("month", { ascending: false })) as { month: string }[];
  const now = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 4); // Malaysia
  return [...new Set(runs.map((r) => r.month.slice(0, 4)))].filter((y) => y < now || runs.some((r) => r.month === `${y}-12-01`));
}

/** Form E for a year. null when the year is not valid. */
export async function loadFormE(year: string) {
  if (!/^20\d\d$/.test(year)) return null;
  const s = await db();
  const [employees, runs, company] = await Promise.all([
    s.from("employees").select(EMPLOYEE_COLUMNS).then((r) => must(r) as EmployeeRow[]),
    s.from("payroll_runs").select("month, status, payslips(employee_id, result)").gte("month", `${year}-01-01`).lte("month", `${year}-12-31`).order("month").then((r) => must(r) as YearRun[]),
    s.from("company").select("*").single().then((r) => must(r) as Company & { employer_tin: string }),
  ]);
  return { form: formE(Number(year), employees, runs), company };
}

export const salaryOn = (e: Pick<EmployeeRow, "salary_history">, day: string) =>
  e.salary_history.filter((x) => x.effective_from <= day).sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0]?.amount ?? null;
