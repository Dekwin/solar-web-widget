import { parseSolarOutput, type SolarMonth } from './data.ts';
import type { SolarTexts } from './texts.ts';

// The page may set --solar-color and the shared variables below; the fallbacks follow its color-scheme.
const css = `
:host{display:grid;grid-template-columns:minmax(0,1fr);container-type:inline-size;--c-bg:var(--bg,Canvas);--c-text:var(--text,CanvasText);--c-muted:var(--muted,color-mix(in srgb,CanvasText 70%,Canvas));--c-accent:var(--accent,LinkText);--sun:var(--solar-color,light-dark(#dd7000,#f0b429));--edge:light-dark(#f0c592,#8a6a30);--soft:light-dark(#fff8ee,#252a31);--tint:light-dark(#fce2bf,#46402f);color:var(--c-text);font:1rem/1.45 var(--font-sans,system-ui,sans-serif)}
:host([hidden]),[hidden],.facts:empty{display:none!important}
*{box-sizing:border-box;margin:0}
.name,.name a,.views,.row,.nav,.chart,.col,.mark,.axis,.facts,.note,.error{display:flex}
.card{border:1px solid var(--edge);border-radius:var(--radius-md,.5rem);background:var(--soft);padding:1.25rem}
a{color:inherit;text-decoration:none}
.name,.name a{align-items:center;gap:.5rem}
.name,.facts dd,.axis .on,.retry{font-weight:600}
.name a{margin-block:-.75rem;padding-block:.75rem;position:relative}
.name a svg{color:var(--c-accent)}
svg{flex:none;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round}
.sun{color:var(--sun);fill:currentColor}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer;min-height:2.75rem}
.views,.retry{border:1px solid var(--c-muted);border-radius:.5rem}
.row{display:contents;flex-wrap:wrap;width:100%;align-items:baseline;column-gap:.25rem}
.views{white-space:nowrap;order:1}
.views button{display:grid;place-content:center;padding:0 .5rem;font-size:.875rem;border-radius:7px 0 0 7px}
.views button+button{border-radius:0 7px 7px 0}
.views button::after{content:attr(data-name);height:0;overflow:hidden;visibility:hidden;font-weight:600}
.views [aria-pressed=true]{background:var(--tint);font-weight:600}
.summary{display:grid;justify-items:start}
.label{margin-top:.5rem;line-height:1.2}
.value{font-size:2.25rem;font-weight:700;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}
small{font-size:1rem;font-weight:400}
slot{display:block}
.date::first-letter{text-transform:uppercase}
.detail,.note{color:var(--c-muted);font-size:.875rem}
.detail{min-height:1.45em}
.detail button{display:block;min-height:0;margin-bottom:-.5rem;padding:0 0 .5rem;color:var(--c-accent);text-decoration:underline;text-underline-offset:.2em}
.nav{align-items:center;width:100%;margin-inline-start:-.5rem}
.nav .date{flex:0 1 8.5rem;line-height:1.3;text-align:center}
.nav button{flex:none;display:grid;place-items:center;width:2.25rem;padding:0;border-radius:.5rem}
.nav button:disabled{opacity:.35;cursor:default}
.chart{position:relative;align-items:end;height:5rem;cursor:pointer;touch-action:pan-y;-webkit-tap-highlight-color:#0000;user-select:none;-webkit-user-select:none;border-radius:4px}
.col,.mark{flex:1;min-width:0}
.col{position:relative;height:100%;flex-direction:column;align-items:center;justify-content:end;padding-inline:clamp(1px,1cqi,.4rem)}
.amount{visibility:hidden;border-radius:3px;font-size:.875rem;line-height:1.35;white-space:nowrap}
.few .amount,.on .amount{visibility:visible}
.on .amount{z-index:1;padding-inline:.25rem;background:var(--soft);font-weight:600}
.bar{flex:none;width:100%;max-width:2.5rem;min-height:2px;border:1px solid var(--sun);border-radius:3px 3px 0 0;--fill:var(--sun);background:var(--fill);forced-color-adjust:none}
.selected :not(.on)>.bar{--fill:color-mix(in srgb,var(--sun) 50%,var(--c-bg))}
.partial{background:repeating-linear-gradient(135deg,var(--fill) 0 3px,var(--soft) 3px 6px)}
.days .col{padding-inline:1px}
.days .bar{border:0}
.axis{border-top:1px solid var(--edge);padding-top:.25rem}
.mark{justify-content:center;font-size:min(1em,4.6cqi);white-space:nowrap}
.scale,.scale+.axis{padding-inline-start:var(--gutter)}
.grid{position:absolute;inset-inline:0;border-top:1px solid color-mix(in srgb,var(--c-muted) 35%,#0000)}
.caption{margin-bottom:.5rem}
.caption,.tick{line-height:1.2}
.tick{position:absolute;bottom:-.6em;padding-inline-end:.25rem;background:var(--soft)}
.days+.axis :first-child{justify-content:start}
.days+.axis :last-child{justify-content:end}
.axis .on{color:var(--c-text)}
.note svg{margin-top:.125rem}
.facts{gap:.25rem 1.5rem;padding-top:.5rem;border-top:1px solid var(--edge)}
.facts div{flex:auto}
slot,.label,.caption,.tick,.axis,.facts dt,.facts small{color:var(--c-muted);font-size:.875rem}
.compact small{color:var(--c-muted);font-size:.8125rem}
.message{font-size:.875rem}
.error{flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.5rem 1rem}
.retry{padding:0 1rem;background:var(--c-bg)}
.note{gap:.5rem}
.views,.facts,.message,.note{margin-top:.5rem}
@container(width<34rem){.facts{gap:.5rem;margin-top:.25rem}.label,.caption,.tick,.axis,.amount,.facts dt{font-size:.8125rem}.facts small{font-size:.75rem}.full{padding:.75rem 1rem}.summary{margin:.25rem 0 .5rem}.chart{height:4.5rem}}
@container(width<=20.9rem){.facts div+div{display:none}}
@container(20.9rem<width<34rem){.row{display:flex}.value+.row{margin-top:.25rem}.views{margin:0;align-self:center}.label{order:-1;margin:0}.nav{flex:1 1 10rem}.row slot{flex:1;text-align:end}}
@container(width>=34rem){.main,.facts{display:grid;grid-template-columns:16rem minmax(0,1fr);gap:1.5rem}.main{margin-top:.25rem}.facts dd{font-size:1.125rem}.label,.views{margin-top:.75rem}.chart{height:9.5rem}}
.compact{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:.25rem .75rem;padding:.75rem;font-size:.9375rem}
.compact svg{grid-row:1/span 3}
.compact small{grid-column:2}
.compact .sun{width:clamp(1.25rem,30cqi - 4rem,2rem);height:auto}
.compact .go{grid-column:3;color:var(--c-accent)}
.compact .total{grid-column:2;font-weight:700;font-size:1.25rem;line-height:1.2}
@media(prefers-reduced-motion:no-preference){.late .total,.late>small{animation:appear .2s}}
@keyframes appear{from{opacity:0}}
:focus-visible{outline:2px solid var(--c-accent);outline-offset:3px}
@media(hover:hover) and (pointer:fine){.name a:hover{text-decoration:underline}.compact:hover,.retry:hover{background:var(--tint)}.nav button:enabled:hover,.views [aria-pressed=false]:hover{background:color-mix(in srgb,var(--c-text) 8%,#0000)}}`;

const icon = (path: string, name = '', size = 20) =>
  `<svg class="${name}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
const sun = 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M19 5l-1.4 1.4M6.4 17.6 5 19';
const info = 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v5m0-8.5v.01';
const arrow = 'M5 12h14m-6-6 6 6-6 6';
const escape = (text: string | null | undefined) => (text ?? '').replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);

const specs = '<slot name="specs"></slot>';
const dayAndMonth = { day: 'numeric', month: 'long' } as const;
const year = (date: Date) => date.getUTCFullYear();
const element = (className: string, textContent = '') => Object.assign(document.createElement('div'), { className, textContent });

let library: Record<string, SolarTexts>;

class SolarOutput extends HTMLElement {
  #months: SolarMonth[] = [];
  #byDay = false;
  #month = 0;
  /** Position of the selected bar; -1 in the days view stands for the whole month. */
  #index = 0;
  /** Choice to restore when the mouse leaves the chart; set only while hovering. */
  #kept?: number;
  #lang!: string;
  #text!: SolarTexts;

  connectedCallback() {
    if (this.shadowRoot) return;
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    // Unlike a <style> element, a constructed sheet works under a strict Content-Security-Policy.
    this.attachShadow({ mode: 'open' }).adoptedStyleSheets = [sheet];
    const { texts } = this.dataset;
    const lang = this.closest<HTMLElement>('[lang]')?.lang || 'en';
    const known = lang.split('-')[0].toLowerCase();
    // Dates and numbers follow the language of the texts, so a fallback never mixes two languages.
    this.#lang = texts ? lang : Object.hasOwn(library, known) ? known : 'en';
    this.#text = texts ? JSON.parse(texts) : library[this.#lang];
    this.#load();
  }

  async #load(retry = false) {
    const root = this.shadowRoot!;
    const compact = this.matches('[variant=compact]');
    // The page's own link stays in place of the compact card until the data arrives; a failed card stays until the retry ends.
    if (!retry) root.innerHTML = compact ? '<slot></slot>' : this.#card();
    let months: SolarMonth[] | undefined;
    let missing: boolean | undefined;
    try {
      const response = await fetch(this.dataset.url!, { signal: AbortSignal.timeout(1e4) });
      // No file means that the station is not connected yet.
      if (response.status === 404) missing = true;
      else months = parseSolarOutput(await response.json());
    } catch (error) {
      // Visitors see a general message; the owner of the site finds the reason here.
      console.error(error);
    }
    // Keep the space above the reader when removing the card or its chart.
    const { bottom, height } = this.getBoundingClientRect();
    const reserve = bottom <= 0 && (missing || !compact && !months?.length);
    this.style.minHeight = reserve ? `${height}px` : '';
    if (missing) {
      if (reserve) this.style.visibility = 'hidden';
      else this.hidden = true;
    } else if (months?.length) {
      this.#months = months;
      this.dataset.state = 'ready';
      this.#month = this.#index = months.length - 1;
      if (compact) this.#renderCompact(root);
      else this.#renderFull(root);
    } else if (!compact) {
      const { early, error, retry: again } = this.#text;
      // The page drops the height it reserves for the chart in these states.
      this.dataset.state = months ? 'early' : 'error';
      root.innerHTML = this.#card(months ? `${specs}<p class="message">${early}</p>`
        : `<div class="message error">${error}<button class="retry">${again}</button></div>`);
      for (const button of this.#items('.retry')) button.onclick = () => this.#load(true);
    }
    // Replacing the card drops the focus of the button that was pressed.
    if (retry) root.querySelector<HTMLElement>('.chart,.retry')?.focus();
  }

  #card(content = '') {
    const label = escape(this.getAttribute('label') ?? this.#text.name);
    const href = escape(this.getAttribute('href'));
    const title = href ? `<a href="${href}">${label}${icon(arrow, '', 16)}</a>` : label;
    return `<section class="card full" lang="${this.#lang}" aria-label="${label}"><p class="name">${icon(sun, 'sun')}${title}</p>${content}</section>`;
  }

  #find<T extends HTMLElement>(selector: string) {
    return this.shadowRoot!.querySelector<T>(selector)!;
  }

  #items(selector: string) {
    return [...this.shadowRoot!.querySelectorAll<HTMLElement>(selector)];
  }

  #number(value: number, digits = 1) {
    return value.toLocaleString(this.#lang, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  #date(options: Intl.DateTimeFormatOptions) {
    return new Intl.DateTimeFormat(this.#lang, { timeZone: 'UTC', ...options });
  }

  /** Days with their month. Russian and Ukrainian add "г." or "р." to a year, which is not needed here. */
  #days(start: Date | number, end: Date | number, year?: 'numeric') {
    return this.#date({ ...dayAndMonth, year }).formatRange(start, end).replace(/\s[гр]\.$/, '');
  }

  /** An unfinished month is named by the days that it covers. */
  #period({ start, end, partial }: SolarMonth) {
    return partial ? this.#days(start, end) : `${this.#date({ month: 'long' }).format(start)} ${year(start)}`;
  }

  #renderCompact(root: ShadowRoot) {
    const link = this.querySelector('a');
    const month = this.#months.at(-1)!;
    // Numbers that come after the page is already visible fade in; cached ones are simply there.
    const [paint] = performance.getEntriesByName('first-contentful-paint');
    const late = paint && performance.now() - paint.startTime > 100 ? ' late' : '';
    root.innerHTML = `<a class="card compact${late}" href="${escape(link?.getAttribute('href'))}">${icon(sun, 'sun')}
<span class="name">${escape(link?.textContent?.trim())}</span>
<span class="total">${this.#number(month.kwh)} <small>${this.#text.unit}</small></span>
<small>${this.#text.output.replace('{n}', this.#period(month))}</small>${icon(arrow, 'go')}</a>`;
  }

  #dayAndMonth(start: Date, index: number) {
    const date = new Date(start).setUTCDate(index + 1);
    return this.#days(date, date, this.#isLong() ? 'numeric' : undefined);
  }

  /** A history longer than a year is paged by 12 months and names the years. */
  #isLong() {
    return this.#months.length > 12;
  }

  #facts() {
    const months = this.#months;
    const { unit, bestDay, total } = this.#text;
    const facts: [string, string, string][] = [];
    const days = months.flatMap(({ start, days = [] }) => days.map((kwh, index) => ({ start, index, kwh: kwh ?? 0 })));
    if (days.length) {
      const best = days.reduce((top, day) => day.kwh > top.kwh ? day : top);
      facts.push([bestDay, this.#number(best.kwh), `${unit}, ${this.#dayAndMonth(best.start, best.index)}`]);
    }
    if (months[1]) {
      const { start } = months[0];
      // Only next to a day do Russian and Ukrainian months get the case that follows "since".
      const since = `${this.#date(dayAndMonth).format(start).replace(/\s?\d+\s?/, '')} ${year(start)}`;
      facts.push([total.replace('{n}', since), this.#number(months.reduce((sum, { kwh }) => sum + kwh, 0)), unit]);
    }
    return `<dl class="facts">${facts.map(([name, value, detail]) =>
      `<div><dt>${name}</dt><dd>${value} <small>${detail}</small></dd></div>`).join('')}</dl>`;
  }

  #renderFull(root: ShadowRoot) {
    const text = this.#text;
    // Longer than any month: whether the file grows by days or by months, the sender has stopped.
    const stale = Date.now() - +this.#months.at(-1)!.end > 35 * 864e5;
    const note = escape(this.getAttribute('note'));
    root.innerHTML = this.#card(`<div class="main"><div class="summary"><div class="row">${specs}<p class="label">${text.chart}</p></div><p class="value"></p><div class="row"><div class="nav"><button data-step="-1" aria-label="${text.earlier}">${icon('m15 6-6 6 6 6')}</button><p class="date"></p>
<button data-step="1" aria-label="${text.later}">${icon('m9 6 6 6-6 6')}</button></div><div class="views"${this.#months.some(({ days }) => days) ? '' : ' hidden'}><button data-view="months" data-name="${text.months}">${text.months}</button><button data-view="days" data-name="${text.days}">${text.days}</button></div></div><p class="detail"></p></div>
<div><p class="caption"></p><div class="chart" role="slider" tabindex="0" aria-label="${text.chart}, ${text.unit}"></div>
<div class="axis" aria-hidden="true"></div></div></div>${this.#facts()}${stale ? `<p class="message">${text.stale}</p>` : ''}${
  note && `<p class="note">${icon(info, '', 16)}<span>${note}</span></p>`}`);

    this.#find('.card').onclick = ({ target }) => {
      const button = (target as Element).closest('button');
      if (!button) return;
      const { view, step = '0' } = button.dataset;
      // Every button shows a whole month, so any of them also clears the selected day.
      this.#show(this.#month + +step, view ? view === 'days' : this.#byDay);
      if (!button.isConnected) chart.focus();
    };
    const chart = this.#find('.chart');
    const pick = ({ clientX }: PointerEvent) => {
      const columns = this.#items('.col');
      const found = columns.findIndex((column) => clientX < column.getBoundingClientRect().right);
      const index = found < 0 ? columns.length - 1 : found;
      // The empty places of the days to come stand for the whole month.
      this.#select(index < this.#values().length ? index : -1);
    };
    chart.onpointerdown = (event) => {
      const kept = this.#kept ?? this.#index;
      this.#kept = undefined;
      pick(event);
      // A second press on the selected day clears it.
      if (this.#byDay && this.#index === kept) this.#index = -1;
      this.#update();
    };
    // Hovering previews a bar; a click, a touch or a key keeps it.
    chart.onpointermove = (event) => {
      if (!event.buttons) this.#kept ??= this.#index;
      pick(event);
    };
    chart.onpointerleave = () => {
      this.#select(this.#kept ?? this.#index);
      this.#kept = undefined;
    };
    chart.onkeydown = (event) => {
      if (event.key === 'Escape' && this.#byDay) {
        this.#kept = undefined;
        this.#select(-1);
      }
      const step = { ArrowLeft: -1, ArrowDown: -1, End: -1, ArrowRight: 1, ArrowUp: 1, Home: 1 }[event.key];
      if (!step) return;
      event.preventDefault();
      this.#kept = undefined;
      this.#select(event.key === 'Home' ? this.#first() : event.key === 'End' ? this.#values().length - 1 : this.#index + step);
    };
    // The newest month comes first, even if only older ones have days.
    this.#show(this.#month, !!this.#months[this.#month].days);
  }

  #show(month: number, byDay: boolean) {
    this.#byDay = byDay;
    // A month may have no days, so fall back to the latest month that does.
    this.#month = !byDay || this.#months[month].days ? month : this.#months.findLastIndex(({ days }) => days);
    this.#index = byDay ? -1 : month - this.#page()[0];
    this.#draw();
  }

  #monthLength() {
    const { start } = this.#months[this.#month];
    return new Date(Date.UTC(year(start), start.getUTCMonth() + 1, 0)).getUTCDate();
  }

  #first() {
    return this.#byDay ? -1 : 0;
  }

  /** Bounds of the 12 months, counted back from the latest one, that hold the current month. */
  #page() {
    const count = this.#months.length;
    const end = count - Math.floor((count - 1 - this.#month) / 12) * 12;
    return [Math.max(0, end - 12), end];
  }

  #values() {
    return this.#byDay ? this.#months[this.#month].days! : this.#months.slice(...this.#page()).map(({ kwh }) => kwh);
  }

  #select(index: number) {
    if (index === this.#index || index < this.#first() || index >= this.#values().length) return;
    if (!this.#byDay) this.#month += index - this.#index;
    this.#index = index;
    this.#update();
  }

  #draw() {
    const values = this.#values();
    const byMonth = !this.#byDay;
    const shown = this.#months.slice(...this.#page());
    const few = byMonth && values.length < 7;
    // The days to come keep their places empty.
    const columns = byMonth ? values : Array.from({ length: this.#monthLength() }, (_, index) => values[index] ?? null);
    // Math.max counts missing days as zeros.
    const max = Math.max(...values as number[]) || 1;
    // Up to three round lines give the scale without a full axis; the top one is not lower than the highest bar.
    const power = 10 ** Math.floor(Math.log10(max));
    const step = [.4, .5, 1, 2, 3, 4].map((factor) => factor * power).find((size) => max / size <= 3)!;
    const top = few ? max : Math.ceil(max / step) * step;
    // The rest of the height belongs to the value above the bar.
    const height = (value: number) => `calc((100% - 1.2rem) * ${value / top})`;
    const markDate = this.#date(byMonth ? { month: few ? 'short' : 'narrow' } : { day: 'numeric', month: 'short' });
    const chart = this.#find('.chart');
    chart.className = `chart ${byMonth ? '' : 'days'} ${few ? 'few' : 'scale'}`;
    chart.replaceChildren(...columns.map((value, index) => {
      const column = element('col');
      // A missing day stays an empty column, unlike a real zero.
      if (value === null) return column;
      const bar = element(byMonth && shown[index].partial ? 'bar partial' : 'bar');
      bar.style.height = height(value);
      column.append(element('amount', this.#number(value, byMonth ? 0 : 1)), bar);
      return column;
    }));
    if (!few) {
      for (let value = top; value > step / 2; value -= step) {
        const line = element('grid');
        line.style.bottom = height(value);
        const label = this.#number(value, step < 1 ? 1 : 0);
        chart.parentElement!.style.setProperty('--gutter', `${.9 + label.length * .5}rem`);
        line.append(element('tick', label));
        chart.prepend(line);
      }
    }
    this.#find('.caption').textContent = `${this.#text.unit} ${byMonth ? this.#text.monthly : this.#text.daily}${
      byMonth && this.#isLong() ? `, ${[...new Set(shown.map(({ start }) => year(start)))].join('–')}` : ''}`;
    this.#find('.axis').replaceChildren(...columns.map((_, index) => {
      const left = columns.length - 1 - index;
      if (byMonth || !index || !left) {
        const start = byMonth ? shown[index].start : new Date(this.#months[this.#month].start).setUTCDate(index + 1);
        return element('mark', markDate.format(start).replace('.', ''));
      }
      return element('mark', (index + 1) % 10 === 0 && left > 4 ? `${index + 1}` : '');
    }));
    chart.ariaValueMin = `${this.#first() + 1}`;
    chart.ariaValueMax = `${values.length}`;
    this.#update();
  }

  #update() {
    const byDay = this.#byDay;
    const month = this.#months[this.#month];
    const previous = this.#months[this.#month - 1];
    const whole = this.#index < 0;
    let value: number | null = month.kwh;
    let date = this.#period(month);
    let detail = this.#text.average.replace('{n}', this.#number(value / month.end.getUTCDate()));
    if (whole && !month.partial && previous?.kwh && +previous.end + 864e5 === +month.start) {
      const change = Math.round((value / previous.kwh - 1) * 100) / 100;
      const { less, more, same } = this.#text;
      detail = (change < 0 ? less : change ? more : same).replace('{n}', Math.abs(change).toLocaleString(this.#lang, { style: 'percent' }));
    } else if (byDay && !whole) {
      value = month.days![this.#index];
      date = this.#dayAndMonth(month.start, this.#index);
      // A day that is only hovered goes away by itself.
      detail = (this.#kept ?? this.#index) < 0 ? '' : `<button>${this.#text.whole}</button>`;
    }
    const { missing, unit } = this.#text;
    this.#find('.value').innerHTML = value === null ? `<small>${missing}</small>` : `${this.#number(value)} <small>${unit}</small>`;
    this.#find('.date').textContent = date;
    this.#find('.detail').innerHTML = detail;
    const chart = this.#find('.chart');
    for (const selector of ['.col', '.mark']) {
      this.#items(selector).forEach((item, index) => item.classList.toggle('on', index === this.#index));
    }
    for (const button of this.#items('button') as HTMLButtonElement[]) {
      const { view, step } = button.dataset;
      if (view) button.ariaPressed = `${(view === 'days') === byDay}`;
      else if (step) {
        const next = this.#months[this.#month + +step];
        button.disabled = !(byDay ? next?.days : next);
      }
    }
    chart.classList.toggle('selected', !whole);
    chart.ariaValueNow = `${this.#index + 1}`;
    chart.ariaValueText = `${date}: ${value === null ? missing : `${this.#number(value)} ${unit}`}`;
  }
}

/**
 * Registers <solar-output>; standalone.ts does it with all the languages. With all the texts, each element picks the language of the page and falls back to English.
 * Without them, the page passes one language in `data-texts`, which keeps the script smaller.
 */
export function defineSolarOutput(texts: Record<string, SolarTexts> = {}) {
  library = texts;
  if (!customElements.get('solar-output')) customElements.define('solar-output', SolarOutput);
}
