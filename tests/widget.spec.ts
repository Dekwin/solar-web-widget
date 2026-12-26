import { readFile } from 'node:fs/promises';
import { stripTypeScriptTypes } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { solarTexts } from '../src/texts.ts';
import { cases, history, type Payload } from './cases.ts';

const origin = 'http://widget.test';

/** Serves the module's sources to an empty page, so the tests need neither a site nor a build. */
async function open(page: Page, data: Payload | string, { lang = 'ru', now = '', status = 200, silent = false, width = 740, fontSize = '100%', attributes = 'label="Крыша дачи" note="Примечание"', reading, waitForData }: {
  lang?: string; now?: string; status?: number; silent?: boolean; width?: number; fontSize?: string; attributes?: string;
  reading?: boolean; waitForData?: Promise<void>;
} = {}) {
  // Without a fixed clock the cases would turn stale one by one.
  const month = typeof data === 'string' ? undefined : data.months.at(-1)?.month;
  const next = new Date(`${month ?? '2026-11'}-10T12:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  await page.clock.setFixedTime(now || next);
  await page.route(`${origin}/**`, async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/solar.json') {
      if (silent) return;
      await waitForData;
      return route.fulfill({ status, contentType: 'application/json', body: typeof data === 'string' ? data : JSON.stringify(data) });
    }
    if (pathname === '/page.css') {
      // One common font: the default one differs between systems, and some are too wide for a phone with the text at 200%.
      const layout = reading ? `${await readFile(new URL('../src/page.css', import.meta.url), 'utf8')}
        #reading { min-height: 200vh; margin-top: 48px; scroll-margin-top: 24px; }` : '';
      return route.fulfill({ contentType: 'text/css', body: `html { font-size: ${fontSize}; --font-sans: Arial, sans-serif } ${layout}` });
    }
    if (pathname.endsWith('.ts')) {
      const source = await readFile(new URL(`../src${pathname}`, import.meta.url), 'utf8');
      return route.fulfill({ contentType: 'text/javascript', body: stripTypeScriptTypes(source) });
    }
    return route.fulfill({
      contentType: 'text/html',
      headers: { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'" },
      body: `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>Test</title><meta name="viewport" content="width=device-width">
<link rel="stylesheet" href="/page.css">
<solar-output data-url="/solar.json" ${attributes}><a href="/station/">Моя станция</a><span slot="specs">10 панелей · 5 кВт</span></solar-output>
<script type="module" src="/standalone.ts"></script>
${reading ? '<p id="reading">Text below the widget</p><p>More text</p>' : ''}</html>`,
    });
  });
  // The body keeps its default 8px margins.
  await page.setViewportSize({ width: width + 16, height: 700 });
  await page.goto(reading ? `${origin}/#reading` : origin);
  return page.locator('solar-output');
}

/** Everything a person would call broken: text that is cut off, overlaps or makes no sense, and bars out of scale. */
function problems(page: Page, values: (number | null)[]) {
  return page.locator('solar-output').evaluate((host, values) => {
    const found: string[] = [];
    const root = host.shadowRoot!;
    const card = root.querySelector('.card')!.getBoundingClientRect();
    // The page's own line lives outside the shadow root.
    const text = (selector: string) => [...root.querySelectorAll<HTMLElement>(selector), ...selector.includes('.value') ? host.querySelectorAll<HTMLElement>('[slot]') : []]
      .filter((node) => node.textContent!.trim() && getComputedStyle(node).visibility === 'visible' && node.getClientRects().length)
      .map((node) => {
        const range = document.createRange();
        // The tap area of a link is larger than its text.
        range.selectNodeContents(node.querySelector('a') ?? node);
        return { name: node.textContent!, box: range.getBoundingClientRect() };
      });
    const all = text('.value, p, .message, dt, dd, button, .amount, .tick, .mark');
    for (const { name, box } of all) {
      if (/NaN|undefined|Infinity|null/.test(name)) found.push(`meaningless text: ${name}`);
      if (box.left < card.left || box.right > card.right || box.top < card.top || box.bottom > card.bottom) found.push(`outside the card: ${name}`);
    }
    for (const group of ['.message, .detail, .name', '.amount', '.mark', '.tick', 'dt, dd', '.name, .value, .date, .detail, .views button', '.tick, .bar']) {
      const items = group === '.tick, .bar'
        ? [...text('.tick'), ...[...root.querySelectorAll('.bar')].map((bar) => ({ name: 'bar', box: bar.getBoundingClientRect() }))]
        : text(group);
      items.forEach((a, index) => {
        for (const b of items.slice(index + 1)) {
          if (a.name === 'bar') continue;
          const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
          const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
          // Line boxes of neighbouring lines may touch.
          if (across > 1 && down > 4) found.push(`overlap: ${a.name} / ${b.name}`);
        }
      });
    }
    const chart = root.querySelector('.chart')?.getBoundingClientRect();
    if (!chart) return [...found, ...values.length ? ['no chart'] : []];
    const max = Math.max(...values.map((value) => value ?? 0));
    const heights = [...root.querySelectorAll('.col')].map((column) => column.querySelector('.bar')?.getBoundingClientRect().height);
    if (heights.length !== values.length) found.push(`${heights.length} columns for ${values.length} values`);
    const full = Math.max(...heights.map((height) => height ?? 0));
    if (max && (full < chart.height * .5 || full > chart.height)) found.push(`the highest bar takes ${full} of ${chart.height}`);
    // The scale covers every bar.
    const line = [...root.querySelectorAll('.grid')].at(-1)?.getBoundingClientRect();
    if (line && Math.min(...[...root.querySelectorAll('.bar')].map((bar) => bar.getBoundingClientRect().top)) < line.top - 1) found.push('a bar is higher than the scale');
    values.forEach((value, index) => {
      const height = heights[index];
      if (value === null ? height !== undefined : height === undefined || Math.abs(height - Math.max(2, max && value / max * full)) > 1) {
        found.push(`bar ${index + 1}: ${height}px for ${value}`);
      }
    });
    return found;
  }, values);
}

for (const [name, data] of Object.entries(cases)) {
  test(`looks right: ${name}`, async ({ page }, testInfo) => {
    // The narrowest phone in every language, a usual phone and the two-column layout.
    for (const [lang, width] of [['ru', 288], ['en', 288], ['uk', 288], ['ru', 358], ['en', 740]] as const) {
      const widget = await open(page, data, { lang, width });
      const card = widget.locator('.card');
      await expect(card).toBeVisible();
      const { height } = (await card.boundingBox())!;
      const check = async (view: string, values: (number | null)[]) => {
        const label = `${view} ${lang} ${width}`;
        expect.soft(await problems(page, values), label).toEqual([]);
        expect.soft((await card.boundingBox())!.height, `${label}: the card keeps its height`).toBeCloseTo(height, 0);
      };
      const shoot = async (view: string) => testInfo.attach(`${view} ${lang} ${width}`, { body: await card.screenshot(), contentType: 'image/png' });
      const earlier = widget.locator('[data-step="-1"]');
      const withDays = data.months.filter(({ days }) => days?.some((value) => value !== null));
      if (withDays.length) {
        const { month, days } = withDays.at(-1)!;
        // An unfinished month keeps empty places for the days to come.
        const length = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
        await check('days', Array.from({ length }, (_, index) => days![index] ?? null));
        await shoot('days');
        await widget.locator('[data-view=months]').click();
      }
      await shoot('months');
      for (let end = data.months.length; end > 0; end -= 12) {
        await check(`months before ${end}`, data.months.slice(Math.max(0, end - 12), end).map(({ kwh }) => kwh));
        // From the first bar, the arrow leads to the previous year.
        await widget.locator('.chart').press('Home');
        if (end > 12) await earlier.click();
        else await expect(earlier).toBeDisabled();
      }
    }
  });
}

test('opens on the latest complete month and follows mouse, keys and buttons', async ({ page }) => {
  const days = Array.from({ length: 30 }, (_, index) => index === 11 ? 9.3 : index === 12 ? null : 3.1);
  const months = [{ month: '2026-10', kwh: 240 }, { month: '2026-11', kwh: 96.1, days }];
  const widget = await open(page, { months });
  const chart = widget.getByRole('slider', { name: 'Выработка, кВт·ч' });
  const selected = (text: string) => expect(chart).toHaveAttribute('aria-valuetext', text);
  await selected('ноябрь 2026: 96,1 кВт·ч');
  await expect(widget).toContainText('На 60\u00a0% меньше, чем месяцем ранее');
  await expect(widget).toContainText('9,3 кВт·ч, 12 ноября');
  await expect(widget).toContainText('Всего с октября 2026');
  await expect(widget.locator('.caption')).toHaveText('кВт·ч за день');
  await expect(widget.locator('.tick')).toHaveText(['4', '8', '12']);
  await expect(widget.locator('.mark').last()).toHaveText('30 нояб');

  const day = (index: number) => widget.locator('.col').nth(index);
  await day(0).hover();
  await selected('1 ноября: 3,1 кВт·ч');
  await page.mouse.move(0, 0);
  await selected('ноябрь 2026: 96,1 кВт·ч');
  await day(11).click();
  await page.mouse.move(0, 0);
  await selected('12 ноября: 9,3 кВт·ч');
  // A day without a reading says so, unlike a day with zero output.
  await chart.press('ArrowRight');
  await selected('13 ноября: Нет данных');
  await expect(widget.locator('.value')).toHaveText('Нет данных');
  await chart.press('ArrowRight');
  await selected('14 ноября: 3,1 кВт·ч');
  await chart.press('Home');
  await selected('ноябрь 2026: 96,1 кВт·ч');
  await expect(widget.getByRole('button', { name: 'Предыдущий месяц' })).toBeDisabled();

  await widget.getByRole('button', { name: 'Месяцы' }).click();
  await selected('ноябрь 2026: 96,1 кВт·ч');
  await widget.getByRole('button', { name: 'Предыдущий месяц' }).click();
  await selected('октябрь 2026: 240,0 кВт·ч');
  await expect(widget.getByRole('button', { name: 'Предыдущий месяц' })).toBeDisabled();
  await chart.press('End');
  await selected('ноябрь 2026: 96,1 кВт·ч');
  await expect(widget).toContainText('В среднем 3,2 кВт·ч в день');
  await expect(widget.getByRole('button', { name: 'Следующий месяц' })).toBeDisabled();
});

test('names an unfinished month by its days and does not compare it with a whole one', async ({ page }) => {
  const { months } = cases['unfinished month'];
  const data = { months: months.with(-1, { ...months.at(-1)!, kwh: 50 }) };
  for (const [lang, period, average] of [
    // Browsers put different dashes and spaces into a range of dates.
    ['ru', /1\s?[–—]\s?25 декабря$/, 'В среднем 2,0 кВт·ч в день'],
    ['en', /December 1\s?[–—]\s?25$/, '2.0 kWh per day on average'],
    ['uk', /1\s?[–—]\s?25 грудня$/, 'У середньому 2,0 кВт·год на день'],
  ] as const) {
    const widget = await open(page, data, { lang });
    const chart = widget.getByRole('slider');
    await expect(widget.locator('.date')).toHaveText(period);
    await expect(widget.locator('.detail')).toHaveText(average);
    await expect(widget.locator('.partial')).toHaveCount(0);
    // The empty places of the days to come cannot be chosen.
    await widget.locator('.col').last().click();
    await expect(widget.locator('.date')).toHaveText(period);
    await chart.press('End');
    await expect(widget.locator('.date')).toHaveText(/^(25 |December 25$)/);
    await chart.press('ArrowRight');
    await expect(widget.locator('.date')).toHaveText(/^(25 |December 25$)/);
    await widget.locator('[data-view=months]').click();
    await expect(widget.locator('.date')).toHaveText(period);
    await expect(widget.locator('.detail')).toHaveText(average);
    await expect(widget.locator('.col').last().locator('.partial')).toHaveCount(1);
    await expect(widget.locator('.partial')).toHaveCount(1);
    await page.unrouteAll();
    await expect((await open(page, data, { lang, attributes: 'variant="compact"' })).locator('small').last()).toHaveText(period);
    await page.unrouteAll();
  }
});

test('compares a month with the one before in plain words', async ({ page }) => {
  const days = Array(30).fill(3);
  for (const [lang, previous, text] of [
    ['ru', 100, 'На 10\u00a0% меньше, чем месяцем ранее'],
    ['ru', 60, 'На 50\u00a0% больше, чем месяцем ранее'],
    ['ru', 90.1, 'Почти как месяцем ранее'],
    // Nothing can be compared with zero.
    ['ru', 0, 'В среднем 3,0 кВт·ч в день'],
    ['en', 100, '10% less than the month before'],
    ['uk', 60, 'На 50% більше, ніж місяцем раніше'],
  ] as const) {
    const widget = await open(page, { months: [{ month: '2026-10', kwh: previous }, { month: '2026-11', kwh: 90, days }] }, { lang });
    await expect(widget.locator('.detail')).toHaveText(text);
    await page.unrouteAll();
  }
});

test('nothing moves when another day, month or view is chosen', async ({ page }) => {
  // Short and long numbers and names, a missing day, and all kinds of the line under the date.
  const months = [
    { month: '2026-09', kwh: 1200, days: Array(30).fill(40) },
    { month: '2026-10', kwh: 9.3, days: Array.from({ length: 31 }, (_, index) => index ? .3 : null) },
    { month: '2026-11', kwh: 9.3, days: Array(30).fill(.31) },
    { month: '2026-12', kwh: 325, days: Array(25).fill(13) },
  ];
  for (const [lang, width] of [['ru', 288], ['en', 288], ['uk', 288], ['ru', 358], ['en', 358], ['uk', 358], ['ru', 740], ['uk', 740]] as const) {
    const widget = await open(page, { months }, { lang, width });
    const chart = widget.getByRole('slider');
    const places = () => widget.evaluate((host) => ['.card', 'slot', '.label', '.value', '.nav', '[data-step="1"]', '.views', '[data-view=months]', '[data-view=days]', '.detail', '.chart', '.facts']
      .map((selector) => {
        const { x, y, width, height } = host.shadowRoot!.querySelector(selector)!.getBoundingClientRect();
        // The texts themselves may be longer or shorter.
        return `${selector} ${[x, y, ['.value', '.detail'].includes(selector) ? 0 : width, height].map((size) => size.toFixed(1))}`;
      }));
    const before = await places();
    const same = async (step: string) => expect.soft(await places(), `${step} ${lang} ${width}`).toEqual(before);
    for (const step of ['December', 'November', 'October', 'September']) {
      await chart.press('Home');
      await same(step);
      await chart.press('ArrowRight');
      await same(`day of ${step}`);
      if (step !== 'September') await widget.locator('[data-step="-1"]').click();
    }
    await widget.locator('[data-view=months]').click();
    await same('months');
    await chart.press('End');
    await same('last month');
    await page.unrouteAll();
  }
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`only late numbers of the compact card fade in, motion: ${reducedMotion}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    // The browser's own paint time varies from run to run, so the test sets how long the page has been visible.
    for (const visible of [undefined, 20, 400]) {
      await page.addInitScript((time) => {
        performance.getEntriesByName = () => time === undefined ? [] : [{ startTime: performance.now() - time } as PerformanceEntry];
      }, visible);
      const widget = await open(page, cases['first autumn'], { attributes: 'variant="compact"' });
      await expect(widget.locator('.total')).toBeVisible();
      const animated = await widget.evaluate((host) => [...host.shadowRoot!.querySelectorAll('*')]
        .filter((node) => getComputedStyle(node).animationName !== 'none').map((node) => node.className || node.localName));
      expect(animated, `${visible}`).toEqual(visible === 400 && reducedMotion === 'no-preference' ? ['total', 'small'] : []);
      await page.unrouteAll();
    }
  });
}

test('hovering looks weaker than the selected button', async ({ page }) => {
  const widget = await open(page, cases['first autumn']);
  const color = (selector: string) => widget.locator(selector).evaluate((node) => getComputedStyle(node).backgroundColor);
  const [selected, plain] = [await color('[data-view=days]'), await color('[data-view=months]')];
  await widget.locator('[data-view=months]').hover();
  expect([selected, plain]).not.toContain(await color('[data-view=months]'));
  await widget.locator('[data-view=days]').hover();
  expect(await color('[data-view=days]')).toBe(selected);
  await widget.locator('[data-step="1"]').hover({ force: true });
  expect(await color('[data-step="1"]')).toBe(plain);
});

test.describe('touch', () => {
  test.use({ hasTouch: true });

  test('a tap selects a day, a second one clears it', async ({ page }) => {
    const widget = await open(page, cases['unfinished month'], { width: 358 });
    const chart = widget.getByRole('slider');
    const back = widget.getByRole('button', { name: 'Показать весь месяц' });
    const day = widget.locator('.col').nth(4);
    await day.tap();
    await expect(chart).toHaveAttribute('aria-valuetext', /^5 декабря/);
    await day.tap();
    await expect(chart).toHaveAttribute('aria-valuetext', /^1\s?[–—]\s?\d+ декабря/);
    await day.tap();
    await back.tap();
    await expect(chart).toHaveAttribute('aria-valuetext', /^1\s?[–—]\s?\d+ декабря/);
    await expect(back).toHaveCount(0);
  });
});

test('a selected day has a visible way back to the whole month', async ({ page }) => {
  const days = Array.from({ length: 25 }, (_, index) => index + 1);
  const data = { months: [{ month: '2026-12', kwh: 325, days }] };
  for (const width of [288, 358, 740]) {
    const widget = await open(page, data, { width });
    const card = widget.locator('.card');
    const chart = widget.getByRole('slider');
    const back = widget.getByRole('button', { name: 'Показать весь месяц' });
    const day = widget.locator('.col').nth(4);
    const chosen = (text: RegExp) => expect(chart).toHaveAttribute('aria-valuetext', text);
    const { height } = (await card.boundingBox())!;

    // A preview under the mouse ends by itself and needs no button.
    await day.hover();
    await chosen(/^5 декабря/);
    await expect(back).toHaveCount(0);
    await day.click();
    await expect(back).toBeVisible();
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(24);
    expect((await card.boundingBox())!.height).toBeCloseTo(height, 0);
    expect(await problems(page, [...days, ...Array(6).fill(null)])).toEqual([]);
    await back.click();
    await chosen(/^1\s?[–—]\s?25 декабря/);
    await expect(back).toHaveCount(0);

    // The same day again, the empty part of the chart, the pressed view button and Escape do the same.
    const clear = [() => day.click(), () => widget.locator('.col').last().click(), () => widget.locator('[data-view=days]').click(), () => chart.press('Escape')];
    for (const action of clear) {
      await day.click();
      await page.mouse.move(0, 0);
      await chosen(/^5 декабря/);
      await action();
      await page.mouse.move(0, 0);
      await chosen(/^1\s?[–—]\s?25 декабря/);
    }

    // The button goes away after use, so the focus moves to the chart.
    await chart.press('End');
    await back.press('Enter');
    await expect(chart).toBeFocused();
    await chosen(/^1\s?[–—]\s?25 декабря/);
    await page.unrouteAll();
  }
});

test('pages a long history by twelve months and names the years', async ({ page }) => {
  const widget = await open(page, history('2026-09', '2030-02'));
  const chart = widget.getByRole('slider');
  const caption = widget.locator('.caption');
  const earlier = widget.getByRole('button', { name: 'Предыдущий месяц' });
  const later = widget.getByRole('button', { name: 'Следующий месяц' });
  await expect(widget.locator('.facts')).toContainText(/Рекорд за день.* \d+ июня 20\d\d/);
  await widget.getByRole('button', { name: 'Месяцы' }).click();
  await expect(caption).toHaveText('кВт·ч за месяц, 2029–2030');
  await expect(later).toBeDisabled();
  await chart.press('Home');
  await earlier.click();
  await expect(chart).toHaveAttribute('aria-valuetext', /^февраль 2029/);
  await expect(caption).toHaveText('кВт·ч за месяц, 2028–2029');
  // The days open for the month chosen on an older page, and the way back returns to that page.
  await chart.press('Home');
  await expect(chart).toHaveAttribute('aria-valuetext', /^март 2028/);
  await widget.getByRole('button', { name: 'Дни' }).click();
  await expect(chart).toHaveAttribute('aria-valuetext', /^март 2028/);
  await later.click();
  await expect(chart).toHaveAttribute('aria-valuetext', /^апрель 2028/);
  await chart.press('ArrowRight');
  await expect(chart).toHaveAttribute('aria-valuetext', /^1 апреля 2028/);
  await widget.getByRole('button', { name: 'Месяцы' }).click();
  await expect(caption).toHaveText('кВт·ч за месяц, 2028–2029');
  await expect(chart).toHaveAttribute('aria-valuetext', /^апрель 2028/);
});

test('stays readable with the browser text enlarged', async ({ page }) => {
  const data = cases['several years'];
  for (const fontSize of ['150%', '200%']) {
    const widget = await open(page, data, { width: 358, fontSize });
    expect.soft(await problems(page, data.months.at(-1)!.days!), fontSize).toEqual([]);
    const buttons = () => widget.locator('.views button').evaluateAll((all) => all.map((button) => button.getBoundingClientRect().width));
    const before = await buttons();
    await widget.locator('[data-view=months]').click();
    expect.soft(await buttons(), `${fontSize}: the buttons keep their size`).toEqual(before);
    expect.soft(await problems(page, data.months.slice(-12).map(({ kwh }) => kwh)), fontSize).toEqual([]);
    await page.unrouteAll();
  }
});

for (const timezoneId of ['Pacific/Auckland', 'America/Los_Angeles']) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });

    test('a visitor sees the dates of the station', async ({ page }) => {
      const widget = await open(page, history('2026-09', '2026-12'));
      const chart = widget.getByRole('slider');
      await expect(chart).toHaveAttribute('aria-valuetext', /^декабрь 2026/);
      await expect(widget.locator('.mark').last()).toHaveText('31 дек');
      await chart.press('End');
      await expect(chart).toHaveAttribute('aria-valuetext', /^31 декабря/);
    });
  });
}

test('speaks the language of the page or of the element', async ({ page }) => {
  for (const [lang, attributes, text] of [
    ['uk', '', 'Рекорд за день: листопад 2026, кВт·год за день'],
    ['en-US', '', 'Daily record: November 2026, kWh per day'],
    // An unknown language falls back to English as a whole, with its dates.
    ['de', '', 'Daily record: November 2026, kWh per day'],
    ['', '', 'Daily record: November 2026, kWh per day'],
    ['en', 'lang="ru"', 'Рекорд за день: ноябрь 2026, кВт·ч за день'],
    // The page may bring its own language.
    ['de', `data-texts='${JSON.stringify({ ...solarTexts.en, unit: 'kWh', daily: 'pro Tag', bestDay: 'Tagesrekord' })}'`, 'Tagesrekord: November 2026, kWh pro Tag'],
  ]) {
    const widget = await open(page, cases['first autumn'], { lang, attributes });
    const [record, period, caption] = text.split(/: |, /);
    await expect(widget.locator('dt').first()).toHaveText(record);
    await expect(widget.locator('.date')).toHaveText(period);
    await expect(widget.locator('.caption')).toHaveText(caption);
    await page.unrouteAll();
  }
});

test('the narrowest phone keeps the record with its value and leaves out the total', async ({ page }) => {
  const facts = (await open(page, cases['first autumn'], { width: 288 })).locator('.facts > div');
  await expect(facts.first().locator('dd')).toBeVisible();
  await expect(facts.last()).toBeHidden();
});

test('opens on the newest month even if only older ones have days', async ({ page }) => {
  const { months } = cases['first autumn'];
  const widget = await open(page, { months: months.map((month, index) => index === 2 ? { month: month.month, kwh: month.kwh } : month) }, { lang: 'en' });
  await expect(widget.locator('.date')).toHaveText('November 2026');
  await expect(widget.locator('.caption')).toHaveText('kWh per month');
  await widget.locator('[data-view=days]').click();
  await expect(widget.locator('.date')).toHaveText('October 2026');
});

test('tells the owner of the site in the console what is wrong', async ({ page }) => {
  // Recorded in the page: browsers format console messages differently and add their own.
  await page.addInitScript(() => {
    console.error = (error) => { document.documentElement.dataset.error = `${error}`; };
  });
  const widget = await open(page, '{"months":[{"month":"2026-11","kwh":"98"}]}', { lang: 'en' });
  await expect(widget).toContainText('Could not load the station data.');
  await expect(page.locator('html')).toHaveAttribute('data-error', 'Error: solar-output: wrong kwh: 2026-11');
});

test('compares only adjacent months', async ({ page }) => {
  const widget = await open(page, cases['month missing from the history']);
  await expect(widget.locator('.detail')).toContainText('в день');
  await expect(widget.locator('.detail')).not.toContainText('%');
});

test('the title leads to the page chosen by the owner', async ({ page }) => {
  for (const width of [288, 740]) {
    for (const data of [cases['first autumn'], { months: [] }, '{}']) {
      const widget = await open(page, data, { width, attributes: 'label="Крыша дачи" href="/about/"' });
      await expect(widget.locator('.sun')).toBeVisible();
      await expect(widget.locator('.chart, .message').first()).toBeVisible();
      const link = widget.getByRole('link', { name: 'Крыша дачи', exact: true });
      await expect(link).toHaveAttribute('href', '/about/');
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // Nothing may cover the enlarged tap area.
      await link.click({ position: { x: 40, y: 42 }, trial: true });
      await page.unrouteAll();
    }
  }
  await expect((await open(page, cases['first autumn'])).getByRole('link')).toHaveCount(0);
});

test('a long title wraps, and without one the widget names itself', async ({ page }) => {
  const long = 'Солнечная электростанция на крыше дачного дома с аккумулятором и резервным питанием';
  for (const href of ['', 'href="/about/"']) {
    const widget = await open(page, cases['first autumn'], { width: 288, attributes: `label="${long}" ${href}` });
    await expect(widget.locator('.name')).toHaveText(long);
    await expect(widget.locator('.chart')).toBeVisible();
    expect.soft(await problems(page, cases['first autumn'].months.at(-1)!.days!), href).toEqual([]);
    await page.unrouteAll();
  }
  await expect((await open(page, cases['first autumn'], { lang: 'en', attributes: '' })).locator('.name')).toHaveText('Solar power system');
});

test('is hidden until the station is connected', async ({ page }) => {
  for (const attributes of ['', 'variant="compact"']) {
    await expect(await open(page, '', { status: 404, attributes })).toBeHidden();
    await page.unrouteAll();
  }
});

for (const [name, data, status] of [['empty', '{}', 200], ['broken', '{"months":', 200], ['refused', '', 502]] as const) {
  test(`offers to retry after an error: ${name}`, async ({ page }) => {
    const compact = await open(page, data, { status, attributes: 'variant="compact"' });
    await expect(compact.getByRole('link', { name: 'Моя станция', exact: true })).toBeVisible();
    await page.unrouteAll();
    const widget = await open(page, data, { status, width: 288 });
    const retry = widget.getByRole('button', { name: 'Повторить' });
    await expect(widget).toContainText('Не удалось загрузить данные станции.');
    expect(await problems(page, [])).toEqual([]);
    await retry.press('Enter');
    await expect(retry).toBeFocused();
    await page.route(`${origin}/solar.json`, (route) => route.fulfill({ json: cases['first autumn'] }));
    await retry.press('Enter');
    await expect(widget.getByRole('slider')).toBeFocused();
  });
}

test('gives up on a silent server, keeps the title meanwhile and does not move the text being read', async ({ page }) => {
  const widget = await open(page, '', { silent: true, reading: true });
  const text = page.locator('#reading');
  await expect(widget.locator('.name')).toHaveText('Крыша дачи');
  await expect(widget.getByRole('button')).toHaveCount(0);
  const top = (await text.boundingBox())!.y;
  await expect(widget.getByRole('button', { name: 'Повторить' })).toBeVisible({ timeout: 15_000 });
  expect(Math.abs((await text.boundingBox())!.y - top)).toBeLessThan(1);
});

for (const [state, data, status] of [
  ['missing', '', 404],
  ['error', '{}', 200],
  ['early', '{"months":[]}', 200],
] as const) {
  test(`keeps the incoming anchor in place when the card is ${state}`, async ({ page }) => {
    const response = Promise.withResolvers<void>();
    const widget = await open(page, data, { status, reading: true, waitForData: response.promise, attributes: 'href="/station/" tabindex="0"' });
    const text = page.locator('#reading');
    const top = (await text.boundingBox())!.y;
    expect(top).toBeCloseTo(24, 0);
    expect(await widget.evaluate((host) => host.getBoundingClientRect().bottom)).toBeLessThan(0);
    response.resolve();
    if (state === 'missing') {
      await expect(widget).toBeHidden();
      await expect(widget.getByRole('link')).toHaveCount(0);
      await widget.evaluate((host) => (host as HTMLElement).focus());
      await expect(widget).not.toBeFocused();
    } else {
      await expect(widget).toHaveAttribute('data-state', state);
    }
    expect(Math.abs((await text.boundingBox())!.y - top)).toBeLessThan(1);
  });
}
test('explains the first month and stopped updates', async ({ page }) => {
  for (const attributes of ['variant="compact"', 'label="Крыша дачи"']) {
    await page.unrouteAll();
    const widget = await open(page, { months: [] }, { attributes });
    if (attributes.startsWith('variant')) await expect(widget.getByRole('link', { name: 'Моя станция', exact: true })).toBeVisible();
    else await expect(widget).toContainText('Данные накапливаются.');
  }
  const stopped = history('2026-09', '2026-11');
  await page.unrouteAll();
  // November is still the latest complete month on the last day of December.
  let widget = await open(page, stopped, { now: '2026-12-31T23:00:00Z' });
  await expect(widget.locator('.facts')).toBeVisible();
  await expect(widget).not.toContainText('Новые данные временно не поступают.');
  for (const width of [288, 740]) {
    await page.unrouteAll();
    widget = await open(page, stopped, { now: '2027-01-06T12:00:00Z', width });
    await expect(widget).toContainText('Новые данные временно не поступают.');
    expect(await problems(page, stopped.months.at(-1)!.days!)).toEqual([]);
  }
});

test('the compact widget shows the latest month and fits a phone', async ({ page }) => {
  for (const [name, data] of Object.entries(cases)) {
    const widget = await open(page, data, { width: 288, attributes: 'variant="compact"' });
    await expect(widget.getByRole('link', { name: /^Моя станция/ }), name).toHaveAttribute('href', '/station/');
    await expect(widget.locator('.total'), name).toContainText(/\d,\d\s*кВт·ч/);
    expect(await widget.evaluate((host) => host.shadowRoot!.querySelector('.card')!.scrollWidth - host.clientWidth), name).toBeLessThanOrEqual(0);
    await page.unrouteAll();
  }
});
