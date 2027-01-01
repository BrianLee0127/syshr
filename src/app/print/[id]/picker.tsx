"use client";
import { useRouter } from "next/navigation";

/** Choose whose payslip to show. Only the payslips on the page are printed. */
export function Picker({ run, only, employer, people }: { run: string; only?: string; employer: boolean; people: { id: string; name: string }[] }) {
  const router = useRouter();
  return (
    <label className="picker noprint">Employee
      <select value={only ?? ""} onChange={(e) => router.push(printUrl(run, e.target.value, employer))}>
        <option value="">All employees ({people.length})</option>
        {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </label>
  );
}

const printUrl = (run: string, only: string, employer: boolean) => {
  const q = new URLSearchParams({ ...(only && { only }), ...(!employer && { employer: "no" }) }).toString();
  return `/print/${run}${q && `?${q}`}`;
};
