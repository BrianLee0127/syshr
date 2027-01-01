"use client";
import { useState } from "react";
import type { Bik } from "@/lib/payroll/engine";

/** Tick box that opens the benefit in kind table. Unticked, no rows are sent, so saving clears them. */
export function BikFields({ bik }: { bik: Bik[] }) {
  const [rows, setRows] = useState(bik.map((b, key) => ({ key, from: b.from, amount: (b.amount / 100).toFixed(2) })));
  const add = () => setRows([...rows, { key: Math.max(-1, ...rows.map((r) => r.key)) + 1, from: "", amount: "" }]);
  return (
    <>
      <h2>Benefit in kind (BIK)</h2>
      <label className="tick"><input type="checkbox" checked={rows.length > 0} onChange={(e) => (e.target.checked ? add() : setRows([]))} />This employee has a taxable benefit in kind, such as a company car</label>
      {rows.length > 0 && (
        <div className="bik">
          <p className="soft">Counted for PCB only, never added to the pay. Each amount is used from the month of its effective date until the next line. Key in 0 from the date it stops. LHDN does not carry it into a new year, so add a line every January.</p>
          <table>
            <thead><tr><th>Effective date</th><th>Amount a month (RM)</th><th></th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.key}>
                <td><input type="date" name="bikFrom" aria-label="Effective date" defaultValue={r.from} required /></td>
                <td><input name="bikAmount" aria-label="Amount a month (RM)" inputMode="decimal" defaultValue={r.amount} required /></td>
                <td><button type="button" className="plain" onClick={() => setRows(rows.filter((x) => x.key !== r.key))}>Remove</button></td>
              </tr>
            ))}</tbody>
          </table>
          <button type="button" className="plain" onClick={add}>Add another date</button>
        </div>
      )}
    </>
  );
}
