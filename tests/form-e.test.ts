import { expect, test } from "vitest";
import type { EmployeeRow } from "@/lib/data";
import { EMPTY_INPUT, calculate } from "@/lib/payroll/engine";
import { cp8dLine, filingDates, filingState, formE, monthList, ready, type FormERow, type YearRun } from "@/lib/payroll/form-e";

const person = (o: Partial<EmployeeRow> = {}): EmployeeRow => ({
  id: "a", full_name: "Ali bin Ahmad", ic_no: "730510125580", date_of_birth: "1973-05-10", nationality: "citizen", join_date: "2020-01-01", resign_date: null,
  epf_no: "1", socso_no: "1", tax_no: "IG 03770324020", socso_category: 1, skbbk: true, marital_status: "single", spouse_working: false, children: 0, ot_hours_per_day: 0,
  bank_name: "", bank_account: "", bik: [], opening_year: 2026, opening_months: [], opening_gross: 0, opening_epf: 0, opening_pcb: 0,
  job_status: 2, contract_end: null, children_count: null, salary_history: [], ...o,
});
const months = (n: number, o = {}) => Array.from({ length: n }, (_, i) => ({ month: i + 1, gross: 600000, bik: 22085, epf: 66000, pcb: 23180, socso: 4165, ...o }));
const slip = calculate({
  month: "2026-12-01", basic: 600000, otDays: 26, benefitInKind: 22085, input: { ...EMPTY_INPUT, reimbursement: 5000, advance: 10000, advanceDate: "2026-12-10" },
  employee: { dateOfBirth: "1973-05-10", joinDate: "2020-01-01", resignDate: null, socsoCategory: 1, skbbk: true, maritalStatus: "single", spouseWorking: false, children: 0, otHoursPerDay: 0 },
});
const dec = (status: YearRun["status"] = "finalised"): YearRun => ({ month: "2026-12-01", status, payslips: [{ employee_id: "a", result: status === "finalised" ? slip : null }] });

test("the file line matches LHDN's own example", () => {
  const row: FormERow = {
    id: "", name: "Ali bin Ahmad", tin: "03770324020", ic: "730510125580", category: 3, status: 2, end: "2028-12-15", left: false, children: 1, relief: 200000,
    gross: 5000070, bik: 420080, epf: 360090, pcb: 255525, socso: 15090, problems: [], notes: [],
  };
  // LHDN C.P.8D layout 2026, example 1, without the benefits and deductions this system does not have
  expect(cp8dLine(row)).toBe("Ali bin Ahmad|03770324020|730510125580|3|2|15-12-2028|2|1|2000|50000|4200||||||3600||2555.25|||150");
  expect(cp8dLine(row).split("|")).toHaveLength(22);
  expect(cp8dLine({ ...row, bik: 0, name: "A|B\nC" }).split("|")).toHaveLength(22);
});

test("adds earlier months to finalised payroll; gross has BIK but no claims", () => {
  const f = formE(2026, [person({ opening_months: months(11) })], [dec()]);
  const [r] = f.rows;
  expect(r).toMatchObject({ gross: 12 * 622085, bik: 12 * 22085, epf: 12 * 66000, pcb: 11 * 23180 + slip.pcb, problems: [], notes: [], end: "2033-05-10", tin: "03770324020" });
  expect(r.socso).toBe(11 * 4165 + 2975 + 4465 + 1190); // SOCSO, SKBBK and EIS
  expect(f).toMatchObject({ atYearEnd: 1, withPcb: 1, joined: 0, ceased: 0, drafts: [] });
  expect(ready(f, "0123456708")).toBe(true);
  expect(ready(f, "")).toBe(false);
});

test("says what is missing", () => {
  const problems = (o: Partial<EmployeeRow>, runs = [dec()]) => formE(2026, [person(o)], runs).rows[0].problems.join();
  expect(problems({ opening_year: null })).toContain("January to November");
  expect(problems({ opening_year: 2025, opening_months: months(11) })).toContain("January to November");
  expect(problems({ opening_gross: 1 })).toContain("totals only");
  expect(problems({ opening_months: months(11, { socso: null }) })).toContain("No SOCSO keyed in for January to November");
  expect(problems({ opening_months: months(11, { socso: 0 }) })).toBe("");
  const draft = formE(2026, [person({ opening_months: months(11) })], [dec("draft")]);
  expect(draft.drafts).toEqual(["2026-12-01"]);
  expect(ready(draft, "0123456708")).toBe(false);
  expect(monthList([1, 2, 3, 5, 11, 12])).toBe("January to March, May, November to December");
});

test("joiners, leavers and pay from an earlier employer", () => {
  const joined = formE(2026, [person({ join_date: "2026-12-01", opening_months: months(11) })], [dec()]);
  expect(joined.rows[0]).toMatchObject({ gross: slip.taxable, problems: [] }); // January to November belong to the earlier employer
  expect(joined).toMatchObject({ joined: 1, atYearEnd: 1 });
  const left = formE(2026, [person({ resign_date: "2026-03-15", opening_months: months(3) })], []);
  expect(left.rows[0]).toMatchObject({ gross: 3 * 622085, problems: [], end: "2026-03-15", left: true });
  expect(left).toMatchObject({ ceased: 1, atYearEnd: 0 });
  expect(formE(2026, [person({ resign_date: "2025-12-31" }), person({ join_date: "2027-01-01" })], []).rows).toHaveLength(0);
  expect(formE(2026, [person({ resign_date: "2026-12-31", opening_months: months(11) })], [dec()])).toMatchObject({ atYearEnd: 1, ceased: 1 });
});

test("children follow PCB, with the real number when keyed in", () => {
  const row = (o: Partial<EmployeeRow>) => formE(2026, [person(o)], []).rows[0];
  expect(row({ marital_status: "married", spouse_working: true, children: 5, children_count: 2 })).toMatchObject({ category: 3, children: 2, relief: 1000000 });
  expect(row({ marital_status: "married", children: 2 })).toMatchObject({ category: 2, children: 2, relief: 400000 });
  expect(row({ children: 2 })).toMatchObject({ category: 1, children: 0, relief: 0 });
  expect(row({ date_of_birth: "1980-02-29" }).end).toBe("2040-02-29");
});

test("filing dates follow LHDN's programme, both days included", () => {
  const [file, form] = filingDates(2026);
  expect(["2026-12-31", "2027-01-01", "2027-02-25", "2027-02-26"].map((d) => filingState(file, d))).toEqual(["Not open yet", "Open now", "Open now", "Last day passed"]);
  expect(["2027-02-28", "2027-03-01", "2027-03-31", "2027-04-01"].map((d) => filingState(form, d))).toEqual(["Not open yet", "Open now", "Open now", "Last day passed"]);
});
