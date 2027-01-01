# syshr

Simple Malaysian payroll: employees, monthly payroll, statutory contributions (EPF, SOCSO, SKBBK, EIS, PCB) and payslips. See [the spec](docs/spec.md).

EPF, SOCSO, SKBBK, EIS and PCB follow the official documents, PCB for 2026 and 2027 (see `tests/official`). Before relying on it, compare one real past month with your old payslips. LHDN has not verified this software for PCB, so confirm any PCB above zero with their calculator.

## Run on your computer

Needs Node 22 and Docker.

```
npm install
npx supabase start          # prints the local URL and publishable key
cp .env.example .env.local  # fill in those two values
npm run dev                 # http://localhost:3000
```

## Create the login

Sign-up is off. In Supabase, add a user under Authentication, then run this in the SQL editor:

```sql
insert into admins select id from auth.users where email = 'boss@example.com';
```

On a hosted project also turn off "Allow new users to sign up". A user who is not in `admins` cannot see or change anything.

## Put it online (Vercel)

Import this repository in Vercel and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from the Supabase project. `vercel.json` runs it in Singapore, next to the database.

## Where things are

- `src/lib/payroll/tables.ts`: statutory rates. Update these when rates change. PCB needs a new entry each year.
- `src/lib/payroll/engine.ts`: payslip calculation. `pcb.ts`: the LHDN formula.
- `supabase/migrations`: database and access rules.

Checks: `npm test`, `npm run typecheck`, `npm run build`.
