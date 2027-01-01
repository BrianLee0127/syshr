-- Benefits in kind with effective dates: [{"from": "2027-01-01", "amount": 22085}], amounts in sen a month.
-- Replaces bik_year and bik_month, which a later migration removes once nothing reads them.
alter table employees add column bik jsonb not null default '[]' check (jsonb_typeof(bik) = 'array');
update employees set bik = jsonb_build_array(jsonb_build_object('from', bik_year || '-01-01', 'amount', bik_month))
  where bik_month > 0 and bik_year is not null;
-- Earlier pay month by month: [{"month": 1, "gross": 600000, "bik": 22085, "epf": 66000, "pcb": 23180}], in sen, for opening_year.
-- When filled in it is used instead of the opening_gross, opening_epf and opening_pcb totals.
alter table employees add column opening_months jsonb not null default '[]' check (jsonb_typeof(opening_months) = 'array');
