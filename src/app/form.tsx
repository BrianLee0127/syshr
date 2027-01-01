"use client";
import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";
import type { State } from "./actions";

/** A form that shows the action's message and keeps what was typed when there is an error. `clear` empties it after success. */
export function Form({ action, submit, children, confirm, danger, className, clear }: {
  action: (s: State, f: FormData) => Promise<State>;
  submit: string; children?: ReactNode; confirm?: string; danger?: boolean; className?: string; clear?: boolean;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (clear && state?.ok) form.current?.reset(); }, [clear, state]);
  return (
    <form
      ref={form}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        startTransition(() => run(data));
      }}
    >
      {children}
      <div className="actions">
        <button disabled={pending} className={danger ? "danger" : undefined}>{pending ? "Please wait…" : submit}</button>
        {state?.error && <span role="alert" className="error">{state.error}</span>}
        {state?.ok && !pending && <span role="status" className="ok">{state.ok}</span>}
      </div>
    </form>
  );
}

export function PrintButton() {
  return <button onClick={() => window.print()}>Print or save as PDF</button>;
}
