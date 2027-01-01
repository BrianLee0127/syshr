# syshr: HR and payroll spec

Status: draft 2, 1 January 2027, updated with your answers. Items marked **[Q]** are still waiting on you (section 10). Items marked **[V]** must be checked against the official document before go-live (section 9).

## 1. Scope

A small Malaysian payroll system with two modules, used only by the boss to calculate pay and produce payslips. One company, in Johor, with local staff under 60.

**In:** employee records; public holiday calendar; monthly payroll with overtime, EPF (KWSP), SOCSO and SKBBK (PERKESO), EIS (SIP) and PCB; payslip PDF; monthly contribution summary.

**Out of version 1:** foreign workers and staff aged 60+, leave records, attendance/clock-in, claims, recruitment, employee self-service, multiple companies, portal upload files and direct submission.

### Build status

Built: employees, payroll run, EPF, SOCSO, SKBBK, EIS, PCB, payslips, summary. **Not built yet, at your request: overtime, and the public holiday list, which only affects overtime.**

Where the build differs from the sections below:

- Statutory rates live in `src/lib/payroll/tables.ts` with effective dates, not in database tables. The amounts are provisional; the app shows a warning until they are checked.
- Payslips are printed or saved as PDF from the browser. The summary is a CSV file that Excel opens.
- Work days and hours per day will be added with overtime.
- **Removed at your request:** allowances, bonus, unpaid leave, zakat and CP38. Ignore them where the sections below mention them.
- TP1 reliefs are not built. SKBBK has a yes/no setting without a date; finalised months keep the setting used at the time.
- A month's pay can still include a reimbursement and one other deduction. If LHDN ever sends a CP38 letter (overdue tax to deduct), enter it there and name it CP38.

## 2. Employee module

| Field | Required | Why it is needed |
|---|---|---|
| Employee no., full name | Yes | Payslip |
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

## 3. Public holidays

- The boss keeps a yearly list: date, name, and whether the company observes it.
- Only ticked ("observed") holidays affect payroll. Employees do not work on them and **basic salary is not reduced**.
- The list starts from the Johor holidays **[V]** and stays editable. 1 January is not a public holiday in Johor. Islamic dates can move.
- Warn if fewer than 11 holidays are observed in the year (Employment Act minimum **[V]**).

## 4. Overtime

### 4.1 Rate

The divisor changes every month. This is our reading of your rule; **it will be checked against the calculation you are sending [Q]**.

```
working days = Mondays to Saturdays in the month - observed public holidays falling on them
divisor      = min(working days, 26)
daily rate   = (basic salary + allowances flagged for OT) / divisor
hourly rate  = daily rate / 7.5
```

**Why there is a limit of 26.** This is not a fixed 26. The Employment Act minimum is monthly pay / 26 **[V]**, and a method that pays less is not allowed. A Mon-Sat month can have 27 working days before holidays (March 2027, for example); dividing by 27 would pay below the minimum, so the limit applies only then.

| RM2,000 basic, 7.5 hours | Divisor | Hourly | OT at 1.5x |
|---|---|---|---|
| Month with 24 working days | 24 | RM11.11 | RM16.67 |
| Month with 25 working days | 25 | RM10.67 | RM16.00 |
| Month with 26 or 27 working days | 26 | RM10.26 | RM15.38 |

The divisor is calculated automatically, displayed, and editable downwards with a reason.

### 4.2 Entry and multipliers

Work beyond 7.5 hours in a day is OT. Staff normally work 9 hours, so each normal day has 1.5 hours of OT.

- Each employee has a **usual OT hours per day** (default 1.5). The run pre-fills normal-day OT as usual OT hours x days worked.
- The boss keys in days worked if the employee was absent, and can overwrite the total OT hours. There is no clock-in.
- Check figure: RM2,000 / 26 / 7.5 x 1.5 x 1.5 hours = RM23.08 a day, RM600.00 for 26 days. Your sample was quoted as RM26.08 a day, which instead matches a divisor of 23; **to be confirmed [Q]**.
- OT stays a separate payslip line from basic salary.

OT types:

| Type | Pay |
|---|---|
| Normal day (Mon-Sat), beyond 7.5 hours | hours x hourly x 1.5 |
| Rest day, up to half the normal hours | 0.5 x daily rate |
| Rest day, more than half and up to normal hours | 1 x daily rate |
| Rest day, beyond normal hours | hours x hourly x 2 |
| Public holiday, within normal hours | 2 x daily rate, on top of monthly salary |
| Public holiday, beyond normal hours | hours x hourly x 3 |

Rest day and holiday work within normal hours is entered as a number of days. You said staff do not work on public holidays, so those rows are normally empty but supported. Multipliers **[V]**.

Warn when overtime exceeds 104 hours in a month **[V]**. Keep full precision while calculating; round each pay line to the nearest sen.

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

Use LHDN's computerised method, 2027 specification, for resident employees:

```
PCB = ((P - M) x R + B - (Z + X)) / (n + 1)
```

P is projected annual chargeable income: pay and EPF so far, this month, and this month projected over the remaining months, less reliefs. M, R and B come from LHDN's Table 1; Z is zakat paid, X is PCB already paid, n is months remaining. **[V]**

- 2027 changes, per secondary guides **[V]**: individual relief RM9,000 to RM12,000; rates between RM70,001 and RM150,000 down one point.
- Overtime is treated as normal monthly remuneration **[V]**. Bonus uses the additional remuneration formula.
- Optional reliefs (including SOCSO/EIS) apply only when the employee claims them on form TP1.
- Mid-year joiners: enter prior employer's year-to-date pay, EPF and PCB (form TP3).
- Round up to the nearest 5 sen; an amount below RM10 is not deducted **[V]**.
- Non-residents: flat 30% **[V]**.
- The boss can add zakat and CP38 deductions.

**What to expect at RM2,000 basic.** PCB will normally be zero. For a single employee, with EPF on RM2,000 basic, it starts at about RM3,900 gross per month (our estimate, assuming RM12,000 relief). Because one month is projected over the rest of the year, an unusually heavy OT month can trigger a deduction even when the yearly tax would be zero; later months then adjust.

### 5.6 Minimum wage check

Warn if a full-time basic salary is below the minimum in force: RM1,700 now. Budget 2027 announced **RM2,000 from 1 June 2027**, with a reported exemption for businesses with sales below RM50 million; the gazetted order was not found **[V]**. Your RM2,000 basic leaves no margin above it.

## 6. Worked example (acceptance test 1)

January 2027. Citizen, 30, single; RM2,000 basic; Mon-Sat, 7.5 hours; Thaipusam (22 January **[V]**) observed; 5 hours normal-day OT; SKBBK set to yes.

| Step | RM |
|---|---|
| Hourly: 2,000 / (26 - 1) / 7.5 | 10.6667 |
| Overtime: 5 x 10.6667 x 1.5 | 80.00 |
| **Gross** | **2,080.00** |
| EPF employee, on 2,000.00 | 220.00 |
| SOCSO employee, on 2,080.00 | 10.25 |
| EIS employee, on 2,080.00 | 4.10 |
| SKBBK, on 2,080.00 | 15.35 |
| PCB | 0.00 |
| **Net pay** | **1,830.30** |
| Employer: EPF 260.00 + SOCSO 35.85 + EIS 4.10 | 299.95 |
| **Total employer cost** | **2,379.95** |

SOCSO, EIS and SKBBK amounts come from secondary copies of the RM2,000.01-2,100 band **[V]**, to be replaced by your table file. With SKBBK set to no, net pay is RM1,845.65.

Other required tests: divisor above 26; part-month join and resign; warning at age 60; SKBBK yes and no; wages at band edges and above RM6,000; heavy OT month triggering PCB; salary change between months.

## 7. Payroll run

1. **Create** a run for a month. Active employees are loaded with salary, holidays and divisor.
2. **Enter** OT, unpaid leave, bonus, other earnings and deductions.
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
| `public_holidays` | Date, name, observed |
| `statutory_rates` | Scheme, category, wage band, employer and employee amounts, effective dates |
| `pcb_rates`, `pcb_reliefs` | By tax year |
| `payroll_runs` | Month, status (draft / finalised), finalised time, reopen reason |
| `payslips` | Run, employee, totals, input and rate snapshot |
| `payslip_lines` | Type, description, quantity, rate, amount, wage flags |

Screens: login, employees, employee form, holidays, payroll runs, run detail, payslip, settings.

Security: a single login for the boss, no public sign-up, database row-level security on every table, and IC and bank numbers masked in lists and kept out of logs.

**Build order:** (1) engine and tests; (2) database, login, employees; (3) holidays and payroll run; (4) payslip and reports; (5) parallel run against one real past month before relying on it.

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
| 2027 holidays | [Official notice GI15, 27 Aug 2026](https://www.fmm.org.my/uploads/files/fmm/20260828_144306_GI15%20-%202027%20Public%20Holiday%20National%20&%20State%20-%2027%20Aug.pdf) |

## 10. Decisions

**Settled:** Mon-Sat, 7.5 hours, OT after that; Johor; no foreign workers or staff 60+; SKBBK chosen per employee; boss is the only user; no leave or claims; Next.js and Supabase; no portal files.

**Waiting on you:**

1. Your OT calculation: is the daily OT RM23.08 (divisor 26) or RM26.08 (divisor 23), and what was the month's total OT?
2. The statutory table files: EPF, SOCSO, EIS, SKBBK and PCB. They will be loaded as the rate data in section 5.
