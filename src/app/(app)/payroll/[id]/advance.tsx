"use client";
import { useState } from "react";

/** Tick box that opens the advance amount and date. Unticked, nothing is sent, so the advance is cleared on saving. */
export function Advance({ slip, amount, date }: { slip: string; amount: string; date: string }) {
  const [on, setOn] = useState(amount !== "");
  return (
    <>
      <label className="tick"><input type="checkbox" name={`advance-${slip}`} checked={on} onChange={(e) => setOn(e.target.checked)} />Advance</label>
      {on && (
        <div className="advance">
          <label>Advance amount (RM)<input name={`advanceAmount-${slip}`} inputMode="decimal" defaultValue={amount} required /></label>
          <label>Date given<input type="date" name={`advanceDate-${slip}`} defaultValue={date} required /></label>
        </div>
      )}
    </>
  );
}
