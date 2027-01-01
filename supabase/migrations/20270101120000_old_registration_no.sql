-- SSM's old format, such as 1234567-A. registration_no holds the new 12-digit number.
alter table company add column old_registration_no text not null default '';

-- Employee numbers are no longer used. Numbers already keyed in are kept.
alter table employees alter column employee_no drop not null;
