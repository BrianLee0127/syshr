import { cash } from "../format";
import type { Employee, PayResult } from "./engine";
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
  result: Omit<PayResult, "steps">; employee: Employee; month: string; tax: PcbWork | null; bik: number; ownPcb: boolean;
}): Steps {
  const { result: r, employee: e, tax } = a;
  const pct = (n: number) => (perkesoMid(r.socsoWages) === null ? "" : `${n}%`); // the lowest wages follow no fixed rate
  return {
    pay: r.earnings.map((l) => l.note ?? ""),
    epf: r.epfEmployee ? ["11%", r.epfWages <= 500000 ? "13%" : "12%"] : ["", ""],
    socso: e.socsoCategory === 1 ? [pct(0.5), pct(1.75)] : ["", ""],
    eis: pct(0.2),
    skbbk: pct(skbbkPct(a.month)),
    pcb: a.ownPcb ? "Keyed in by you" : !tax ? "" : (tax.amount ? "Income tax" : "No tax at this pay") + (a.bik ? `, with ${cash(a.bik)} benefit in kind` : ""),
  };
}
