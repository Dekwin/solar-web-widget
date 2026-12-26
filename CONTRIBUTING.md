# Contributing

Bug reports, ideas, translations and pull requests are welcome. For a large change, please open an issue first, so that we can agree on it before you spend time on the code.

## Run it locally

You need Node 24.

```sh
npm ci
npm start
```

Open the address that the command prints. The demo page uses sample data; reload it after each change.

## Before a pull request

```sh
npm run check
npx playwright install   # only once
npm run build
npm test
```

Commit the rebuilt `dist/solar-output.js` together with the sources. CI builds it again and fails if the two differ, which is how you can tell that the ready-made script contains nothing else. If the script has changed, `npm test` prints the new hash for the Quick start in the README.

The browser tests save a screenshot of every display case. `npx playwright test --reporter=html` opens them.

## Add a language

Copy the `en` entry in [`src/texts.ts`](src/texts.ts), change its key to the language code and translate the values. `{n}` is replaced with a number or a date. Dates and numbers follow the language code by themselves.

## What fits the project

- One small web component without dependencies that reads one JSON file.
- The widget only checks and shows the file. What to publish and how late is up to the sender, and the safe choice is the default: fresh numbers can show when nobody is at home.
- Clear text on a phone, with a keyboard and with a screen reader, in light and dark themes.
- Spacing in multiples of 4 px. An exception, such as the gaps between the bars, needs a reason.

Never put real tokens, addresses, entity IDs or station serial numbers into an issue, a test or a screenshot.

Your contribution is published under the [MIT license](LICENSE).
