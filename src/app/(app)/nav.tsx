"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "../icons";

const ITEMS: [string, string, IconName, (p: string) => boolean][] = [
  ["/", "Payroll", "payroll", (p) => p === "/" || p.startsWith("/payroll")],
  ["/employees", "Employees", "people", (p) => p.startsWith("/employees")],
  ["/form-e", "Borang E", "form", (p) => p.startsWith("/form-e")],
  ["/settings", "Settings", "settings", (p) => p.startsWith("/settings")],
];
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main">
      {ITEMS.map(([href, label, icon, on]) => <Link key={href} href={href} aria-current={on(path) ? "page" : undefined}><Icon name={icon} />{label}</Link>)}
    </nav>
  );
}
