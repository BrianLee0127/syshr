import { rm } from "../format";
import { HOURS_PER_DAY, OT_DIVISOR_DAYS, OT_RATE, type Employee, type PayInput, type PayResult } from "./engine";
import type { PcbWork } from "./pcb";
import { epfBandTop, perkesoMid, skbbkPct } from "./tables";

/** One figure and, in words, how it was worked out. */
export type Work = { label: string; how: string; amount: number; total?: boolean };
export type Workings = { pay: Work[]; employee: Work[]; company: Work[] };

const R = (sen: number) => `RM${rm(sen)}`;

/** The working behind every figure on a payslip, for the boss to check. */
export function explain(a: {
  result: Omit<PayResult, "work">; basic: number; employed: number; days: number; employee: Employee; input: PayInput; month: string; tax: PcbWork | null;
}): Workings {
  const { result: r, basic, employee: e, input, tax } = a;
  const hourly = `${R(basic)} ÷ ${OT_DIVISOR_DAYS} days ÷ ${HOURS_PER_DAY} hours × ${OT_RATE}`;
  const hours = r.otDays * e.otHoursPerDay;
  const pay = r.earnings.map((l): Work => ({
    label: l.label, amount: l.amount,
    how: l.kind === "basic" ? (a.employed < a.days ? `${R(basic)} × ${a.employed} of ${a.days} days` : "Monthly basic salary")
      : l.kind === "usualOt" ? `${hourly} × ${+hours.toFixed(2)} hours (${r.otDays} days × ${e.otHoursPerDay} hours)`
      : l.kind === "extraOt" ? `${hourly} × ${input.otMinutes} minutes ÷ 60${hours ? ". All overtime is rounded together, so this can differ by 1 sen" : ""}`
      : "Paid back to the employee. No EPF, SOCSO, EIS or PCB",
  }));
  pay.push({ label: "Gross pay", how: r.earnings.map((l) => rm(l.amount)).join(" + "), amount: r.gross, total: true });

  const epf = (pct: number) => `${pct}% of ${R(epfBandTop(r.epfWages))}, KWSP's wage step for basic pay of ${R(r.epfWages)}. Overtime is not counted. Rounded up to a whole ringgit`;
  const mid = perkesoMid(r.socsoWages);
  const perkeso = (pct: number | null) => mid === null || pct === null ? `PERKESO's table for pay of ${R(r.socsoWages)}`
    : `${pct}% of ${R(mid)}, the middle of PERKESO's wage step for pay of ${R(r.socsoWages)}. To the nearest 5 sen`;
  const hasEpf = r.epfEmployee > 0;
  const employee: Work[] = [
    { label: "EPF (KWSP)", how: hasEpf ? epf(11) : "No EPF due", amount: r.epfEmployee },
    { label: "SOCSO (PERKESO)", how: e.socsoCategory === 1 ? perkeso(0.5) : "Category 2: the company pays all of it", amount: r.socsoEmployee },
    ...(e.skbbk ? [{ label: "SKBBK (LINDUNG 24 Jam)", how: perkeso(skbbkPct(a.month)), amount: r.skbbk }] : []),
    { label: "EIS (SIP)", how: perkeso(0.2), amount: r.eisEmployee },
    { label: "PCB", how: tax ? pcbText(tax) : "No tax table for this year", amount: r.pcb },
    ...(input.deduction ? [{ label: input.deductionLabel || "Other deduction", how: "Keyed in for this month", amount: input.deduction }] : []),
    { label: "Net pay", how: `Gross ${rm(r.gross)} − deductions ${rm(r.totalDeductions)}`, amount: r.net, total: true },
  ];
  const company: Work[] = [
    { label: "Gross pay", how: "From above", amount: r.gross },
    { label: "EPF (KWSP)", how: hasEpf ? epf(r.epfWages <= 500000 ? 13 : 12) : "No EPF due", amount: r.epfEmployer },
    { label: "SOCSO (PERKESO)", how: e.socsoCategory === 1 ? perkeso(1.75) : perkeso(null), amount: r.socsoEmployer },
    { label: "EIS (SIP)", how: perkeso(0.2), amount: r.eisEmployer },
    { label: "Total cost", how: [r.gross, r.epfEmployer, r.socsoEmployer, r.eisEmployer].map(rm).join(" + "), amount: r.employerCost, total: true },
  ];
  return { pay, employee, company };
}

function pcbText(t: PcbWork) {
  const taxed = Math.max(0, t.chargeable);
  const year = `Expected pay for the year ${R(t.income)} − EPF relief ${R(t.epf)} − personal relief ${R(t.reliefs)} = ${R(taxed)} to be taxed`;
  if (t.tax <= 0) return `${year}. No tax for the year`;
  const monthly = `${year}. Tax for the year after rebate ${R(t.tax)}${t.paid ? ` − PCB already paid ${R(t.paid)}` : ""}, ÷ ${t.months} month${t.months > 1 ? "s" : ""} left`;
  return monthly + (t.amount ? ". Rounded up to 5 sen" : ". Below RM10 a month, so nothing is deducted");
}
