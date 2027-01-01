import { loadRun } from "@/lib/data";

// Text starting with = + - @ would run as a formula in Excel.
const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
const n = (sen: number) => (sen / 100).toFixed(2);

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const data = await loadRun((await params).id);
  if (!data) return new Response("Not found", { status: 404 });
  const head = ["Employee no", "Name", "Gross", "EPF employee", "SOCSO employee", "SKBBK", "EIS employee", "PCB", "CP38", "Zakat",
    "Total deductions", "Net pay", "EPF employer", "SOCSO employer", "EIS employer", "Employer cost"];
  const rows = data.slips.map(({ who, result: r }) => [cell(who.employee_no), cell(who.full_name),
    ...[r.gross, r.epfEmployee, r.socsoEmployee, r.skbbk, r.eisEmployee, r.pcb, r.cp38, r.zakat, r.totalDeductions, r.net,
      r.epfEmployer, r.socsoEmployer, r.eisEmployer, r.employerCost].map(n)].join(","));
  return new Response("\uFEFF" + [head.join(","), ...rows].join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payroll-${data.run.month.slice(0, 7)}${data.run.status === "draft" ? "-draft" : ""}.csv"`,
    },
  });
}
