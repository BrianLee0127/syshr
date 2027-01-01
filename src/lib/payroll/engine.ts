import { NO_YTD, pcb, type Ytd } from "./pcb";
import { PCB_YEARS, eis, epf, minimumWage, skbbk, socso } from "./tables";

export type Employee = {
  dateOfBirth: string;
  joinDate: string;
  resignDate: string | null;
  socsoCategory: 1 | 2;
  skbbk: boolean;
  maritalStatus: "single" | "married" | "divorced_widowed";
  spouseWorking: boolean;
  children: number;
};

/** What the boss keys in for one employee for one month. Money in sen. */
export type PayInput = {
  unpaidDays: number;
  allowanceLabel: string;
  allowance: number;
  bonus: number;
  reimbursement: number;
  deductionLabel: string;
  deduction: number;
  zakat: number;
  cp38: number;
};
export const EMPTY_INPUT: PayInput = {
  unpaidDays: 0, allowanceLabel: "", allowance: 0, bonus: 0, reimbursement: 0,
  deductionLabel: "", deduction: 0, zakat: 0, cp38: 0,
};

// How each kind of pay is treated. Overtime will be added here as
// { epf: false, socso: true, pcb: "normal" } once its formula is confirmed.
const KINDS = {
  basic: { epf: true, socso: true, pcb: "normal" },
  allowance: { epf: true, socso: true, pcb: "normal" },
  bonus: { epf: true, socso: false, pcb: "additional" },
  reimbursement: { epf: false, socso: false, pcb: "none" },
} as const;

export type Line = { label: string; note?: string; amount: number };
export type PayResult = {
  earnings: Line[];
  deductions: Line[];
  employer: Line[];
  gross: number;
  totalDeductions: number;
  net: number;
  employerCost: number;
  epfWages: number;
  socsoWages: number;
  /** Taxable pay and EPF for next month's year-to-date. */
  taxable: number;
  epfEmployee: number;
  epfEmployer: number;
  socsoEmployee: number;
  socsoEmployer: number;
  eisEmployee: number;
  eisEmployer: number;
  skbbk: number;
  pcb: number;
  cp38: number;
  zakat: number;
  warnings: string[];
  /** Problems that stop the payroll from being finalised. */
  errors: string[];
};

export const daysInMonth = (monthStart: string) => {
  const [y, m] = monthStart.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const monthEnd = (monthStart: string) => monthStart.slice(0, 8) + daysInMonth(monthStart);

/** Calendar days employed in the month, counting join and resign dates. */
export function daysEmployed(monthStart: string, join: string, resign: string | null) {
  const last = monthEnd(monthStart);
  const from = join > monthStart ? join : monthStart;
  const to = resign && resign < last ? resign : last;
  return from > to ? 0 : Number(to.slice(8)) - Number(from.slice(8)) + 1;
}

export function ageOn(date: string, dob: string) {
  return Number(date.slice(0, 4)) - Number(dob.slice(0, 4)) - (date.slice(5) < dob.slice(5) ? 1 : 0);
}

export function calculate(args: {
  month: string; // first day, YYYY-MM-01
  employee: Employee;
  basic: number | null; // monthly basic in force
  allowances: { name: string; amount: number }[];
  input: PayInput;
  ytd?: Ytd;
}): PayResult {
  const { month, employee: e, allowances, input } = args;
  const ytd = args.ytd ?? NO_YTD;
  const year = Number(month.slice(0, 4));
  const warnings: string[] = [];
  const errors: string[] = [];
  const basic = args.basic ?? 0;
  if (args.basic === null) errors.push("No basic salary is set for this month.");

  const total = daysInMonth(month);
  const employed = daysEmployed(month, e.joinDate, e.resignDate);
  const prorate = (sen: number) => Math.round((sen * employed) / total);

  const pay: { kind: keyof typeof KINDS; line: Line }[] = [];
  const add = (kind: keyof typeof KINDS, label: string, amount: number, note?: string) =>
    amount !== 0 && pay.push({ kind, line: { label, amount, note } });

  const partNote = employed < total ? `${employed} of ${total} days` : undefined;
  add("basic", "Basic salary", prorate(basic), partNote);
  if (input.unpaidDays > employed) errors.push("Unpaid leave is longer than the days employed.");
  else
    add("basic", "Unpaid leave", -Math.round((basic * input.unpaidDays) / total), `${input.unpaidDays} of ${total} days`);
  for (const a of allowances) add("allowance", a.name, prorate(a.amount), partNote);
  add("allowance", input.allowanceLabel || "Other allowance", input.allowance);
  add("bonus", "Bonus", input.bonus);
  add("reimbursement", "Reimbursement", input.reimbursement);

  const sum = (f: (k: (typeof KINDS)[keyof typeof KINDS]) => boolean) =>
    pay.filter((p) => f(KINDS[p.kind])).reduce((s, p) => s + p.line.amount, 0);

  const gross = sum(() => true);
  const epfWages = sum((k) => k.epf);
  const epfWagesNormal = sum((k) => k.epf && k.pcb !== "additional");
  const socsoWages = sum((k) => k.socso);
  const normal = sum((k) => k.pcb === "normal");
  const additional = sum((k) => k.pcb === "additional");

  if (ageOn(monthEnd(month), e.dateOfBirth) >= 60)
    errors.push("Employee is 60 or above. Different EPF, SOCSO and EIS rules apply, which this system does not calculate.");
  else if (ageOn(`${year + 1}${monthEnd(month).slice(4)}`, e.dateOfBirth) >= 60)
    warnings.push("Employee turns 60 within a year. Statutory rules change at 60.");
  if (basic > 0 && basic < minimumWage(month)) warnings.push("Basic salary is below the minimum wage.");
  if (socsoWages > 0 && socsoWages <= 20000 && e.skbbk) warnings.push("SKBBK for wages of RM200 and below is an estimate. Check the PERKESO table.");

  const epfAll = epf(epfWages, epfWagesNormal);
  const epfNormal = epf(epfWagesNormal);
  const s = socso(socsoWages, e.socsoCategory);
  const ei = eis(socsoWages);
  const sk = e.skbbk ? skbbk(socsoWages, month) : 0;

  let tax = 0;
  if (!PCB_YEARS[year]) errors.push(`No PCB table is loaded for ${year}.`);
  else
    tax = pcb({
      year,
      month: Number(month.slice(5, 7)),
      category: e.maritalStatus === "single" ? 1 : e.maritalStatus === "married" && !e.spouseWorking ? 2 : 3,
      children: e.children,
      ytd,
      normal,
      normalEpf: epfNormal.employee,
      additional,
      additionalEpf: epfAll.employee - epfNormal.employee,
      zakat: input.zakat,
    });

  const deductions: Line[] = [
    { label: "EPF (KWSP)", amount: epfAll.employee },
    { label: "SOCSO (PERKESO)", amount: s.employee },
    ...(e.skbbk ? [{ label: "SKBBK (LINDUNG 24 Jam)", amount: sk }] : []),
    { label: "EIS (SIP)", amount: ei.employee },
    { label: "PCB", amount: tax },
    { label: "CP38", amount: input.cp38 },
    { label: "Zakat", amount: input.zakat },
    { label: input.deductionLabel || "Other deduction", amount: input.deduction },
  ].filter((l, i) => i < (e.skbbk ? 5 : 4) || l.amount !== 0);
  const employer: Line[] = [
    { label: "EPF (KWSP)", amount: epfAll.employer },
    { label: "SOCSO (PERKESO)", amount: s.employer },
    { label: "EIS (SIP)", amount: ei.employer },
  ];

  const totalDeductions = deductions.reduce((t, l) => t + l.amount, 0);
  const net = gross - totalDeductions;
  if (net < 0) errors.push("Net pay is negative.");

  return {
    earnings: pay.map((p) => p.line),
    deductions,
    employer,
    gross,
    totalDeductions,
    net,
    employerCost: gross + employer.reduce((t, l) => t + l.amount, 0),
    epfWages,
    socsoWages,
    taxable: normal + additional,
    epfEmployee: epfAll.employee,
    epfEmployer: epfAll.employer,
    socsoEmployee: s.employee,
    socsoEmployer: s.employer,
    eisEmployee: ei.employee,
    eisEmployer: ei.employer,
    skbbk: sk,
    pcb: tax,
    cp38: input.cp38,
    zakat: input.zakat,
    warnings,
    errors,
  };
}
