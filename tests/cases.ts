type Month = { month: string; kwh: number; days?: (number | null)[] };
export type Payload = { months: Month[] };

const round = (value: number) => Math.round(value * 10) / 10;

/**
 * Plausible history of a grid-tied home station in the northern hemisphere: a seasonal curve multiplied by
 * the weather of the day. The weather is a fixed formula, so every run draws the same bars.
 */
export function history(first: string, last: string, peak = 32, change: (date: string, kwh: number) => number | null = (_, kwh) => kwh): Payload {
  const months: Month[] = [];
  for (let time = Date.parse(`${first}-01`), index = 0; new Date(time).toISOString().slice(0, 7) <= last; time += 864e5, index++) {
    const date = new Date(time).toISOString().slice(0, 10);
    const yearStart = Date.parse(`${date.slice(0, 4)}-01-01`);
    const season = .55 - .45 * Math.cos((time - yearStart) / 864e5 / 365 * 2 * Math.PI + .17);
    const weather = .25 + .75 * Math.abs(Math.sin(index * 1.7) * Math.cos(index * .37));
    const value = change(date, round(peak * season * weather));
    let month = months.at(-1);
    if (month?.month !== date.slice(0, 7)) months.push(month = { month: date.slice(0, 7), kwh: 0, days: [] });
    month.days!.push(value);
    month.kwh = round(month.kwh + (value ?? 0));
  }
  return { months };
}

/** The same history whose last month has data only up to the given day. */
const until = (day: number, { months }: Payload): Payload => {
  const { month, days } = months.at(-1)!;
  const known = days!.slice(0, day);
  return { months: months.with(-1, { month, kwh: round(known.reduce<number>((sum, kwh) => sum + (kwh ?? 0), 0)), days: known }) };
};

const withoutDays = ({ months }: Payload): Payload => ({ months: months.map(({ month, kwh }) => ({ month, kwh })) });

export const cases: Record<string, Payload> = {
  'first complete month': history('2026-09', '2026-09'),
  'first autumn': history('2026-09', '2026-11'),
  'months without daily values': withoutDays(history('2026-09', '2026-11')),
  'a full calendar year': history('2027-01', '2027-12'),
  'thirteen months': history('2026-09', '2027-09'),
  'several years': history('2026-09', '2030-02'),
  'several years without daily values': withoutDays(history('2026-09', '2030-02')),
  'leap February': history('2028-01', '2028-02'),
  'sensor outage': history('2026-09', '2026-11', 32, (date, kwh) => /^2026-11-(?:0[1-9]|1\d|30)$/.test(date) ? null : kwh),
  'month missing from the history': (({ months }) => ({ months: months.toSpliced(2, 1) }))(history('2026-08', '2026-11')),
  'snow covers the panels for a month': history('2026-11', '2027-01', 32, (date, kwh) => date.startsWith('2027-01') ? 0 : kwh),
  'first month after a month of snow': history('2026-11', '2027-02', 32, (date, kwh) => date.startsWith('2027-01') ? 0 : kwh),
  'one sunny day among dark ones': history('2026-10', '2026-11', 32, (date, kwh) => date === '2026-11-18' ? 41.7 : round(kwh / 30)),
  'balcony panel': history('2026-05', '2026-11', 1.4),
  'unfinished month': until(25, history('2026-09', '2026-12')),
  'first day of a month': until(1, history('2026-09', '2027-01')),
  'only an unfinished month': until(9, history('2026-09', '2026-09')),
  'unfinished month after several years': until(28, history('2026-09', '2030-09')),
  'farm': history('2025-01', '2027-07', 5200),
};
