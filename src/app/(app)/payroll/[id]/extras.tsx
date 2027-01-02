"use client";
import { useState } from "react";

/** Tick boxes for an advance and for a PCB amount keyed in by hand. Unticked, nothing is sent, so saving clears it.
 *  Without PCB rates for the year, the PCB amount is always asked for. */
export function Extras({ slip, advance, date, pcb, rates }: { slip: string; advance: string; date: string; pcb: string; rates: boolean }) {
  const [paid, setPaid] = useState(advance !== "");
  const [own, setOwn] = useState(pcb !== "");
  return (
    <>
      <div className="ticks">
        <label className="tick"><input type="checkbox" name={`advance-${slip}`} checked={paid} onChange={(e) => setPaid(e.target.checked)} />Advance</label>
        {rates && <label className="tick"><input type="checkbox" name={`pcbOwn-${slip}`} checked={own} onChange={(e) => setOwn(e.target.checked)} />Key in PCB</label>}
      </div>
      {(own || !rates) && (
        <div className="advance pcb">
          <p>{rates ? "Used instead of the system's PCB, for this month only." : "The system cannot work out PCB for this year yet."} Enter 0 if there is no tax.</p>
          <label>PCB amount (RM)<input name={`pcbAmount-${slip}`} inputMode="decimal" defaultValue={pcb} required={rates} /></label>
        </div>
      )}
      {paid && (
        <div className="advance">
          <label>Advance amount (RM)<input name={`advanceAmount-${slip}`} inputMode="decimal" defaultValue={advance} required /></label>
          <label>Date given<input type="date" name={`advanceDate-${slip}`} defaultValue={date} required /></label>
        </div>
      )}
    </>
  );
}
