import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { parseSolarOutput } from '../src/data.ts';
import { cases } from './cases.ts';

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const november: (number | null)[] = Array.from({ length: 30 }, (_, index) => index === 4 ? null : 3.1);

test('complete months are accepted with and without daily values', () => {
  assert.deepEqual(parseSolarOutput({ months: [{ month: '2026-10', kwh: 240 }, { month: '2026-11', kwh: 96.1, days: november }] }), [
    { start: utc('2026-10-01'), end: utc('2026-10-31'), kwh: 240 },
    { start: utc('2026-11-01'), end: utc('2026-11-30'), kwh: 96.1, days: november },
  ]);
  assert.deepEqual(parseSolarOutput({ months: [{ month: '2026-11', kwh: 1, days: null }] }), parseSolarOutput({ months: [{ month: '2026-11', kwh: 1 }] }));
  assert.deepEqual(parseSolarOutput({ months: [] }), []);
});

test('the last month may stop at the last day with data', () => {
  const [, december] = parseSolarOutput({ months: [{ month: '2026-11', kwh: 42 }, { month: '2026-12', kwh: 7, days: [3, null, 4] }] });
  assert.deepEqual(december, { start: utc('2026-12-01'), end: utc('2026-12-03'), kwh: 7, partial: true, days: [3, null, 4, ...Array(28).fill(null)] });
});

test('the error names what is wrong', () => {
  const month = { month: '2026-11', kwh: 42 };
  const wrong: [unknown, string][] = [
    ...[null, [], '42', {}, { months: null }].map((data): [unknown, string] => [data, 'months']),
    ...([
      [null, 'month: undefined'], [{ ...month, month: '2026-13' }, 'month: 2026-13'], [{ ...month, month: '2026-9' }, 'month: 2026-9'],
      ...['42', -1, null, 1e308].map((kwh) => [{ ...month, kwh }, 'kwh: 2026-11']),
      ...[[], '42', {}, [...november, 1], november.with(0, 1e308), november.with(0, -1)].map((days) => [{ ...month, days }, 'days: 2026-11']),
    ] as [unknown, string][]).map(([item, text]): [unknown, string] => [{ months: [item] }, text]),
    [{ months: [{ ...month, days: [1] }, { month: '2026-12', kwh: 1 }] }, 'days: 2026-11'],
    [{ months: [month, month] }, 'order: 2026-11'],
    [{ months: [month, { month: '2026-10', kwh: 1 }] }, 'order: 2026-10'],
  ];
  for (const [data, text] of wrong) assert.throws(() => parseSolarOutput(data), { message: `solar-output: wrong ${text}` });
});

test('fields added by a later sender are ignored', () => {
  const month = { month: '2026-11', kwh: 42 };
  assert.deepEqual(parseSolarOutput({ version: 2, months: [{ ...month, peak: 3 }] }), parseSolarOutput({ months: [month] }));
});

test('every display case is valid data', () => {
  for (const [name, data] of Object.entries(cases)) assert.equal(parseSolarOutput(data).length, data.months.length, name);
});

const file = (path: string) => readFile(new URL(`../${path}`, import.meta.url));

test('the example and the hash in the README match the files', async () => {
  assert.equal(parseSolarOutput(JSON.parse(`${await file('examples/solar.json')}`)).length, 12);
  const hash = createHash('sha384').update(await file('dist/solar-output.js')).digest('base64');
  assert.ok(`${await file('README.md')}`.includes(`integrity="sha384-${hash}"`), `put sha384-${hash} into the README`);
});
