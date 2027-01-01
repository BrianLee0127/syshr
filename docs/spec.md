# syshr: HR and payroll spec

Status: draft 3, 1 January 2027, updated with your answers. Section 10 lists what is still needed from you. Items marked **[V]** must be checked against the official document before go-live (section 9).

## 1. Scope

A small Malaysian payroll system with two modules, used only by the boss to calculate pay and produce payslips. One company, in Johor, with local staff under 60.

**In:** employee records; monthly payroll with overtime, EPF (KWSP), SOCSO and SKBBK (PERKESO), EIS (SIP) and PCB; payslip PDF; monthly contribution summary.

**Out of version 1:** foreign workers and staff aged 60+, leave records, attendance/clock-in, claims, recruitment, employee self-service, multiple companies, portal upload files and direct submission.

### Build status

Built: employees, payroll run, EPF, SOCSO, SKBBK, EIS, PCB, payslips, summary. Overtime is built with the fixed 26-day formula you confirmed.

Where the build differs from the sections below:

- Statutory rates live in `src/lib/payroll/tables.ts` with effective dates, not in database tables. EPF, SOCSO, SKBBK and EIS match every band of the official tables (copies in `tests/official`). PCB follows the LHDN 2027 specification, including its Table 1 and its January and February worked examples.
- Payslips are printed or saved as PDF from the browser. The summary is a CSV file that Excel opens.
- The 26 days and 7.5 hours are fixed in the calculation. Days worked are keyed in each month.
- **Removed at your request:** allowances, bonus, unpaid leave, zakat and CP38. Ignore them where the sections below mention them.
- TP1 reliefs are not built. SKBBK has a yes/no setting without a date; finalised months keep the setting used at the time.
- A month's pay can still include a reimbursement and one other deduction. If LHDN ever sends a CP38 letter (overdue tax to deduct), enter it there and name it CP38.

## 2. Employee module

| Field | Required | Why it is needed |
|---|---|---|
| Full name | Yes | Payslip |
| IC no. (or passport no.) | Yes | Unique; date of birth is derived from the IC and can be corrected |
| Date of birth | Yes | EPF, SOCSO and EIS rules change with age |
| Nationality status: citizen / PR | Yes | Foreign workers are not supported in version 1 |
| Join date, resign date | Join only | Part-month salary |
| Basic salary, with effective date | Yes | A raise must not change past payslips |
| Fixed monthly allowances | No | Counted in gross pay; each has EPF / SOCSO / PCB / OT-rate flags |
| Work days (Mon-Fri, Mon-Sat...), rest day, hours per day | Yes | Overtime rate. Default Mon-Sat, 7.5 hours, Sunday rest day (45 hours a week) |
| EPF no., SOCSO no., income tax no. | No | Warn if missing when payroll runs |
| SKBBK: yes / no, with effective date | Yes | Chosen when setting up the employee and changeable later; see 5.3 |
| PCB details: marital status, spouse working, number of children, tax resident | Yes | See 5.5 |
| Bank name, account no. | No | Salary payment |

The system warns when an employee is about to turn 60, because EPF, SOCSO and EIS rules change and version 1 does not calculate them.

Employees are deactivated, never deleted, once they have a payslip.

## 3. Days worked

The boss keys in the days worked each month (starts at 26) for everyone, and can change it for one employee who was absent. Public holidays are not recorded: with one holiday, key in 25. The days affect overtime only; basic salary is not reduced.

## 4. Overtime

```
overtime = basic / 26 / 7.5 hours x 1.5 x OT hours a day x days worked
```

- **Dividing by 26 is fixed** every month. This is the Employment Act minimum rate **[V]**.
- Staff work 9 hours, so OT is 1.5 hours a day, set per employee. At RM2,000 basic that is RM23.08 a day: RM600.00 for 26 days, RM576.92 for 25.
- **Extra OT** beyond the usual 1.5 hours a day is keyed in per employee on the month page, next to the days worked, as total minutes for the month, at the same 1.5 rate: basic / 26 / 7.5 / 60 x 1.5, or about RM0.2564 a minute at RM2,000. Example: 197 minutes = RM50.51.
- Rounding is done once, on the month's total. Multiplying the rounded RM23.08 by 26 would give RM600.08 and push gross pay over RM2,600 into the next SOCSO, EIS and SKBBK band.
- In the month someone joins or leaves, their days must be keyed in.
- The system warns when the days are more than the Mondays to Saturdays in the month, and when overtime is above 104 hours **[V]**.
- Work on a Sunday or public holiday is paid at higher rates and is not supported.

## 5. Statutory calculations

Rates and tables are **data with effective dates, not code**, so a rate change never alters old payslips. A payroll uses the rates in force for its wage month.

### 5.1 What counts as wages

| Pay item | EPF | SOCSO / EIS / SKBBK | PCB |
|---|---|---|---|
| Basic salary | Yes | Yes | Yes |
| Overtime | **No** | **Yes** | Yes |
| Fixed allowances | Yes by default | Yes by default | Yes by default |
| Bonus | Yes | No **[V]** | Yes, as additional remuneration |
| Unpaid leave | Reduces | Reduces | Reduces |

### 5.2 EPF (KWSP)

| Employee | Employer | Employee |
|---|---|---|
| Citizen/PR under 60, wages up to RM5,000 | 13% | 11% |
| Citizen/PR under 60, wages above RM5,000 | 12% | 11% |

Use the amounts in the EPF Third Schedule (October 2025), not raw percentages: wages fall into bands and amounts are whole ringgit. At RM2,000: employer RM260, employee RM220.

### 5.3 SOCSO and SKBBK (PERKESO)

PERKESO is the agency; SOCSO is its English name. SKBBK, also called LINDUNG 24 Jam, is its newer scheme for accidents outside work.

- **SOCSO, Category 1** (under 60): employer about 1.75%, employee about 0.5%.
  - An employee who first contributed after age 55 may belong in Category 2; the boss can override **[V]**.
- **SKBBK:** employee only, employer pays nothing.
  - 0.75% from 1 June 2026, 1.00% from 1 June 2028, 1.25% from 1 June 2031.
  - **Voluntary for local employees** since July 2026. The boss sets yes or no for each employee at setup. If no, keep the employee's signed release form; they may rejoin later.
  - Shown as its own payslip line.
- Wage ceiling RM6,000. Amounts come from PERKESO's band table, never from the percentage.

### 5.4 EIS (SIP)

About 0.2% each from employer and employee, by band table, ceiling RM6,000.

### 5.5 PCB

Use LHDN's computerised method, 2026 or 2027 specification by payroll year, for resident employees:

```
PCB = ((P - M) x R + B - (Z + X)) / (n + 1)
```

P is projected annual chargeable income: pay and EPF so far, this month, and this month projected over the remaining months, less reliefs. M, R and B come from LHDN's Table 1; Z is zakat paid, X is PCB already paid, n is months remaining. **[V]**

- 2027 changes: individual relief RM9,000 to RM12,000; rates between RM70,001 and RM150,000 down one point; the 30% rate starts at RM1,000,000.
- Overtime is treated as normal monthly remuneration. LHDN's document does not name overtime. Occasional extra OT could be argued to be additional remuneration, which needs a second formula; it makes no difference while yearly tax is zero.
- LHDN asks employers who build their own payroll software to have it verified. This has not been done, so the system tells the boss to confirm any PCB above zero with LHDN's calculator.
- Optional reliefs (including SOCSO/EIS) apply only when the employee claims them on form TP1.
- Mid-year joiners: enter prior employer's year-to-date pay, EPF and PCB (form TP3).
- Round up to the nearest 5 sen; an amount below RM10 is not deducted.
- Non-residents: flat 30% **[V]**.
- The boss can add zakat and CP38 deductions.

**What to expect at RM2,000 basic.** PCB will normally be zero. For a single employee, with EPF on RM2,000 basic, it starts at about RM3,900 gross per month (our estimate, assuming RM12,000 relief). Because one month is projected over the rest of the year, an unusually heavy OT month can trigger a deduction even when the yearly tax would be zero; later months then adjust.

### 5.6 Minimum wage check

Warn if a full-time basic salary is below the minimum in force: RM1,700 now. Budget 2027 announced **RM2,000 from 1 June 2027**, with a reported exemption for businesses with sales below RM50 million; the gazetted order was not found **[V]**. Your RM2,000 basic leaves no margin above it.

## 6. Worked example (acceptance test 1)

January 2027. Citizen, 30, single; RM2,000 basic; 26 days with 1.5 OT hours; SKBBK set to yes.

| Step | RM |
|---|---|
| Overtime: 2,000 / 26 / 7.5 x 1.5 x 39 | 600.00 |
| **Gross** | **2,600.00** |
| EPF employee, on 2,000.00 | 220.00 |
| SOCSO employee, on 2,600.00 | 12.75 |
| EIS employee, on 2,600.00 | 5.10 |
| SKBBK, on 2,600.00 | 19.15 |
| PCB | 0.00 |
| **Net pay** | **2,343.00** |
| Employer: EPF 260.00 + SOCSO 44.65 + EIS 5.10 | 309.75 |
| **Total employer cost** | **2,909.75** |

With SKBBK set to no, net pay is RM2,362.15. 

Other required tests: 27-day month; part-month join and resign; warning at age 60; SKBBK yes and no; wages at band edges and above RM6,000; heavy OT month triggering PCB; salary change between months.

## 7. Payroll run

1. **Create** a run for a month. Active employees are loaded with salary and the month's days.
2. **Enter** days worked, and any reimbursement or deduction.
3. **Calculate and review.** Every figure can be expanded to show its inputs. Warnings: missing numbers, minimum wage, excess OT, negative net pay.
4. **Finalise.** The run is locked and all inputs, rates and results are saved as a snapshot.
5. **Output** payslip PDFs, a payroll summary (Excel), and contribution totals. Statutory payments are due by the 15th of the next month.

Mistakes in a finalised run: reopen with a reason (logged), or adjust next month.

Part-month salary: basic x calendar days employed / calendar days in month **[V]**.

Portal upload files (EPF, PERKESO, LHDN CP39), EA form and bank files are not in version 1.

## 8. Technical design

Proposed stack: Next.js (TypeScript) with Supabase (Postgres and login). The calculation engine is a separate, pure TypeScript module with no database access, so it can be fully tested. Money is stored as integer sen.

| Table | Holds |
|---|---|
| `employees` | Section 2 fields |
| `salary_history` | Employee, amount, effective date |
| `employee_allowances` | Name, amount, wage flags, dates |
| `statutory_rates` | Scheme, category, wage band, employer and employee amounts, effective dates |
| `pcb_rates`, `pcb_reliefs` | By tax year |
| `payroll_runs` | Month, status (draft / finalised), finalised time, reopen reason |
| `payslips` | Run, employee, totals, input and rate snapshot |
| `payslip_lines` | Type, description, quantity, rate, amount, wage flags |

Screens: login, employees, employee form, payroll runs, run detail, payslip, settings.

Security: a single login for the boss, no public sign-up, database row-level security on every table, and IC and bank numbers masked in lists and kept out of logs.

**Build order:** (1) engine and tests; (2) database, login, employees; (3) payroll run; (4) payslip and reports; (5) parallel run against one real past month before relying on it.

## 9. Official checks before go-live

The official sites could not be opened from the build environment. Figures here come from search extracts of official pages and from secondary guides; multipliers, age rules and the PCB formula also rely on general knowledge.

| Check | Document |
|---|---|
| EPF tables, wage definition | [Third Schedule, Oct 2025](https://www.kwsp.gov.my/documents/d/guest/jadual-ketiga-bi-1-oct-2025), [employer page](https://www.kwsp.gov.my/en/employer/responsibilities/mandatory-contribution) |
| SOCSO, EIS and SKBBK tables | PERKESO contribution schedule, [perkeso.gov.my](https://www.perkeso.gov.my) |
| SKBBK opt-out, wage definition | [PERKESO FAQ](https://www.perkeso.gov.my/images/lindung/lindung-24-jam/160726V2-FAQ_PERLINDUNGAN_SKBBK_Ver2.0_FAQL24J.pdf), [Bernama: voluntary for locals](https://www.bernama.com/bm/am/news.php?id=2578573), [Bernama: release form](https://bernama.com/bm/am/news.php?id=2579291) |
| PCB formula, Table 1, reliefs, rounding | [LHDN 2027 specification](https://www.hasil.gov.my/wp-content/uploads/Spesifikasi-Kaedah-Pengiraan-Berkomputer-PCB-2027.pdf), [secondary summary](https://gajicalculator.com/guides/budget-2027/) |
| OT rates, 26-day rule, holidays, part-month pay | [Employment Act 1955](https://jtksm.mohr.gov.my/sites/default/files/2023-11/Akta%20Kerja%201955%20(Akta%20265).pdf). Sabah and Sarawak have separate ordinances |
| Minimum wage from June 2027 | Gazetted order, once published; [announcement](https://www.nst.com.my/amp/news/nation/2026/10/1551498/2027-budget-minimum-wage-raised-rm2000-june) |

## 10. Decisions

**Settled:** Mon-Sat, 7.5 hours, OT after that, fixed 26-day divisor; Johor; no foreign workers or staff 60+; SKBBK chosen per employee; boss is the only user; no leave or claims; Next.js and Supabase; no portal files.

**Waiting on you:**

Nothing for the calculation. All statutory documents have been received.
