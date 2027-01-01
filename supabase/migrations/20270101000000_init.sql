-- Money is integer sen throughout.

-- Only users listed here can see or change anything. A signed-in user who is not listed gets nothing.
create table admins (user_id uuid primary key references auth.users on delete cascade);
alter table admins enable row level security;
create policy "see own row" on admins for select to authenticated using (user_id = (select auth.uid()));

create function is_admin() returns boolean language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()))
$$;

create table company (
  id int primary key default 1 check (id = 1),
  name text not null default '',
  registration_no text not null default '',
  address text not null default ''
);
insert into company default values;

create table employees (
  id uuid primary key default gen_random_uuid(),
  employee_no text not null unique,
  full_name text not null,
  ic_no text not null unique check (ic_no ~ '^\d{12}$'),
  date_of_birth date not null,
  nationality text not null check (nationality in ('citizen', 'pr')),
  join_date date not null,
  resign_date date check (resign_date >= join_date),
  epf_no text not null default '',
  socso_no text not null default '',
  tax_no text not null default '',
  socso_category int not null default 1 check (socso_category in (1, 2)),
  skbbk boolean not null,
  marital_status text not null check (marital_status in ('single', 'married', 'divorced_widowed')),
  spouse_working boolean not null default false,
  children int not null default 0 check (children >= 0),
  bank_name text not null default '',
  bank_account text not null default '',
  -- Pay earlier in the year that was not run in this system (new joiner's TP3, or starting mid-year)
  opening_year int,
  opening_gross bigint not null default 0 check (opening_gross >= 0),
  opening_epf bigint not null default 0 check (opening_epf >= 0),
  opening_pcb bigint not null default 0 check (opening_pcb >= 0),
  opening_zakat bigint not null default 0 check (opening_zakat >= 0),
  created_at timestamptz not null default now()
);

create table salary_history (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees on delete cascade,
  effective_from date not null check (extract(day from effective_from) = 1),
  amount bigint not null check (amount > 0),
  unique (employee_id, effective_from)
);

create table employee_allowances (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references employees on delete cascade,
  name text not null,
  amount bigint not null check (amount > 0)
);
create index on employee_allowances (employee_id);

create table payroll_runs (
  id uuid primary key default gen_random_uuid(),
  month date not null unique check (extract(day from month) = 1),
  status text not null default 'draft' check (status in ('draft', 'finalised')),
  finalised_at timestamptz,
  reopen_log jsonb not null default '[]'
);

create table payslips (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references payroll_runs on delete cascade,
  employee_id uuid not null references employees on delete restrict,
  input jsonb not null default '{}',
  -- Written when the run is finalised, so later edits never change an issued payslip
  result jsonb,
  employee_snapshot jsonb,
  unique (run_id, employee_id)
);
create index on payslips (employee_id);

-- Finalised payroll is read-only.
create function guard_finalised() returns trigger language plpgsql set search_path = '' as $$
declare rid uuid := case when tg_op = 'DELETE' then old.run_id else new.run_id end;
begin
  if exists (select 1 from public.payroll_runs where id = rid and status = 'finalised') then
    raise exception 'This payroll is finalised. Reopen it to make changes.';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger payslips_guard before insert or update or delete on payslips
  for each row execute function guard_finalised();

create function guard_run_delete() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'finalised' then raise exception 'A finalised payroll cannot be deleted.'; end if;
  return old;
end $$;
create trigger runs_guard before delete on payroll_runs for each row execute function guard_run_delete();

-- slips: [{employee_id, result, employee_snapshot}] for every payslip in the run
create function finalise_run(p_run uuid, p_slips jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
declare r public.payroll_runs; n int;
begin
  select * into r from public.payroll_runs where id = p_run for update;
  if r.id is null or r.status <> 'draft' then raise exception 'This payroll is not a draft.'; end if;
  if exists (select 1 from public.payroll_runs where status = 'draft' and month < r.month
             and date_trunc('year', month) = date_trunc('year', r.month)) then
    raise exception 'Finalise the earlier months first. PCB depends on them.';
  end if;
  update public.payslips p set result = s.result, employee_snapshot = s.employee_snapshot
    from jsonb_to_recordset(p_slips) as s(employee_id uuid, result jsonb, employee_snapshot jsonb)
    where p.run_id = p_run and p.employee_id = s.employee_id;
  get diagnostics n = row_count;
  if n = 0 or n <> (select count(*) from public.payslips where run_id = p_run) then
    raise exception 'The employee list changed. Reload and try again.';
  end if;
  update public.payroll_runs set status = 'finalised', finalised_at = now() where id = p_run;
end $$;

create function reopen_run(p_run uuid, p_reason text) returns void
language plpgsql security invoker set search_path = '' as $$
declare r public.payroll_runs;
begin
  select * into r from public.payroll_runs where id = p_run for update;
  if r.id is null or r.status <> 'finalised' then raise exception 'This payroll is not finalised.'; end if;
  if trim(p_reason) = '' then raise exception 'Give a reason for reopening.'; end if;
  if exists (select 1 from public.payroll_runs where status = 'finalised' and month > r.month
             and date_trunc('year', month) = date_trunc('year', r.month)) then
    raise exception 'Reopen the later months first. Their PCB depends on this one.';
  end if;
  update public.payroll_runs set status = 'draft', finalised_at = null,
    reopen_log = reopen_log || jsonb_build_object('at', now(), 'reason', trim(p_reason)) where id = p_run;
end $$;

do $$ declare t text; begin
  foreach t in array array['company','employees','salary_history','employee_allowances','payroll_runs','payslips'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy "admin only" on %I for all to authenticated using ((select is_admin())) with check ((select is_admin()))', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
revoke all on admins from anon, authenticated;
grant select on admins to authenticated;
revoke execute on function finalise_run, reopen_run, is_admin from public, anon;
grant execute on function finalise_run, reopen_run, is_admin to authenticated;
