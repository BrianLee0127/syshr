// Statutory rates. All money is integer sen.
//
// EPF, SOCSO, SKBBK, EIS and the PCB rates are checked against the official tables in tests/official.

const RM = 100;

/** Exact amount `sen * bp / 10000`, rounded up to the next whole ringgit. */
const ceilRinggit = (sen: number, pct: number) => Math.ceil((sen * pct) / (100 * RM)) * RM;

// ---------- EPF: Third Schedule, October 2025, citizens and PRs under 60 ----------

/** Top of the wage band. RM20 bands to RM5,000, then RM100 bands to RM20,000, then actual wages. */
export function epfBandTop(wages: number) {
  if (wages <= 5000 * RM) return Math.ceil(wages / (20 * RM)) * 20 * RM;
  if (wages <= 20000 * RM) return Math.ceil(wages / (100 * RM)) * 100 * RM;
  return wages;
}

export function epf(wages: number) {
  if (wages <= 10 * RM) return { employer: 0, employee: 0 };
  const top = epfBandTop(wages);
  return {
    employer: ceilRinggit(top, wages <= 5000 * RM ? 13 : 12),
    employee: ceilRinggit(top, 11),
  };
}

// ---------- PERKESO: SOCSO, SKBBK, EIS ----------

export const PERKESO_CEILING = 6000 * RM;

// Bands below RM200 are irregular: [band top, SOCSO employer, SOCSO employee, EIS, SKBBK at 0.75%]
const LOW_BANDS: [number, number, number, number, number][] = [
  [30 * RM, 40, 10, 5, 20],
  [50 * RM, 70, 20, 10, 30],
  [70 * RM, 110, 30, 15, 50],
  [100 * RM, 150, 40, 20, 65],
  [140 * RM, 210, 60, 25, 90],
  [200 * RM, 295, 85, 35, 125],
];

/** Middle of the wage band times the rate, to the nearest 5 sen; exact ties go to the amount ending in 5. */
function bandAmount(mid: number, bp: number) {
  const v = mid * bp;
  const unit = 5 * 10000;
  const q = Math.floor(v / unit);
  const twice = (v - q * unit) * 2;
  const up = twice > unit || (twice === unit && q % 2 === 0);
  return (up ? q + 1 : q) * 5;
}

function bandMid(wages: number) {
  const w = Math.min(wages, PERKESO_CEILING);
  const i = LOW_BANDS.findIndex(([top]) => w <= top);
  if (i >= 0) return ((i ? LOW_BANDS[i - 1][0] : 0) + LOW_BANDS[i][0]) / 2;
  return Math.ceil(w / (100 * RM)) * 100 * RM - 50 * RM;
}

/** Middle of the wage band the rates apply to, or null where PERKESO's table follows no rate. */
export const perkesoMid = (wages: number) => (wages <= 200 * RM ? null : bandMid(wages));

export function socso(wages: number, category: 1 | 2) {
  if (wages <= 0) return { employer: 0, employee: 0 };
  const low = LOW_BANDS.find(([top]) => wages <= top);
  const employer = low ? low[1] : bandAmount(bandMid(wages), 175);
  const employee = low ? low[2] : bandAmount(bandMid(wages), 50);
  // Category 2 is the employment injury part only: the category 1 employer amount less the invalidity share.
  return category === 1 ? { employer, employee } : { employer: employer - employee, employee: 0 };
}

export function eis(wages: number) {
  if (wages <= 0) return { employer: 0, employee: 0 };
  const low = LOW_BANDS.find(([top]) => wages <= top);
  const each = low ? low[3] : bandAmount(bandMid(wages), 20);
  return { employer: each, employee: each };
}

const SKBBK_PHASES = [
  { from: "2026-06-01", bp: 75 },
  { from: "2028-06-01", bp: 100 },
  { from: "2031-06-01", bp: 125 },
];

export const skbbkPct = (monthStart: string) => (SKBBK_PHASES.findLast((p) => p.from <= monthStart)?.bp ?? 0) / 100;

export function skbbk(wages: number, monthStart: string) {
  const phase = SKBBK_PHASES.findLast((p) => p.from <= monthStart);
  if (!phase || wages <= 0) return 0;
  const low = LOW_BANDS.find(([top]) => wages <= top);
  if (low && phase.bp === 75) return low[4]; // later phases need their own official table
  return bandAmount(bandMid(wages), phase.bp);
}

// ---------- Minimum wage ----------

const MINIMUM_WAGE = [
  { from: "2025-02-01", sen: 1700 * RM },
  { from: "2027-06-01", sen: 2000 * RM }, // announced in Budget 2027; gazetted order not yet seen
];
export const minimumWage = (monthStart: string) =>
  MINIMUM_WAGE.findLast((m) => m.from <= monthStart)?.sen ?? 0;

// ---------- PCB ----------

export type PcbYear = {
  individual: number;
  spouse: number;
  child: number;
  epfCap: number;
  /** over: lower limit (M); pct: R; b: tax on M less rebate, categories 1 and 3; b2: category 2 */
  bands: { over: number; pct: number; b: number; b2: number }[];
};

const band = (over: number, pct: number, b: number, b2 = b) => ({ over: over * RM, pct, b: b * RM, b2: b2 * RM });

export const PCB_YEARS: Record<number, PcbYear> = {
  2026: {
    individual: 9000 * RM,
    spouse: 4000 * RM,
    child: 2000 * RM,
    epfCap: 4000 * RM,
    bands: [
      band(5000, 1, -400, -800),
      band(20000, 3, -250, -650),
      band(35000, 6, 600),
      band(50000, 11, 1500),
      band(70000, 19, 3700),
      band(100000, 25, 9400),
      band(400000, 26, 84400),
      band(600000, 28, 136400),
      band(2000000, 30, 528400),
    ],
  },
  2027: {
    individual: 12000 * RM,
    spouse: 4000 * RM,
    child: 2000 * RM,
    epfCap: 4000 * RM,
    bands: [
      band(5000, 1, -400, -800),
      band(20000, 3, -250, -650),
      band(35000, 6, 600),
      band(50000, 11, 1500),
      band(70000, 18, 3700),
      band(100000, 24, 9100),
      band(150000, 25, 21100),
      band(400000, 26, 83600),
      band(600000, 28, 135600),
      band(1000000, 30, 247600),
    ],
  },
};
