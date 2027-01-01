import type { ReactNode } from "react";
import { Icon, type IconName } from "../icons";

export const Stat = ({ icon, label, value, note }: { icon: IconName; label: string; value: string; note?: ReactNode }) => (
  <div className={`card stat ${icon}`}><span className="tile"><Icon name={icon} /></span><p>{label}</p><strong>{value}</strong>{note && <small>{note}</small>}</div>
);
export const Pill = ({ tone, children }: { tone: "good" | "wait" | "off"; children: ReactNode }) => <span className={`pill ${tone}`}>{children}</span>;
/** Employee name with initials and employee number, for the first column of a list. */
export const Person = ({ name, no, children }: { name: string; no: string; children: ReactNode }) => (
  <div className="person"><span className="avatar" aria-hidden="true">{name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span><div>{children}<small>{no}</small></div></div>
);
