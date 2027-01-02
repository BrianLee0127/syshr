import { loadFormE } from "@/lib/data";
import { cp8dLine, ready } from "@/lib/payroll/form-e";

export async function GET(_: Request, { params }: { params: Promise<{ year: string }> }) {
  const { year } = await params;
  const data = await loadFormE(year);
  if (!data) return new Response("Not found", { status: 404 });
  const { form, company } = data;
  if (!ready(form, company.employer_tin)) return new Response("Some details are still missing. Go back to the Borang E page.", { status: 409 });
  return new Response(form.rows.map((r) => cp8dLine(r) + "\r\n").join(""), {
    headers: { "content-type": "text/plain; charset=utf-8", "content-disposition": `attachment; filename="P${company.employer_tin}_${year}.txt"`, "cache-control": "no-store" },
  });
}
