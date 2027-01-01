import { rm } from "../format";
import { HOURS_PER_DAY, OT_DIVISOR_DAYS, OT_RATE, type Employee, type PayInput, type PayResult } from "./engine";
import type { PcbWork } from "./pcb";
import { perkesoMid, skbbkPct } from "./tables";

/** Short notes on how the figures were worked out, kept with the payslip. */
export type Steps = {
  /** One for each earnings line. */
  pay: string[];
  epf: [employee: string, company: string];
  socso: [employee: string, company: string];
  eis: string;
  skbbk: string;
  pcb: string;
};

export function explain(a: {
  result: Omit<PayResult, "steps">; basic: number; employed: number; days: number; employee: Employee; input: PayInput; month: string; tax: PcbWork | null;
}): Steps {
  const { result: r, basic, employee: e, input, tax } = a;
  const hour = `RM${rm(Math.round((basic * OT_RATE) / (OT_DIVISOR_DAYS * HOURS_PER_DAY)))} an hour`;
  const pct = (n: number) => (perkesoMid(r.socsoWages) === null ? "" : `${n}%`); // the lowest wages follow no fixed rate
  return {
    pay: r.earnings.map((l) =>
      l.kind === "basic" ? (a.employed < a.days ? `${a.employed} of ${a.days} days` : "")
        : l.kind === "usualOt" ? `${r.otDays} days × ${e.otHoursPerDay} hours, at ${hour}`
        : l.kind === "extraOt" ? `${input.otMinutes} minutes, at ${hour}` : ""),
    epf: r.epfEmployee ? ["11%", r.epfWages <= 500000 ? "13%" : "12%"] : ["", ""],
    socso: e.socsoCategory === 1 ? [pct(0.5), pct(1.75)] : ["", ""],
    eis: pct(0.2),
    skbbk: pct(skbbkPct(a.month)),
    pcb: !tax ? "" : tax.amount ? "Income tax" : "No tax at this pay",
  };
}
