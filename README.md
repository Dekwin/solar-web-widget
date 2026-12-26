# solar-web-widget

[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Tests](https://github.com/Dekwin/solar-web-widget/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Dekwin/solar-web-widget/actions/workflows/ci.yml)
[![Version](https://img.shields.io/github/package-json/v/Dekwin/solar-web-widget)](package.json)

An embeddable solar energy widget for your website. It reads daily and monthly totals from one JSON file: no database, no backend, no access to your home network. [Home Assistant](docs/home-assistant.md) can keep the file up to date.

It works on any web page: a personal site, a screen in an office or a school, the site of a solar installer, or a page that you embed by its link in another service.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/full-dark.png">
  <img src="docs/images/full-light.png" width="740" alt="Card titled Cabin roof: 98.0 kWh in November 2026, a bar chart of the output per day, the daily record and the total">
</picture>

**Used in production** on [blog.igorvigor.com](https://blog.igorvigor.com/en/topics/solar-energy/), showing data from a real 4.83 kW home system.

## Quick start

### 1. Add the widget to your page

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/Dekwin/solar-web-widget@v0.2.0/dist/solar-output.js"
  integrity="sha384-a99OZTz8IEvcPRSrkrih98iQh4enR7es7ii5dkk2lVD+EQwR3c2xPj2uSuKE1YXK" crossorigin="anonymous"></script>

<solar-output data-url="https://cdn.jsdelivr.net/gh/Dekwin/solar-web-widget@v0.2.0/examples/solar.json"></solar-output>
```

The example uses sample data through November 2026. Replace it with your own data to show what your system generates.

### 2. Use your own data

Create a file named `solar.json` with the output of each month in kWh:

```json
{
  "months": [
    { "month": "2026-10", "kwh": 211.3 },
    { "month": "2026-11", "kwh": 98 }
  ]
}
```

Upload it to your website, for example next to your page, and change the address in the tag:

```html
<solar-output data-url="solar.json" label="My solar power system"></solar-output>
```

Add a line once a month, or let [Home Assistant](docs/home-assistant.md) do it.

### Other ways to add the script

- **Without a CDN:** download [`solar-output.js`](dist/solar-output.js), upload it to your website and use `<script type="module" src="solar-output.js"></script>`.
- **With npm:** `npm install github:Dekwin/solar-web-widget#v0.2.0`, then `import 'solar-web-widget'`. npm 12 asks you to allow dependencies from Git.

## Options

Only `data-url` is required.

| Option | Meaning |
|---|---|
| `data-url` | Address of the file with the numbers. If it is on another domain, that server must send the header `Access-Control-Allow-Origin`. |
| `label` | Title of the card. By default, "Solar power system" in the language of the card. |
| `href` | Turns the title into a link |
| `note` | A line below the chart |
| `<span slot="specs">` | Your own line near the title, for example the size and the place of your system |
| `lang` | `en`, `ru` or `uk`. By default, the language of the page, or English if the widget does not speak it. |
| `variant="compact"` | Small card with the latest month. It needs a link inside, which gives it the title and the address. |
| `--solar-color`, `--bg`, `--text`, `--muted`, `--accent`, `--radius-md`, `--font-sans` | CSS variables for colors, corners and font. By default, the widget follows the `color-scheme` of the page. |

```html
<solar-output data-url="solar.json" label="Cabin roof" href="/solar/" note="The battery is charged first.">
  <span slot="specs">10 panels · 5 kW · Your region</span>
</solar-output>

<solar-output variant="compact" data-url="solar.json">
  <a href="/solar/">Cabin roof</a>
</solar-output>
```

<img src="docs/images/demo.gif" width="740" alt="Pointing at days, going back three months and switching to the chart by month">

<table>
  <tr><th>On a phone</th><th>Compact card, for example for a home page</th></tr>
  <tr valign="top">
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/phone-dark.png"><img src="docs/images/phone-light.png" width="340" alt="The same card in one column, showing the output per month"></picture></td>
    <td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/compact-dark.png"><img src="docs/images/compact-light.png" width="340" alt="A small card with the name of the system and the output of the latest month"></picture></td>
  </tr>
</table>

To keep the text below from moving while the numbers load, also add [`page.css`](src/page.css) to your page. The widget works in Chrome 123, Firefox 120, Safari 17.5 and newer.

## Data format

```json
{ "month": "2026-11", "kwh": 98, "days": [2.7, null, 5.1] }
```

| Field | Needed | Meaning |
|---|---|---|
| `month` | Yes | Year and month, oldest first. A missing month is fine. |
| `kwh` | Yes | Total of the month, or of its days so far: a number in kWh, not in Wh and not in quotes. |
| `days` | No | One number for every day of the month (shortened here), or `null` where there is no reading: the card then says "No data", unlike a zero. Some months may have it and others not. Without it, the card shows months only. In the last month the list may stop early, see below. |

Start with a full month, otherwise the comparison with the next one is wrong. The [example file](examples/solar.json) shows a whole year.

**The current month** is optional. End its `days` with the last day that you have, and the card shows the period, such as "December 1 – 25", instead of comparing it with a whole month:

```json
{ "month": "2026-12", "kwh": 7.8, "days": [2.7, null, 5.1] }
```

This is also how visitors see how fresh the numbers are. Think before you publish them: anyone can open the file, and numbers that grow every day can show when nobody is at home. A month without `days` counts as complete, so add such a month only after it ends.

## If something looks wrong

| What you see | What to do |
|---|---|
| Nothing | Check the address in `data-url`: the card hides itself while there is no file. If the address is right, look for errors of the script in the browser console. |
| "Could not load the station data" | Open the browser console. It names the problem, for example `solar-output: wrong kwh: 2026-11`. Then compare that month with the [format](#data-format). |
| "Data is being collected" | Add the first month: the file has none yet. |
| "New data is temporarily unavailable" | Add newer data: the last day in the file was more than 35 days ago. |

For anything else, [open an issue](https://github.com/Dekwin/solar-web-widget/issues).

## Ideas

These ideas are open for discussion, without a plan or dates; please open an issue first:

- Today, off by default and with a warning: such numbers can show whether somebody is at home.
- Battery, and other meters such as consumption, water or gas.

If you need live values now, look at [HArvest](https://sfox38.github.io/HArvest/) for Home Assistant or at [shared dashboards in Grafana](https://grafana.com/docs/grafana/latest/visualizations/dashboards/share-dashboards-panels/shared-dashboards/).

## Contributing

Pull requests are welcome: fixes, translations, clearer documentation. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to start.

## Author and license

Made by [Igor (Dekwin)](https://github.com/Dekwin), who writes about solar power and home automation at [blog.igorvigor.com](https://blog.igorvigor.com/en/). [MIT license](LICENSE).
