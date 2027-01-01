import { PCB_YEARS } from "./tables";

/** Year-to-date figures before this month, in sen. */
export type Ytd = { gross: number; epf: number; pcb: number; zakat: number };
export const NO_YTD: Ytd = { gross: 0, epf: 0, pcb: 0, zakat: 0 };

export type PcbInput = {
  year: number;
  month: number; // 1-12
  category: 1 | 2 | 3;
  children: number;
  ytd: Ytd;
  normal: number; // this month's normal remuneration
  normalEpf: number;
  additional: number; // bonus
  additionalEpf: number;
  zakat: number; // this month
};

/** LHDN computerised method for resident employees. Returns sen. */
export function pcb(i: PcbInput): number {
  const t = PCB_YEARS[i.year];
  if (!t) throw new Error(`No PCB table for ${i.year}`);
  const n = 12 - i.month;

  const k = Math.min(i.ytd.epf, t.epfCap);
  const k1 = Math.min(i.normalEpf, t.epfCap - k);
  const reliefs =
    t.individual + (i.category === 2 ? t.spouse : 0) + (i.category === 1 ? 0 : i.children * t.child);

  const chargeable = (kt: number, extra: number) => {
    const k2Total = Math.min(k1 * n, t.epfCap - k - k1 - kt); // K2 x n
    return i.ytd.gross - k + (i.normal - k1) + (i.normal * n - k2Total) + (extra - kt) - reliefs;
  };
  const annualTax = (p: number) => {
    const b = t.bands.findLast((x) => p > x.over);
    return b ? Math.max(0, ((p - b.over) * b.pct) / 100 + (i.category === 2 ? b.b2 : b.b)) : 0;
  };

  const normalPcb = Math.max(
    0,
    Math.floor((annualTax(chargeable(0, 0)) - i.ytd.zakat - i.ytd.pcb) / (n + 1)),
  );

  let additionalPcb = 0;
  if (i.additional > 0) {
    const kt = Math.min(i.additionalEpf, t.epfCap - k - k1);
    const yearPcb = i.ytd.pcb + normalPcb * (n + 1);
    additionalPcb = Math.max(0, Math.floor(annualTax(chargeable(kt, i.additional)) - yearPcb - i.ytd.zakat));
  }

  const total = normalPcb + additionalPcb;
  if (total < 1000) return 0; // below RM10 is not deducted
  return Math.ceil(Math.max(0, total - i.zakat) / 5) * 5;
}
