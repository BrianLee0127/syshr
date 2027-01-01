"use client";
import { useRouter } from "next/navigation";
import { printUrl, type View } from "./url";

/** Choose whose payslip to show. Only the payslips on the page are printed. */
export function Picker({ run, view, people }: { run: string; view: View; people: { id: string; name: string }[] }) {
  const router = useRouter();
  return (
    <div className="picker">
      <select aria-label="Employee" value={view.only ?? ""} onChange={(e) => router.push(printUrl(run, { ...view, only: e.target.value }))}>
        <option value="">All employees ({people.length})</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </div>
  );
}
