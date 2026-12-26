/** `end` is the last day with data; in a `partial` month more days are still to come. */
export interface SolarMonth { start: Date; end: Date; kwh: number; days?: (number | null)[]; partial?: boolean }

// The limit keeps a forged file from breaking the scale and the layout.
const isEnergy = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1e9;

function check(ok: unknown, wrong: string): asserts ok {
  if (!ok) throw Error(`solar-output: wrong ${wrong}`);
}

/** Throws an error that names the wrong field; an empty list means that there is nothing to show yet. */
export function parseSolarOutput(data: unknown): SolarMonth[] {
  const { months } = (data ?? {}) as Record<string, unknown>;
  check(Array.isArray(months), 'months');
  const rows: SolarMonth[] = [];
  let last = '';
  for (const item of months) {
    const { month, kwh, days } = (item ?? {}) as { month: string; kwh: unknown; days: SolarMonth['days'] };
    check(/^\d{4}-(0[1-9]|1[0-2])$/.test(month), `month: ${month}`);
    check(month > last, `order: ${month}`);
    last = month;
    check(isEnergy(kwh), `kwh: ${month}`);
    const start = new Date(month);
    // Months count from zero here, so this is day 0 of the next month: the last day of this one.
    const end = new Date(Date.UTC(...month.split('-') as unknown as [number, number], 0));
    const row: SolarMonth = { start, end, kwh };
    if (days != null) {
      const rest = end.getUTCDate() - days.length;
      check(Array.isArray(days) && days.every((value) => value === null || isEnergy(value))
        // Only the last month may be unfinished: its list ends on the last day with data.
        && (!rest || rest > 0 && days.length && item === months.at(-1)), `days: ${month}`);
      if (rest) {
        row.partial = true;
        end.setUTCDate(days.length);
      }
      // The chart keeps the width of the whole month.
      if (days.some((value) => value !== null)) row.days = [...days, ...Array(rest).fill(null)];
    }
    rows.push(row);
  }
  return rows;
}
