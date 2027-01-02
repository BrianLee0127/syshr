export type View = { only?: string; employer: boolean; vertical: boolean };

/** Link to the payslips of a month that keeps every choice made on the page. */
export function printUrl(run: string, { only, employer, vertical }: View) {
  const q = new URLSearchParams({ ...(only && { only }), ...(!employer && { employer: "no" }), ...(!vertical && { layout: "horizontal" }) }).toString();
  return `/print/${run}${q && `?${q}`}`;
}
