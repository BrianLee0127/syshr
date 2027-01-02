-- For LHDN's Form E and C.P.8D.
alter table company add column employer_tin text not null default '' check (employer_tin ~ '^(\d{10})?$');
alter table employees
  -- 1 management, 2 permanent, 3 contract, 4 part time, 5 intern, 6 other
  add column job_status int not null default 2 check (job_status between 1 and 6),
  -- Retirement or end of contract. Empty: the 60th birthday
  add column contract_end date,
  -- Actual number of children, when it differs from "children", which counts some as 4 for tax
  add column children_count int check (children_count between 0 and 30);
