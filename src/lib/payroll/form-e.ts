import type { EmployeeRow } from "../data";
import { MONTHS } from "../format";
import { daysEmployed, type PayResult } from "./engine";
import { PCB_YEARS } from "./tables";

/** The C.P.8D layout this follows. LHDN issues one each year. */
export const LAYOUT_YEAR = 2026;
/** What the SOCSO column adds up. */
export const SOCSO_NOTE = "SOCSO + EIS + LINDUNG";
export const JOB_STATUS = ["Management", "Permanent", "Contract", "Part time", "Intern", "Other"];

export type YearRun = { month: string; status: "draft" | "finalised"; payslips: { employee_id: string; result: PayResult | null }[] };
export type FormERow = {
  id: string; name: string; tin: string; ic: string;
  category: 1 | 2 | 3; status: number; end: string; left: boolean;
  children: number; relief: number;
  /** Sen for the year. Gross includes benefits in kind, as LHDN asks. */
  gross: number; bik: number; epf: number; pcb: number; socso: number;
  /** Must be fixed before filing. */
  problems: string[];
  /** Worth checking, but does not stop the file. */
  notes: string[];
};
export type FormE = {
  rows: FormERow[];
  atYearEnd: number; withPcb: number; joined: number; ceased: number;
  drafts: string[];
};

/** "January to March, May" */
export function monthList(months: number[]) {
  const spans: [number, number][] = [];
  for (const m of months) {
    const last = spans.at(-1);
    if (last && last[1] === m - 1) last[1] = m;
    else spans.push([m, m]);
  }
  return spans.map(([a, b]) => (a === b ? MONTHS[a - 1] : `${MONTHS[a - 1]} to ${MONTHS[b - 1]}`)).join(", ");
}

/** The day an employee turns 60, the minimum retirement age. */
export const sixtieth = (dob: string) => {
  const year = Number(dob.slice(0, 4)) + 60;
  const day = `${year}${dob.slice(4)}`;
  return day.endsWith("-02-29") && new Date(Date.UTC(year, 2, 0)).getUTCDate() < 29 ? `${year}-02-28` : day;
};

export function formE(year: number, employees: EmployeeRow[], runs: YearRun[]): FormE {
  const first = `${year}-01-01`, last = `${year}-12-31`;
  const during = (d: string | null) => !!d && d >= first && d <= last;
  const rows = employees.filter((e) => e.join_date <= last && (!e.resign_date || e.resign_date >= first)).map((e): FormERow => {
    const problems: string[] = [], notes: string[] = [];
    const sum = { gross: 0, bik: 0, epf: 0, pcb: 0, socso: 0 };
    const missing: number[] = [], noSocso: number[] = [];
    const open = e.opening_year === year;
    const totalsOnly = open && !e.opening_months.length;

    for (let m = 1; m <= 12; m++) {
      const month = `${year}-${String(m).padStart(2, "0")}-01`;
      if (!daysEmployed(month, e.join_date, e.resign_date)) continue; // months with an earlier employer are theirs to report
      const run = runs.find((r) => r.month === month);
      const slip = run?.payslips.find((p) => p.employee_id === e.id);
      if (slip) {
        const r = run!.status === "finalised" ? slip.result : null;
        if (!r) continue; // a draft month is reported once, for everyone
        const claims = r.earnings.reduce((t, l) => t + (l.kind === "reimbursement" ? l.amount : 0), 0);
        sum.gross += r.taxable; sum.bik += r.taxable - (r.gross - claims);
        sum.epf += r.epfEmployee; sum.pcb += r.pcb;
        sum.socso += r.socsoEmployee + r.skbbk + r.eisEmployee;
        continue;
      }
      const before = open ? e.opening_months.find((x) => x.month === m) : undefined;
      if (!before) { missing.push(m); continue; }
      sum.gross += before.gross + before.bik; sum.bik += before.bik;
      sum.epf += before.epf; sum.pcb += before.pcb;
      if (before.socso == null) noSocso.push(m);
      else sum.socso += before.socso;
    }
    if (totalsOnly && missing.length) problems.push("The earlier pay is saved as totals only. Replace it with month by month.");
    else if (missing.length) problems.push(`No pay keyed in for ${monthList(missing)}.`);
    if (noSocso.length) problems.push(`No SOCSO keyed in for ${monthList(noSocso)}. Enter 0 if there was none.`);

    const tin = e.tax_no.replace(/\D/g, "");
    if (!tin) notes.push("No income tax number.");
    else if (tin.length !== 11) notes.push(`The income tax number has ${tin.length} digits. LHDN's numbers have 11.`);
    const category = e.marital_status === "single" ? 1 : e.marital_status === "married" && !e.spouse_working ? 2 : 3;
    const units = category === 1 ? 0 : e.children; // same as PCB
    if (units && !PCB_YEARS[year]) problems.push(`The child relief for ${year} is not in the system yet.`);
    const left = during(e.resign_date);
    return {
      id: e.id, name: e.full_name, tin, ic: e.ic_no, category, status: e.job_status,
      end: left ? e.resign_date! : e.contract_end ?? sixtieth(e.date_of_birth), left,
      children: units ? e.children_count ?? units : 0, relief: units * (PCB_YEARS[year]?.child ?? 0),
      ...sum, problems, notes,
    };
  }).sort((a, b) => a.name.localeCompare(b.name, "en"));

  const people = employees.filter((e) => rows.some((r) => r.id === e.id));
  return {
    rows,
    atYearEnd: people.filter((e) => !e.resign_date || e.resign_date >= last).length,
    withPcb: rows.filter((r) => r.pcb > 0).length,
    joined: people.filter((e) => during(e.join_date)).length,
    ceased: people.filter((e) => during(e.resign_date)).length,
    drafts: runs.filter((r) => r.status === "draft").map((r) => r.month),
  };
}

export const ready = (f: FormE, employerTin: string) => !!employerTin && f.rows.length > 0 && !f.drafts.length && f.rows.every((r) => !r.problems.length);

/** When LHDN takes each part, from its filing programme for 2027 (published 30 December 2026). Later years are assumed to be the same. */
export const filingDates = (year: number) => [
  { what: "CP8D file", opens: `${year + 1}-01-01`, closes: `${year + 1}-02-25` },
  { what: "Borang E (e-E)", opens: `${year + 1}-03-01`, closes: `${year + 1}-03-31` },
];
export const filingState = (d: { opens: string; closes: string }, today: string) => (today < d.opens ? "Not open yet" : today > d.closes ? "Last day passed" : "Open now");

/** LHDN leaves the sen out of these columns, without rounding. */
export const ringgit = (sen: number) => Math.floor(sen / 100);

/** One line of the C.P.8D text file: 22 columns, with a blank for a benefit or deduction that was not given. */
export const cp8dLine = (r: FormERow) => [
  r.name.replace(/[|\s]+/g, " ").trim().slice(0, 60), r.tin, r.ic, r.category, r.status, r.end.split("-").reverse().join("-"),
  2, // tax borne by employer: no
  r.children, ringgit(r.relief), ringgit(r.gross), r.bik ? ringgit(r.bik) : "",
  "", "", "", "", "", // living accommodation, ESOS, tax exempt allowances, TP1 relief, TP1 zakat
  ringgit(r.epf), "", (r.pcb / 100).toFixed(2), "", "", // zakat, PCB, CP38, medical insurance
  ringgit(r.socso),
].join("|");
