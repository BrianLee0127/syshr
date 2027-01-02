import { cash, dayName } from "../format";
import { explain, type Steps } from "./explain";
import { NO_YTD, pcbWork, type PcbWork, type Ytd } from "./pcb";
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
  otHoursPerDay: number;
};

/** What the boss keys in for one employee for one month. Money in sen. */
export type PayInput = {
  /** null: same days as everyone else this month */
  otDays: number | null;
  /** Days worked in the month an employee resigns, for both basic and overtime. null: not keyed in yet */
  basicDays: number | null;
  /** The working days of that month to divide by. null: the days keyed in when the month was started */
  basicOutOf: number | null;
  /** overtime beyond the usual daily hours, in minutes for the whole month */
  otMinutes: number;
  reimbursement: number;
  deductionLabel: string;
  deduction: number;
  /** Pay already given to the employee, taken off this month's net pay. */
  advance: number;
  advanceDate: string; // YYYY-MM-DD, empty when there is no advance
  /** PCB keyed in by hand for this month. null: worked out here */
  pcb: number | null;
};
export const EMPTY_INPUT: PayInput = {
  otDays: null, basicDays: null, basicOutOf: null, otMinutes: 0, reimbursement: 0, deductionLabel: "", deduction: 0, advance: 0, advanceDate: "", pcb: null,
};

// How each kind of pay is treated.
const KINDS = {
  basic: { epf: true, socso: true, pcb: true },
  usualOt: { epf: false, socso: true, pcb: true },
  extraOt: { epf: false, socso: true, pcb: true },
  reimbursement: { epf: false, socso: false, pcb: false },
} as const;

export type Line = { label: string; note?: string; amount: number; kind?: "basic" | "usualOt" | "extraOt" | "reimbursement" | "advance" };
export type PayResult = {
  earnings: Line[];
  deductions: Line[];
  employer: Line[];
  gross: number;
  totalDeductions: number;
  net: number;
  employerCost: number;
  otDays: number;
  /** Set only in the month an employee resigns, when basic is paid by days worked out of the month's working days. */
  resigned?: { date: string; basicDays: number; outOf: number };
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
  warnings: string[];
  /** Problems that stop the payroll from being finalised. */
  errors: string[];
  /** Missing on months finalised before this was added. */
  steps?: Steps;
};

// Overtime: basic / 26 days / 7.5 hours x 1.5. The 26 is fixed, whatever the month.
export const OT_DIVISOR_DAYS = 26;
export const HOURS_PER_DAY = 7.5;
export const OT_RATE = 1.5;
export const USUAL_OT_HOURS_PER_DAY = 1.5;
const WORK_ENDS = 17 * 60; // 5.00pm, in minutes
const clock = (min: number) => `${Math.floor(min / 60) % 12 || 12}.${String(Math.round(min % 60)).padStart(2, "0")}pm`;
const MAX_OT_HOURS = 104; // legal monthly limit

export const overtimePay = (basic: number, hours: number) =>
  Math.round((basic * hours * OT_RATE) / (OT_DIVISOR_DAYS * HOURS_PER_DAY));

/** Overtime pay for one hour, in sen, not rounded. */
const overtimeRate = (basic: number) => (basic * OT_RATE) / (OT_DIVISOR_DAYS * HOURS_PER_DAY);
/** A rate in RM for showing only. Pay is worked out from the rate before rounding. */
const rate = (sen: number) => (sen / 100).toFixed(2);

/** Mondays to Saturdays in the month, or from one date in it to another. */
export function workingDays(monthStart: string, from = monthStart, to = monthEnd(monthStart)) {
  const [y, m] = monthStart.split("-").map(Number);
  let n = 0;
  for (let d = Number(from.slice(8)); d <= Number(to.slice(8)); d++) if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 0) n++;
  return n;
}

export const daysInMonth = (monthStart: string) => {
  const [y, m] = monthStart.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const monthEnd = (monthStart: string) => monthStart.slice(0, 8) + daysInMonth(monthStart);

/** A monthly benefit in kind, in sen, from a date. */
export type Bik = { from: string; amount: number };
/** The benefit in kind for a month. LHDN does not carry it over, so only lines dated in the same year count. */
export function bikOn(bik: Bik[], month: string) {
  const line = bik.filter((b) => b.from <= monthEnd(month)).sort((a, b) => a.from.localeCompare(b.from)).at(-1);
  const current = line?.from.slice(0, 4) === month.slice(0, 4);
  return { amount: current ? line!.amount : 0, expired: !current && !!line?.amount };
}

/** Pay for one month of the year that was not run here, in sen. */
export type EarlierMonth = { month: number; gross: number; bik: number; epf: number; pcb: number; /** employee's SOCSO, SKBBK and EIS, for Form E only. Missing or null: not keyed in */ socso?: number | null };
/** Year-to-date from those months, for a payroll month. Months already run here (numbers in `ran`) are not counted twice. */
export function earlierPay(months: EarlierMonth[], month: string, ran: number[]): Ytd {
  const ytd = { gross: 0, epf: 0, pcb: 0 };
  for (const m of months) {
    if (m.month >= Number(month.slice(5, 7)) || ran.includes(m.month)) continue;
    ytd.gross += m.gross + m.bik; ytd.epf += m.epf; ytd.pcb += m.pcb;
  }
  return ytd;
}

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
  otDays: number; // days worked with overtime this month, for everyone
  input: PayInput;
  ytd?: Ytd;
  /** Benefits in kind for the month: taxed, but not paid, so not part of gross pay. */
  benefitInKind?: number;
}): PayResult {
  const { month, employee: e, input } = args;
  const ytd = args.ytd ?? NO_YTD;
  const year = Number(month.slice(0, 4));
  const warnings: string[] = [];
  const errors: string[] = [];
  const basic = args.basic ?? 0;
  if (args.basic === null) errors.push("No basic salary is set for this month.");

  const total = daysInMonth(month);
  const employed = daysEmployed(month, e.joinDate, e.resignDate);
  const pay: { kind: keyof typeof KINDS; line: Line }[] = [];
  const add = (kind: keyof typeof KINDS, label: string, amount: number, note?: string) =>
    amount !== 0 && pay.push({ kind, line: { kind, label, amount, note } });

  const last = monthEnd(month);
  const leaves = e.resignDate && e.resignDate >= month && e.resignDate < last ? e.resignDate : null;
  const possible = employed ? workingDays(month, e.joinDate > month ? e.joinDate : month, leaves ?? last) : 0;
  let resigned: PayResult["resigned"];
  if (leaves && employed) {
    // The month of resigning is paid by days worked out of the month's working days. Someone joining part way is paid by calendar days.
    const outOf = input.basicOutOf || args.otDays || workingDays(month);
    const count = Math.min(possible, outOf);
    const basicDays = input.basicDays ?? count;
    resigned = { date: leaves, basicDays, outOf };
    add("basic", "Basic salary", Math.round((basic * basicDays) / outOf), `${basicDays} / ${outOf} days`);
    if (input.basicDays === null) warnings.push(`Resigns on ${dayName(leaves)}: pay is for ${count} days, Monday to Saturday up to that date. Check the days and save.`);
    else if (basicDays !== count) warnings.push(`Resigns on ${dayName(leaves)}: pay is for ${basicDays} days, but there are ${count} days from Monday to Saturday up to that date.`);
  } else add("basic", "Basic salary", Math.round((basic * employed) / total), employed < total ? `${employed} of ${total} days` : undefined);

  // In a part month everyone else's days would be too many, so they must be keyed in.
  const fullMonth = employed === total;
  const otDays = resigned ? resigned.basicDays : input.otDays ?? (fullMonth ? args.otDays : 0);
  const usualHours = otDays * e.otHoursPerDay;
  const otHours = usualHours + input.otMinutes / 60;
  const usualPay = overtimePay(basic, usualHours);
  const end = clock(WORK_ENDS + e.otHoursPerDay * 60);
  add("usualOt", `Being Overtime: (${clock(WORK_ENDS)}-${end})`, usualPay, `${otDays} days x RM${rate(overtimeRate(basic) * e.otHoursPerDay)} per ${e.otHoursPerDay} hours`);
  // The month's overtime is rounded once, so the extra line is the total less the usual line.
  const extraPay = overtimePay(basic, otHours) - usualPay;
  add("extraOt", `Overtime: after ${end}`, extraPay, `${input.otMinutes} min x RM${rate(overtimeRate(basic) / 60)} per min`);
  if (e.otHoursPerDay > 0 && !resigned) {
    if (!fullMonth && input.otDays === null) warnings.push("Part month: key in the overtime days. None are included yet.");
    if (otDays > possible) warnings.push(`Overtime is for ${otDays} days, but ${fullMonth ? "this month has" : "the employee has"} only ${possible} days from Monday to Saturday.`);
  }
  if (otHours > MAX_OT_HOURS) warnings.push(`Overtime is above the legal limit of ${MAX_OT_HOURS} hours a month.`);
  add("reimbursement", "Reimbursement", input.reimbursement);

  const sum = (f: (k: (typeof KINDS)[keyof typeof KINDS]) => boolean) =>
    pay.filter((p) => f(KINDS[p.kind])).reduce((s, p) => s + p.line.amount, 0);

  const gross = sum(() => true);
  const epfWages = sum((k) => k.epf);
  const socsoWages = sum((k) => k.socso);
  const bik = args.benefitInKind ?? 0;
  const taxable = sum((k) => k.pcb) + bik;

  if (ageOn(monthEnd(month), e.dateOfBirth) >= 60)
    errors.push("Employee is 60 or above. Different EPF, SOCSO and EIS rules apply, which this system does not calculate.");
  else if (ageOn(`${year + 1}${monthEnd(month).slice(4)}`, e.dateOfBirth) >= 60)
    warnings.push("Employee turns 60 within a year. Statutory rules change at 60.");
  if (basic > 0 && basic < minimumWage(month)) warnings.push("Basic salary is below the minimum wage.");

  const epfAll = epf(epfWages);
  const s = socso(socsoWages, e.socsoCategory);
  const ei = eis(socsoWages);
  const sk = e.skbbk ? skbbk(socsoWages, month) : 0;

  let tax: PcbWork | null = null;
  if (!PCB_YEARS[year]) {
    if (input.pcb === null) errors.push("Key in the PCB amount, or 0 if there is no tax.");
  }
  else
    tax = pcbWork({
      year,
      month: Number(month.slice(5, 7)),
      category: e.maritalStatus === "single" ? 1 : e.maritalStatus === "married" && !e.spouseWorking ? 2 : 3,
      children: e.children,
      ytd,
      normal: taxable,
      normalEpf: epfAll.employee,
    });

  const pcb = input.pcb ?? tax?.amount ?? 0;
  if (input.pcb !== null) {
    if (tax && tax.amount !== pcb) warnings.push(`You keyed in PCB ${cash(pcb)}, but the system works out ${cash(tax.amount)}. Please check.`);
  } else if (pcb > 0) warnings.push("PCB is due. Confirm the amount with LHDN's PCB calculator before paying.");

  const deductions: Line[] = [
    { label: "EPF (KWSP)", amount: epfAll.employee },
    { label: "SOCSO (PERKESO)", amount: s.employee },
    ...(e.skbbk ? [{ label: "SKBBK (LINDUNG 24 Jam)", amount: sk }] : []),
    { label: "EIS (SIP)", amount: ei.employee },
    { label: "PCB", amount: pcb },
    { label: input.deductionLabel || "Other deduction", amount: input.deduction },
    { kind: "advance" as const, label: "Advance", amount: input.advance, note: input.advanceDate && `Paid on ${dayName(input.advanceDate)}` },
  ].filter((l, i) => i < (e.skbbk ? 5 : 4) || l.amount !== 0);
  const employer: Line[] = [
    { label: "EPF (KWSP)", amount: epfAll.employer },
    { label: "SOCSO (PERKESO)", amount: s.employer },
    { label: "EIS (SIP)", amount: ei.employer },
  ];

  if (input.advance && input.advanceDate.slice(0, 7) !== month.slice(0, 7)) warnings.push(`The advance date, ${dayName(input.advanceDate)}, is not in this month.`);

  const totalDeductions = deductions.reduce((t, l) => t + l.amount, 0);
  const net = gross - totalDeductions;
  if (net < 0) errors.push("Net pay is negative.");

  const result = {
    earnings: pay.map((p) => p.line),
    deductions,
    employer,
    gross,
    totalDeductions,
    net,
    employerCost: gross + employer.reduce((t, l) => t + l.amount, 0),
    otDays,
    ...(resigned && { resigned }),
    epfWages,
    socsoWages,
    taxable,
    epfEmployee: epfAll.employee,
    epfEmployer: epfAll.employer,
    socsoEmployee: s.employee,
    socsoEmployer: s.employer,
    eisEmployee: ei.employee,
    eisEmployer: ei.employer,
    skbbk: sk,
    pcb,
    warnings,
    errors,
  };
  return { ...result, steps: explain({ result, employee: e, month, tax, bik, ownPcb: input.pcb !== null }) };
}
