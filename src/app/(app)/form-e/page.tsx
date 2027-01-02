import { redirect } from "next/navigation";
import { formEYears } from "@/lib/data";

/** The tab opens the latest year that can be filed. */
export default async function FormEHome() {
  const [latest] = await formEYears();
  if (latest) redirect(`/form-e/${latest}`);
  return (
    <>
      <h1>Borang E</h1>
      <div className="card"><p className="soft">Nothing to file yet. The yearly return to LHDN appears here once there is a December payroll, or when the year is over.</p></div>
    </>
  );
}
