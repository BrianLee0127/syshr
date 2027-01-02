import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { EMPTY_INPUT, bikOn, calculate, daysEmployed, earlierPay, overtimePay, workingDays, type Employee } from "@/lib/payroll/engine";
import { NO_YTD, pcb, pcbWork } from "@/lib/payroll/pcb";
import { summaryGroups } from "@/lib/payroll/summary";
import { PCB_YEARS, eis, epf, skbbk, socso } from "@/lib/payroll/tables";

const emp: Employee = {
  dateOfBirth: "1996-05-10", joinDate: "2024-01-01", resignDate: null, socsoCategory: 1,
  skbbk: true, maritalStatus: "single", spouseWorking: false, children: 0, otHoursPerDay: 0,
};
const run = (o: Partial<Parameters<typeof calculate>[0]> = {}) =>
  calculate({ month: "2027-01-01", employee: emp, basic: 200000, otDays: 26, input: EMPTY_INPUT, ...o });

describe("contribution tables match published amounts", () => {
  test.each([
    // wages, SOCSO employer, SOCSO employee, category 2, SKBBK, EIS
    [205000, 3585, 1025, 2560, 1535, 410],
    [255000, 4465, 1275, 3190, 1915, 510],
    [600000, 10415, 2975, 7440, 4465, 1190],
    [900000, 10415, 2975, 7440, 4465, 1190], // above the ceiling
  ])("PERKESO on %i sen", (w, er, ee, cat2, sk, e) => {
    expect(socso(w, 1)).toEqual({ employer: er, employee: ee });
    expect(socso(w, 2)).toEqual({ employer: cat2, employee: 0 });
    expect(skbbk(w, "2027-01-01")).toBe(sk);
    expect(eis(w)).toEqual({ employer: e, employee: e });
  });
  test("PERKESO band edges", () => {
    expect(socso(200000, 1).employee).toBe(975);
    expect(socso(200001, 1).employee).toBe(1025);
  });
  test("EPF bands", () => {
    expect(epf(198001)).toEqual({ employer: 26000, employee: 22000 });
    expect(epf(200000)).toEqual({ employer: 26000, employee: 22000 });
    expect(epf(200001)).toEqual({ employer: 26300, employee: 22300 }); // RM2,020 band, rounded up
    expect(epf(500000).employer).toBe(65000);
    expect(epf(500001)).toEqual({ employer: 61200, employee: 56100 });
  });
});

describe("official tables, every band", () => {
  const rows = (f: string) =>
    readFileSync(new URL(`./official/${f}`, import.meta.url), "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  const sen = (v: string) => Math.round(Number(v) * 100);
  test("EPF Third Schedule Part A, October 2025", () => {
    const all = rows("epf-part-a-2025-10.csv");
    expect(all).toHaveLength(401);
    for (const [from, to, employer, employee] of all)
      for (const w of [from, to]) expect([w, epf(sen(w))]).toEqual([w, { employer: sen(employer), employee: sen(employee) }]);
  });
  test("PERKESO Act 4 with SKBBK, 2026", () => {
    const all = rows("perkeso-act4-2026.csv");
    expect(all).toHaveLength(65);
    let from = 1;
    for (const [top, er, ee, sk, er2] of all) {
      const to = top === "above" ? 2000000 : sen(top);
      for (const w of [from, to])
        expect([w, socso(w, 1), skbbk(w, "2027-01-01"), socso(w, 2).employer]).toEqual([
          w, { employer: sen(er), employee: sen(ee) }, sen(sk), sen(er2)]);
      from = to + 1;
    }
  });
});

test("official EIS table (Act 800), every band", () => {
  const all = readFileSync(new URL("./official/eis-act800.csv", import.meta.url), "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  expect(all).toHaveLength(65);
  let from = 1;
  for (const [top, each] of all) {
    const to = top === "above" ? 2000000 : Number(top) * 100;
    const sen = Math.round(Number(each) * 100);
    for (const w of [from, to]) expect([w, eis(w)]).toEqual([w, { employer: sen, employee: sen }]);
    from = to + 1;
  }
});

describe("PCB", () => {
  const base = { year: 2027, month: 1, category: 1 as const, children: 0, ytd: NO_YTD };
  test.each([2026, 2027])("LHDN %i Table 1", (year) => {
    const rows = readFileSync(new URL(`./official/pcb-table1-${year}.csv`, import.meta.url), "utf8").trim().split("\n").slice(1);
    expect(PCB_YEARS[year].bands.map((b) => [b.over / 100, b.pct, b.b / 100, b.b2 / 100].join())).toEqual(rows);
  });
  test("LHDN 2027 worked example, January and February: RM95.00 each", () => {
    // married, wife working, 3 children, RM5,500, EPF RM605
    const lhdn = { ...base, category: 3 as const, children: 3, normal: 550000, normalEpf: 60500 };
    expect(pcb(lhdn)).toBe(9500);
    expect(pcb({ ...lhdn, month: 2, ytd: { gross: 550000, epf: 60500, pcb: 9500 } })).toBe(9500);
  });
  test("LHDN 2026 worked example, January and February: RM110.00 each", () => {
    const lhdn = { ...base, year: 2026, category: 3 as const, children: 3, normal: 550000, normalEpf: 60500 };
    expect(pcb(lhdn)).toBe(11000);
    expect(pcb({ ...lhdn, month: 2, ytd: { gross: 550000, epf: 60500, pcb: 11000 } })).toBe(11000);
  });
  test("December 2026 after eleven months elsewhere", () => {
    // 72,000 - 4,000 - 9,000 = 59,000; 1,500 + 11% x 9,000 = 2,490 for the year; 2,490 - 2,282.50 = 207.50
    const r = run({ month: "2026-12-01", basic: 600000, employee: { ...emp, joinDate: "2024-01-01" }, ytd: { gross: 6600000, epf: 726000, pcb: 228250 } });
    expect([r.pcb, r.skbbk, r.errors.length]).toEqual([20750, 4465, 0]);
  });
  test("benefit in kind is taxed but not paid", () => {
    // 6,000 salary and 220.85 benefit all year: 74,650.20 - 4,000 - 9,000 = 61,650.20; tax 2,781.52; less 2,549.80 paid
    const a = { month: "2026-12-01", basic: 600000, ytd: { gross: 6842935, epf: 726000, pcb: 254980 } };
    const r = run({ ...a, benefitInKind: 22085 });
    const without = run(a);
    expect([r.pcb, r.taxable, r.gross]).toEqual([23175, 622085, 600000]);
    expect(r.steps!.pcb).toBe("Income tax, with RM 220.85 benefit in kind");
    for (const k of ["gross", "epfWages", "socsoWages", "epfEmployee", "employerCost", "earnings"] as const) expect(r[k]).toEqual(without[k]);
  });
  test("benefit in kind by effective date", () => {
    const rows = [{ from: "2026-09-10", amount: 30000 }, { from: "2026-01-01", amount: 22085 }, { from: "2027-03-01", amount: 0 }];
    const on = (m: string) => bikOn(rows, `${m}-01`).amount;
    expect([on("2025-12"), on("2026-08"), on("2026-09"), on("2026-12"), on("2027-01"), on("2027-03")]).toEqual([0, 22085, 30000, 30000, 0, 0]);
    expect(["2026-12-01", "2027-01-01", "2027-03-01"].map((m) => bikOn(rows, m).expired)).toEqual([false, true, false]);
  });
  test("earlier pay month by month", () => {
    const months = Array.from({ length: 11 }, (_, i) => ({ month: i + 1, gross: 600000, bik: 22085, epf: 66000, pcb: 23180 }));
    const all = earlierPay(months, "2026-12-01", []);
    expect(all).toEqual({ gross: 6842935, epf: 726000, pcb: 254980 });
    expect(run({ month: "2026-12-01", basic: 600000, ytd: all, benefitInKind: 22085 }).pcb).toBe(23175);
    expect(earlierPay(months, "2026-12-01", [11]).pcb).toBe(231800); // November was run here
    expect(earlierPay(months, "2026-03-01", []).epf).toBe(132000); // only January and February
  });
  test("printed summary adds up for every employee", () => {
    const all = [run({ basic: 200000 }), run({ basic: 600000, input: { ...EMPTY_INPUT, otMinutes: 90, reimbursement: 5000, deduction: 3000, deductionLabel: "Loan", advance: 20000, advanceDate: "2027-01-10" } })];
    const [pay, deduction, net, employer, cost] = summaryGroups(all).map((g) => g.columns);
    for (const r of all) {
      for (const g of [pay, deduction, employer]) expect(g.filter((c) => !c.total).reduce((t, c) => t + c.of(r), 0)).toBe(g.at(-1)!.of(r));
      expect(pay.at(-1)!.of(r) - deduction.at(-1)!.of(r)).toBe(net[0].of(r));
      expect(pay.at(-1)!.of(r) + employer.at(-1)!.of(r)).toBe(cost[0].of(r));
    }
    expect(deduction.find((c) => c.label === "Other")!.of(all[1])).toBe(3000);
    expect(summaryGroups([all[0]]).flatMap((g) => g.columns.map((c) => c.label))).not.toContain("Advance");
  });
  test("nil at RM2,600", () => expect(pcb({ ...base, normal: 260000, normalEpf: 22000 })).toBe(0));
  test("RM10 threshold", () => {
    // RM3,915 x 12 - 2,640 - 12,000 = 32,340; tax 120.20 a year = 10.01 a month
    expect(pcb({ ...base, normal: 391500, normalEpf: 22000 })).toBe(1005);
    expect(pcb({ ...base, normal: 391000, normalEpf: 22000 })).toBe(0);
  });
  test("RM5,000 with EPF capped at RM4,000", () => {
    // 60,000 - 4,000 - 12,000 = 44,000; 600 + 6% x 9,000 = 1,140; / 12 = 95
    expect(pcb({ ...base, normal: 500000, normalEpf: 55000 })).toBe(9500);
  });
  test("non-working spouse and children", () => {
    // 44,000 - 4,000 - 4,000 = 36,000; 600 + 60 = 660; / 12 = 55
    expect(pcb({ ...base, category: 2, children: 2, normal: 500000, normalEpf: 55000 })).toBe(5500);
  });
  test("steady pay collects exactly the year's tax", () => {
    const ytd = { ...NO_YTD };
    for (let month = 1; month <= 12; month++) {
      const p = pcb({ ...base, month, ytd, normal: 500000, normalEpf: 55000 });
      ytd.gross += 500000; ytd.epf += 55000; ytd.pcb += p;
    }
    expect(ytd.pcb).toBe(114000);
  });
});

describe("overtime", () => {
  const ot = { ...emp, otHoursPerDay: 1.5 };
  test("RM2,000 basic: RM23.08 a day, RM600 for 26 days", () => {
    expect(overtimePay(200000, 1.5)).toBe(2308);
    expect(overtimePay(200000, 39)).toBe(60000);
  });
  test("full payslip: no EPF on overtime, SOCSO, SKBBK and EIS on RM2,600", () => {
    const r = run({ employee: ot });
    expect([r.gross, r.epfWages, r.socsoWages, r.taxable]).toEqual([260000, 200000, 260000, 260000]);
    expect([r.epfEmployee, r.socsoEmployee, r.skbbk, r.eisEmployee, r.pcb]).toEqual([22000, 1275, 1915, 510, 0]);
    expect([r.net, r.employerCost]).toEqual([234300, 290975]);
    expect(r.warnings).toEqual([]);
  });
  test("extra minutes: 197 minutes brings RM2,600 to RM2,650.51", () => {
    const r = run({ employee: ot, input: { ...EMPTY_INPUT, otMinutes: 197 } });
    expect(r.earnings.map((l) => l.amount)).toEqual([200000, 60000, 5051]);
    expect([r.gross, r.epfWages, r.net, r.employerCost]).toEqual([265051, 200000, 239211, 296216]);
    expect(run({ input: { ...EMPTY_INPUT, otMinutes: 60 } }).gross).toBe(201538); // no usual OT
    expect(run({ employee: ot, input: { ...EMPTY_INPUT, otMinutes: 4000 } }).warnings).toHaveLength(1); // over 104 hours
  });
  test("25 days for everyone, or for one employee", () => {
    expect(run({ employee: ot, otDays: 25 }).gross).toBe(257692);
    expect(run({ employee: ot, input: { ...EMPTY_INPUT, otDays: 25 } }).gross).toBe(257692);
    expect(run({ employee: ot, input: { ...EMPTY_INPUT, otDays: 0 } }).gross).toBe(200000);
  });
  test("warnings: part month, more days than the month has, over 104 hours", () => {
    const part = run({ employee: { ...ot, joinDate: "2027-01-16" } });
    expect([part.otDays, part.warnings.length]).toEqual([0, 1]);
    expect([workingDays("2027-01-01"), workingDays("2027-07-01")]).toEqual([26, 27]);
    expect(run({ employee: ot, otDays: 27 }).warnings).toHaveLength(1);
    expect(run({ employee: ot, otDays: 27, month: "2027-07-01" }).warnings).toEqual([]);
    const heavy = run({ employee: { ...emp, otHoursPerDay: 5 } }); // RM4,000 gross, so PCB is due too
    expect(heavy.warnings.join()).toContain("104 hours");
    expect(heavy.pcb).toBeGreaterThan(0);
    expect(heavy.warnings.join()).toContain("PCB is due");
  });
});

describe("workings shown to the boss", () => {
  const ot = { ...emp, otHoursPerDay: 1.5 };
  test("overtime names follow the usual hours", () => {
    const names = (h: number) => run({ employee: { ...emp, otHoursPerDay: h }, input: { ...EMPTY_INPUT, otMinutes: 60 } }).earnings.map((l) => l.label).slice(1);
    expect(names(1.5)).toEqual(["Being Overtime: (5.00pm-6.30pm)", "Overtime: after 6.30pm"]);
    expect(names(2)).toEqual(["Being Overtime: (5.00pm-7.00pm)", "Overtime: after 7.00pm"]);
    expect(names(0)).toEqual(["Overtime: after 5.00pm"]);
  });
  test("short notes match the amounts", () => {
    const near = (pct: string, wages: number, amount: number, by: number) => expect(Math.abs((parseFloat(pct) / 100) * wages - amount)).toBeLessThanOrEqual(by);
    for (let basic = 21000; basic < 590000; basic += 3700) {
      const r = run({ basic, employee: { ...ot, otHoursPerDay: 0, skbbk: true } });
      const t = r.steps!;
      near(t.epf[0], basic, r.epfEmployee, 1200 + 100); near(t.epf[1], basic, r.epfEmployer, 1300 + 100); // within one wage step
      near(t.socso[0], basic, r.socsoEmployee, 30); near(t.socso[1], basic, r.socsoEmployer, 92); near(t.eis, basic, r.eisEmployee, 15); near(t.skbbk, basic, r.skbbk, 42);
    }
    const r = run({ employee: ot, input: { ...EMPTY_INPUT, otMinutes: 45 } });
    expect(r.steps!.pay).toEqual(["", "26 days x RM23.08 per 1.5 hours", "45 min x RM0.26 per min"]);
    expect(r.steps!.pcb).toBe("No tax at this pay");
  });
  test("rounding the shown rate does not change the pay", () => {
    const r = run({ employee: ot, input: { ...EMPTY_INPUT, otMinutes: 45 } });
    expect(r.earnings.map((l) => l.amount)).toEqual([200000, 60000, 1154]);
  });
  test("an advance only lowers the net pay", () => {
    const before = run();
    const r = run({ input: { ...EMPTY_INPUT, advance: 50000, advanceDate: "2027-01-15" } });
    expect(r.net).toBe(before.net - 50000);
    for (const k of ["gross", "epfWages", "socsoWages", "taxable", "pcb", "employerCost"] as const) expect(r[k]).toBe(before[k]);
    expect(r.deductions.at(-1)).toMatchObject({ label: "Advance", amount: 50000, note: "Paid on 15 Jan 2027" });
    expect(r.warnings).toEqual(before.warnings);
    expect(run({ input: { ...EMPTY_INPUT, advance: 50000, advanceDate: "2026-01-15" } }).warnings.join()).toContain("not in this month");
    expect(run({ input: { ...EMPTY_INPUT, advance: 500000, advanceDate: "2027-01-15" } }).errors).toContain("Net pay is negative.");
  });
  test("PCB working adds up", () => {
    const t = pcbWork({ year: 2027, month: 1, category: 1, children: 0, ytd: { gross: 0, epf: 0, pcb: 0 }, normal: 600000, normalEpf: 66000 });
    expect(t.income - t.epf - t.reliefs).toBe(t.chargeable);
    expect(t.amount).toBe(Math.ceil(Math.floor(t.tax / 12) / 5) * 5);
  });
});

describe("payslip", () => {
  test("RM2,000 basic", () => {
    const r = run();
    // band RM1,900.01-2,000
    expect([r.epfEmployee, r.socsoEmployee, r.skbbk, r.eisEmployee, r.pcb]).toEqual([22000, 975, 1465, 390, 0]);
    expect(r.net).toBe(200000 - 22000 - 975 - 1465 - 390);
    expect(r.errors).toEqual([]);
  });
  test("SKBBK off removes only that line", () => {
    const r = run({ employee: { ...emp, skbbk: false } });
    expect(r.net).toBe(run().net + 1465);
    expect(r.deductions.some((d) => d.label.startsWith("SKBBK"))).toBe(false);
  });
  test("part month uses calendar days", () => {
    expect(daysEmployed("2027-01-01", "2027-01-16", null)).toBe(16);
    expect(daysEmployed("2027-01-01", "2020-01-01", "2027-01-10")).toBe(10);
    expect(run({ employee: { ...emp, joinDate: "2027-01-16" } }).gross).toBe(103226);
  });
  test("the month of resigning is paid by days worked out of the month's working days", () => {
    const leaver = { ...emp, resignDate: "2027-01-17" };
    const r = (basicDays: number | null, employee = leaver) => run({ employee, input: { ...EMPTY_INPUT, basicDays } });
    expect([r(15).gross, r(15).epfWages, r(15).earnings[0].note]).toEqual([115385, 115385, "15 / 26 days"]);
    expect(r(26).gross).toBe(200000);
    // Divides by the days keyed in for the month, unless other days are keyed in for the employee
    expect(run({ employee: leaver, otDays: 25, input: { ...EMPTY_INPUT, basicDays: 15 } }).gross).toBe(120000);
    const own = run({ employee: leaver, otDays: 25, input: { ...EMPTY_INPUT, basicDays: 15, basicOutOf: 24 } });
    expect([own.gross, own.earnings[0].note]).toEqual([125000, "15 / 24 days"]);
    expect(r(0).gross).toBe(0);
    // Not keyed in: Mondays to Saturdays, 1 to 17 January, and a reminder to check
    expect([r(null).resigned?.basicDays, r(null).warnings.length]).toEqual([14, 1]);
    expect([r(14).warnings.length, r(15).warnings.length]).toEqual([0, 1]);
    // Leaving on the last day, in a later month or with no resign date is a full month
    for (const resignDate of ["2027-01-31", "2027-02-10", null]) {
      const full = r(15, { ...emp, resignDate } as typeof leaver);
      expect([full.gross, full.resigned]).toEqual([200000, undefined]);
    }
    // Overtime is for the same days, whatever was keyed in before the resign date was set. Its rate stays basic / 26.
    const worker = { ...leaver, otHoursPerDay: 1.5 };
    const late = run({ employee: worker, otDays: 25, input: { ...EMPTY_INPUT, basicDays: 15, otDays: 26 } });
    expect([late.otDays, late.earnings[0].amount, late.earnings[1].amount]).toEqual([15, 120000, overtimePay(200000, 15 * 1.5)]);
    expect(late.earnings[1].note).toBe("15 days x RM23.08 per 1.5 hours");
    expect(run({ employee: worker, input: { ...EMPTY_INPUT, otDays: 26 } }).otDays).toBe(14);
  });
  test("reimbursement is paid without contributions or tax", () => {
    const r = run({ input: { ...EMPTY_INPUT, reimbursement: 5000 } });
    expect([r.gross, r.epfWages, r.socsoWages, r.taxable]).toEqual([205000, 200000, 200000, 200000]);
  });
  test("blocks and warnings", () => {
    expect(run({ employee: { ...emp, dateOfBirth: "1967-01-31" } }).errors).toHaveLength(1);
    expect(run({ employee: { ...emp, dateOfBirth: "1967-02-01" } }).warnings).toHaveLength(1);
    expect(run({ basic: null }).errors).toHaveLength(1);
    expect(run({ month: "2028-01-01" }).errors).toHaveLength(1);
    expect(run({ basic: 190000 }).warnings).toEqual([]);
    expect(run({ basic: 190000, month: "2027-06-01" }).warnings).toHaveLength(1);
    expect(run({ input: { ...EMPTY_INPUT, deduction: 300000 } }).errors).toHaveLength(1);
  });
});

describe("PCB keyed in by hand", () => {
  const own = (pcb: number | null, o = {}) => run({ basic: 600000, input: { ...EMPTY_INPUT, pcb }, ...o });
  const auto = own(null);
  test("is used as it is, with a warning only when it differs", () => {
    expect(auto.pcb).toBeGreaterThan(0);
    const other = own(20000);
    expect(other).toMatchObject({ pcb: 20000, net: auto.net + auto.pcb - 20000, errors: [] });
    expect(other.warnings.join()).toContain("You keyed in PCB RM 200.00, but the system works out RM");
    expect(other.steps!.pcb).toBe("Keyed in by you");
    expect(own(auto.pcb).warnings).toEqual([]);
    expect(own(0)).toMatchObject({ pcb: 0, errors: [] });
    expect(own(0).warnings.join()).toContain("RM 0.00");
  });
  test("is needed when the year has no PCB rates", () => {
    const later = { month: "2031-01-01" };
    expect(own(null, later).errors.join()).toContain("Key in the PCB amount");
    expect(own(20000, later)).toMatchObject({ pcb: 20000, errors: [] });
    expect(own(20000, later).warnings.join()).not.toContain("PCB");
    expect(own(0, later).errors).toEqual([]);
  });
});
