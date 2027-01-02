export const rm = (sen: number) =>
  (sen / 100).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** With RM in front, for the payroll pages. */
export const cash = (sen: number) => `RM ${rm(sen)}`;
export const monthName = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-MY", { month: "long", year: "numeric", timeZone: "UTC" });
/** "2027-01-15" to "15 Jan 2027" */
export const dayName = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** New number first, with the old one in brackets, the way SSM writes them. */
export const registration = ({ registration_no: now, old_registration_no: old }: { registration_no: string; old_registration_no?: string }) => (now && old ? `${now} (${old})` : now || old);
export const maskIc = (ic: string) => `••••••-••-${ic.slice(-4)}`;
export const fullIc = (ic: string) => `${ic.slice(0, 6)}-${ic.slice(6, 8)}-${ic.slice(8)}`;

/** Errors the user can fix; the message is shown on the form. */
export class FormError extends Error {}

export const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export function required(f: FormData, k: string, label: string) {
  const v = text(f, k);
  if (!v) throw new FormError(`${label} is required.`);
  return v;
}
/** "1,234.50" to 123450 */
export function money(f: FormData, k: string, label: string) {
  const v = text(f, k).replace(/,/g, "");
  if (!v) return 0;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(v)) throw new FormError(`${label} must be an amount such as 2000 or 2000.50.`);
  const [a, b = ""] = v.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
/** Hours with up to two decimals, or null when left blank */
export function hours(f: FormData, k: string, label: string) {
  const v = text(f, k);
  if (!v) return null;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(v)) throw new FormError(`${label} must be a number such as 39 or 37.5.`);
  return Number(v);
}
export function date(f: FormData, k: string, label: string) {
  const v = required(f, k, label);
  const d = new Date(v + "T00:00:00Z");
  if (!/^\d{4}-\d\d-\d\d$/.test(v) || isNaN(+d) || d.toISOString().slice(0, 10) !== v)
    throw new FormError(`${label} is not a valid date.`);
  return v;
}
/** Month input "YYYY-MM" to "YYYY-MM-01" */
export function month(f: FormData, k: string, label: string) {
  const v = required(f, k, label);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) throw new FormError(`${label} is not a valid month.`);
  return v + "-01";
}
