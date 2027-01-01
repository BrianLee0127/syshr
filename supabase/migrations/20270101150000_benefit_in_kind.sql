-- Benefits in kind count for PCB only. LHDN does not carry them into the next year, so each amount belongs to one year.
alter table employees
  add column bik_year int,
  add column bik_month bigint not null default 0 check (bik_month >= 0);
