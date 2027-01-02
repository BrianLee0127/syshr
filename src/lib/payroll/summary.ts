import type { Line, PayResult } from "./engine";

export type Column = { label: string; of: (r: PayResult) => number; total?: boolean; optional?: boolean };
export type Group = { title: string; columns: Column[] };

const kind = (lines: Line[], k: Line["kind"]) => lines.reduce((t, l) => t + (l.kind === k ? l.amount : 0), 0);
const advance = (r: PayResult) => kind(r.deductions, "advance");

/** Columns of the printed summary. Optional ones are left out when nobody has an amount. */
const GROUPS: Group[] = [
  { title: "Employee pay", columns: [
    { label: "Basic salary", of: (r) => kind(r.earnings, "basic") },
    { label: "Overtime", of: (r) => kind(r.earnings, "usualOt") + kind(r.earnings, "extraOt") },
    { label: "Claims", of: (r) => kind(r.earnings, "reimbursement"), optional: true },
    { label: "Gross pay", of: (r) => r.gross, total: true },
  ] },
  { title: "Employee deduction", columns: [
    { label: "EPF", of: (r) => r.epfEmployee },
    { label: "SOCSO", of: (r) => r.socsoEmployee },
    { label: "SKBBK (LINDUNG 24 Jam)", of: (r) => r.skbbk },
    { label: "EIS", of: (r) => r.eisEmployee },
    { label: "PCB", of: (r) => r.pcb },
    { label: "Advance", of: advance, optional: true },
    { label: "Other", of: (r) => r.totalDeductions - r.epfEmployee - r.socsoEmployee - r.skbbk - r.eisEmployee - r.pcb - advance(r), optional: true },
    { label: "Total", of: (r) => r.totalDeductions, total: true },
  ] },
  { title: "", columns: [{ label: "Net pay", of: (r) => r.net, total: true }] },
  { title: "Employer contribution", columns: [
    { label: "EPF", of: (r) => r.epfEmployer },
    { label: "SOCSO", of: (r) => r.socsoEmployer },
    { label: "EIS", of: (r) => r.eisEmployer },
    { label: "Total", of: (r) => r.employerCost - r.gross, total: true },
  ] },
  { title: "", columns: [{ label: "Total company cost", of: (r) => r.employerCost, total: true }] },
];

export const summaryGroups = (results: PayResult[]): Group[] =>
  GROUPS.map((g) => ({ ...g, columns: g.columns.filter((c) => !c.optional || results.some((r) => c.of(r) !== 0)) }));

/** What goes to each body: item, from employees, from the company. */
export function statutory(results: PayResult[]): [string, number, number][] {
  const sum = (f: (r: PayResult) => number) => results.reduce((t, r) => t + f(r), 0);
  return [
    ["EPF", sum((r) => r.epfEmployee), sum((r) => r.epfEmployer)],
    ["SOCSO", sum((r) => r.socsoEmployee), sum((r) => r.socsoEmployer)],
    ["SKBBK (LINDUNG 24 Jam)", sum((r) => r.skbbk), 0],
    ["EIS", sum((r) => r.eisEmployee), sum((r) => r.eisEmployer)],
    ["PCB", sum((r) => r.pcb), 0],
  ];
}
