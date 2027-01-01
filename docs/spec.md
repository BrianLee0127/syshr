# syshr: HR and payroll spec

Status: draft 1, 1 January 2027. Items marked **[Q]** are your decisions (section 10). Items marked **[V]** must be checked against the official document before go-live (section 9).

## 1. Scope

A small Malaysian payroll system with two modules, used by one company's HR/admin.

**In:** employee records; public holiday calendar; monthly payroll with overtime, EPF (KWSP), SOCSO and SKBBK (PERKESO), EIS (SIP) and PCB; payslip PDF; monthly contribution summary.

**Out of version 1:** leave, attendance/clock-in, claims, recruitment, employee self-service, multiple companies, direct submission to government portals.

## 2. Employee module

| Field | Required | Why it is needed |
|---|---|---|
| Employee no., full name | Yes | Payslip |
| IC no. (or passport no.) | Yes | Unique; date of birth is derived from the IC and can be corrected |
| Date of birth | Yes | EPF, SOCSO and EIS rules change with age |
| Nationality status: citizen / PR / foreigner | Yes | Changes EPF, EIS and SKBBK rules |
| Join date, resign date | Join only | Part-month salary |
| Basic salary, with effective date | Yes | A raise must not change past payslips |
| Fixed monthly allowances | No | Counted in gross pay; each has EPF / SOCSO / PCB / OT-rate flags |
| Work days (Mon-Fri, Mon-Sat...), rest day, hours per day | Yes | Overtime rate. Default Mon-Fri, Sunday rest day, 8 hours **[Q]** |
| EPF no., SOCSO no., income tax no. | No | Warn if missing when payroll runs |
| SOCSO category | Yes | Suggested from age; HR can override |
| SKBBK participation, with effective date and opt-out form reference | Yes | See 5.3 |
| PCB details: marital status, spouse working, number of children, tax resident | Yes | See 5.5 |
| Bank name, account no. | No | Salary payment |

Employees are deactivated, never deleted, once they have a payslip.

## 3. Public holidays

- HR keeps a yearly list: date, name, and whether the company observes it.
- Only ticked ("observed") holidays affect payroll. Employees do not work on them and **basic salary is not reduced**.
- Holidays differ by state (1 January, for example, is not a holiday in every state), so the list starts from your state **[Q]** and stays editable. Islamic dates can move.
- Warn if fewer than 11 holidays are observed in the year (Employment Act minimum **[V]**).

## 4. Overtime

### 4.1 Rate

```
working days = scheduled work days in the month - observed public holidays falling on them
divisor      = min(working days, 26)
daily rate   = (basic salary + allowances flagged for OT) / divisor
hourly rate  = daily rate / normal hours per day
```

**Why the cap at 26.** The Employment Act's ordinary rate is monthly pay / 26. An employer may use another method only if the result is not lower. Fewer than 26 days pays more, so it is fine. A six-day week can reach 27 days (March 2027 before holidays), which would underpay, so the system caps it.

The divisor is calculated for each employee and month, displayed, and editable downwards with a reason.

**Cost of this method.** RM2,000 basic, 8 hours:

| Method | Divisor | Hourly | OT at 1.5x |
|---|---|---|---|
| Your method, Jan 2027, Mon-Fri, 1 Jan observed | 20 | RM12.50 | RM18.75 |
| Statutory minimum | 26 | RM9.62 | RM14.42 |

Your method costs about 30% more per OT hour that month, and the rate changes monthly. Both methods are selectable in settings; the default is yours **[Q]**.

### 4.2 Entry and multipliers

HR enters total hours per employee per month, by type:

| Type | Pay |
|---|---|
| Normal day, beyond normal hours | hours x hourly x 1.5 |
| Rest day, up to half the normal hours | 0.5 x daily rate |
| Rest day, more than half and up to normal hours | 1 x daily rate |
| Rest day, beyond normal hours | hours x hourly x 2 |
| Public holiday, within normal hours | 2 x daily rate, on top of monthly salary |
| Public holiday, beyond normal hours | hours x hourly x 3 |

Rest day and holiday work within normal hours is entered as a number of days. You said staff do not work on public holidays, so those rows are normally empty but supported. Multipliers **[V]**.

Saturday in a Mon-Fri week is an off day, not the rest day, and is paid at 1.5x **[Q]**.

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
| Citizen 60 and above **[V]** | 4% | 0% |
| Foreigner | 2% | 2% |

Use the amounts in the EPF Third Schedule (October 2025), not raw percentages: wages fall into bands and amounts are whole ringgit. At RM2,000: employer RM260, employee RM220. PRs aged 60 and above have a separate Part **[V]**.

### 5.3 SOCSO and SKBBK (PERKESO)

PERKESO is the agency; SOCSO is its English name. SKBBK, also called LINDUNG 24 Jam, is its newer scheme for accidents outside work.

- **Category 1**, normally under 60: employer about 1.75%, employee about 0.5%.
- **Category 2**, normally 60 and above: employer only, about 1.25%.
- **SKBBK:** employee only, employer pays nothing.
  - 0.75% from 1 June 2026, 1.00% from 1 June 2028, 1.25% from 1 June 2031.
  - **Voluntary for local employees** since July 2026; a local who opts out signs a release form and may rejoin later. **Mandatory for foreign employees**, so the system locks it on.
  - Shown as its own payslip line.
- Wage ceiling RM6,000. Amounts come from PERKESO's band table, never from the percentage.

### 5.4 EIS (SIP)

About 0.2% each from employer and employee, by band table, ceiling RM6,000. Not applicable to foreigners or employees aged 60 and above **[V]**.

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
- HR can add zakat and CP38 deductions.

**What to expect at RM2,000 basic.** PCB will normally be zero. For a single employee, with EPF on RM2,000 basic, it starts at about RM3,900 gross per month (our estimate, assuming RM12,000 relief). Because one month is projected over the rest of the year, an unusually heavy OT month can trigger a deduction even when the yearly tax would be zero; later months then adjust.

### 5.6 Minimum wage check

Warn if a full-time basic salary is below the minimum in force: RM1,700 now. Budget 2027 announced **RM2,000 from 1 June 2027**, with a reported exemption for businesses with sales below RM50 million; the gazetted order was not found **[V]**. Your RM2,000 basic leaves no margin above it.

## 6. Worked example (acceptance test 1)

January 2027. Citizen, 30, single; RM2,000 basic; Mon-Fri, 8 hours; 1 January observed; 5 hours normal-day OT; SKBBK participant.

| Step | RM |
|---|---|
| Hourly: 2,000 / (21 - 1) / 8 | 12.50 |
| Overtime: 5 x 12.50 x 1.5 | 93.75 |
| **Gross** | **2,093.75** |
| EPF employee, on 2,000.00 | 220.00 |
| SOCSO employee, on 2,093.75 | 10.25 |
| EIS employee, on 2,093.75 | 4.10 |
| SKBBK, on 2,093.75 | 15.35 |
| PCB | 0.00 |
| **Net pay** | **1,844.05** |
| Employer: EPF 260.00 + SOCSO 35.85 + EIS 4.10 | 299.95 |
| **Total employer cost** | **2,393.70** |

SOCSO, EIS and SKBBK amounts come from secondary copies of the RM2,000.01-2,100 band **[V]**. If the employee opts out of SKBBK, net pay is RM1,859.40.

Other required tests: divisor above 26; part-month join and resign; employee turning 60; foreigner; wages at band edges and above RM6,000; heavy OT month triggering PCB; salary change between months.

## 7. Payroll run

1. **Create** a run for a month. Active employees are loaded with salary, holidays and divisor.
2. **Enter** OT, unpaid leave, bonus, other earnings and deductions.
3. **Calculate and review.** Every figure can be expanded to show its inputs. Warnings: missing numbers, minimum wage, excess OT, negative net pay.
4. **Finalise.** The run is locked and all inputs, rates and results are saved as a snapshot.
5. **Output** payslip PDFs, a payroll summary (Excel), and contribution totals. Statutory payments are due by the 15th of the next month.

Mistakes in a finalised run: reopen with a reason (logged), or adjust next month.

Part-month salary: basic x calendar days employed / calendar days in month **[V]**.

Portal upload files (EPF, PERKESO, LHDN CP39), EA form and bank files are version 2 **[Q]**.

## 8. Technical design

Proposed stack: Next.js (TypeScript) with Supabase (Postgres and login) **[Q]**. The calculation engine is a separate, pure TypeScript module with no database access, so it can be fully tested. Money is stored as integer sen.

| Table | Holds |
|---|---|
| `employees` | Section 2 fields |
| `salary_history` | Employee, amount, effective date |
| `employee_allowances` | Name, amount, wage flags, dates |
| `public_holidays` | Date, name, observed |
| `statutory_rates` | Scheme, category, wage band, employer and employee amounts, effective dates |
| `pcb_rates`, `pcb_reliefs` | By tax year |
| `payroll_runs` | Month, status (draft / finalised), who and when |
| `payslips` | Run, employee, totals, input and rate snapshot |
| `payslip_lines` | Type, description, quantity, rate, amount, wage flags |
| `audit_log` | Who changed what, before and after |

Screens: login, employees, employee form, holidays, payroll runs, run detail, payslip, settings.

Security: login required for everything, admin-only access, database row-level security on every table, and IC and bank numbers masked in lists and kept out of logs.

**Build order:** (1) engine and tests; (2) database, login, employees; (3) holidays and payroll run; (4) payslip and reports; (5) parallel run against one real past month before relying on it.

## 9. Official checks before go-live

The official sites could not be opened from the build environment. Figures here come from search extracts of official pages and from secondary guides; multipliers, age rules and the PCB formula also rely on general knowledge.

| Check | Document |
|---|---|
| EPF tables, age 60+, wage definition | [Third Schedule, Oct 2025](https://www.kwsp.gov.my/documents/d/guest/jadual-ketiga-bi-1-oct-2025), [employer page](https://www.kwsp.gov.my/en/employer/responsibilities/mandatory-contribution) |
| SOCSO, EIS and SKBBK tables | PERKESO contribution schedule, [perkeso.gov.my](https://www.perkeso.gov.my) |
| SKBBK opt-out, age coverage, wage definition | [PERKESO FAQ](https://www.perkeso.gov.my/images/lindung/lindung-24-jam/160726V2-FAQ_PERLINDUNGAN_SKBBK_Ver2.0_FAQL24J.pdf), [Bernama: voluntary for locals](https://www.bernama.com/bm/am/news.php?id=2578573), [Bernama: release form](https://bernama.com/bm/am/news.php?id=2579291) |
| PCB formula, Table 1, reliefs, rounding | [LHDN 2027 specification](https://www.hasil.gov.my/wp-content/uploads/Spesifikasi-Kaedah-Pengiraan-Berkomputer-PCB-2027.pdf), [secondary summary](https://gajicalculator.com/guides/budget-2027/) |
| OT rates, 26-day rule, holidays, part-month pay | [Employment Act 1955](https://jtksm.mohr.gov.my/sites/default/files/2023-11/Akta%20Kerja%201955%20(Akta%20265).pdf). Sabah and Sarawak have separate ordinances |
| Minimum wage from June 2027 | Gazetted order, once published; [announcement](https://www.nst.com.my/amp/news/nation/2026/10/1551498/2027-budget-minimum-wage-raised-rm2000-june) |
| 2027 holidays | [Official notice GI15, 27 Aug 2026](https://www.fmm.org.my/uploads/files/fmm/20260828_144306_GI15%20-%202027%20Public%20Holiday%20National%20&%20State%20-%2027%20Aug.pdf) |

## 10. Decisions needed

| # | Question | Default if unanswered |
|---|---|---|
| 1 | OT divisor: working days less holidays, or fixed 26? | Working days less holidays, capped at 26 |
| 2 | Which days and hours do staff work, and is Saturday OT 1.5x? | Mon-Fri, 8 hours, yes |
| 3 | Which state? | Must be answered |
| 4 | Any foreign workers, or staff aged 60+? | Support both |
| 5 | Have local staff opted out of SKBBK? | Ask per employee; no silent default |
| 6 | How many employees, and who uses the system? | Under 50, one or two admins |
| 7 | Next.js and Supabase acceptable? | Yes |
| 8 | Portal upload files in version 1? | Version 2 |
