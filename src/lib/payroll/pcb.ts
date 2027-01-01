import { PCB_YEARS } from "./tables";

/** Year-to-date figures before this month, in sen. */
export type Ytd = { gross: number; epf: number; pcb: number };
export const NO_YTD: Ytd = { gross: 0, epf: 0, pcb: 0 };

export type PcbInput = {
  year: number;
  month: number; // 1-12
  category: 1 | 2 | 3;
  children: number;
  ytd: Ytd;
  normal: number; // this month's normal remuneration
  normalEpf: number;
};

/** LHDN computerised method for resident employees. Returns sen.
 *  Covers regular monthly pay only; a bonus would need the additional remuneration formula. */
export function pcb(i: PcbInput): number {
  const t = PCB_YEARS[i.year];
  if (!t) throw new Error(`No PCB table for ${i.year}`);
  const n = 12 - i.month;

  const k = Math.min(i.ytd.epf, t.epfCap);
  const k1 = Math.min(i.normalEpf, t.epfCap - k);
  const reliefs =
    t.individual + (i.category === 2 ? t.spouse : 0) + (i.category === 1 ? 0 : i.children * t.child);

  const k2Total = Math.min(k1 * n, t.epfCap - k - k1); // K2 x n
  const chargeable = i.ytd.gross - k + (i.normal - k1) + (i.normal * n - k2Total) - reliefs;
  const annualTax = (p: number) => {
    const b = t.bands.findLast((x) => p > x.over);
    return b ? Math.max(0, ((p - b.over) * b.pct) / 100 + (i.category === 2 ? b.b2 : b.b)) : 0;
  };

  const monthly = Math.floor((annualTax(chargeable) - i.ytd.pcb) / (n + 1));
  if (monthly < 1000) return 0; // below RM10 is not deducted
  return Math.ceil(monthly / 5) * 5;
}
