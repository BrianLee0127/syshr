"use client";
import { useState } from "react";
import { Icon } from "./icons";

/** Password box with a show/hide button. */
export function PasswordInput({ name, label, autoComplete, minLength, icon }: { name: string; label: string; autoComplete: string; minLength?: number; icon?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className={icon ? "box with-icon" : "box"}>
        {icon && <Icon name="lock" />}
        <input id={name} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} minLength={minLength} required />
        <button type="button" className="peek" onClick={() => setShow(!show)} aria-label={`${show ? "Hide" : "Show"} ${label.toLowerCase()}`}><Icon name={show ? "eyeOff" : "eye"} /></button>
      </div>
    </div>
  );
}
