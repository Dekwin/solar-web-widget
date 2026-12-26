export interface SolarMonth { start: Date; end: Date; kwh: number; days?: (number | null)[] }

// The limit keeps a forged file from breaking the scale and the layout.
const isEnergy = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 1e9;

function check(ok: unknown, wrong: string): asserts ok {
  if (!ok) throw Error(`solar-output: wrong ${wrong}`);
}

/** Throws an error that names the wrong field; an empty list means that the first month is not complete yet. */
export function parseSolarOutput(data: unknown): SolarMonth[] {
  const { months } = (data ?? {}) as Record<string, unknown>;
  check(Array.isArray(months), 'months');
  const rows: SolarMonth[] = [];
  let last = '';
  for (const item of months) {
    const { month, kwh, days } = (item ?? {}) as { month: string; kwh: unknown; days: unknown };
    check(/^\d{4}-(0[1-9]|1[0-2])$/.test(month), `month: ${month}`);
    check(month > last, `order: ${month}`);
    last = month;
    check(isEnergy(kwh), `kwh: ${month}`);
    const start = new Date(month);
    // Months count from zero here, so this is day 0 of the next month: the last day of this one.
    const end = new Date(Date.UTC(...month.split('-') as unknown as [number, number], 0));
    // A total that grows every day would reveal when the house is empty, so an unfinished month is not shown.
    if (+end > Date.now()) continue;
    const row: SolarMonth = { start, end, kwh };
    if (days != null) {
      check(Array.isArray(days) && days.length === end.getUTCDate() && days.every((value) => value === null || isEnergy(value)), `days: ${month}`);
      if (days.some((value) => value !== null)) row.days = days;
    }
    rows.push(row);
  }
  return rows;
}
