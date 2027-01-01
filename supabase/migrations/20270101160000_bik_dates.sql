-- Benefits in kind with effective dates: [{"from": "2027-01-01", "amount": 22085}], amounts in sen a month.
-- Replaces bik_year and bik_month, which a later migration removes once nothing reads them.
alter table employees add column bik jsonb not null default '[]' check (jsonb_typeof(bik) = 'array');
update employees set bik = jsonb_build_array(jsonb_build_object('from', bik_year || '-01-01', 'amount', bik_month))
  where bik_month > 0 and bik_year is not null;
-- Benefit in kind for the months of opening_year that were not run here, in total. opening_gross excludes it.
alter table employees add column opening_bik bigint not null default 0 check (opening_bik >= 0);
