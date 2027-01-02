-- A salary can start on any date. Payroll uses the latest salary dated in or before the month.
alter table salary_history drop constraint salary_history_effective_from_check;
