# Trading Journal (R-Multiples)

Log trades in R-multiples and see your real expectancy, win rate and profit factor.

**Live demo: [essa-shakeel.github.io/trading-journal-r-multiple/](https://essa-shakeel.github.io/trading-journal-r-multiple/)**

[![Trading Journal (R-Multiples) screenshot](assets/preview.png)](https://essa-shakeel.github.io/trading-journal-r-multiple/)

[![tests](https://github.com/Essa-Shakeel/trading-journal-r-multiple/actions/workflows/test.yml/badge.svg)](https://github.com/Essa-Shakeel/trading-journal-r-multiple/actions/workflows/test.yml) ![license: MIT](https://img.shields.io/badge/license-MIT-blue) ![dependencies: 0](https://img.shields.io/badge/dependencies-0-brightgreen)

Tool #52 of **[Finance 100](https://github.com/Essa-Shakeel/finance-100)**: 100 free, open-source money tools by [Essa Shakeel](https://www.essashakeel.com). Category: Investing.

## Features

- Scores each long or short trade in R from its entry, stop and exit
- Win rate, average win and loss in R, expectancy and profit factor
- Longest losing run and net profit or loss in dollars
- Equity curves in R and in dollars, in trade date order
- Stats by tag, saved in your browser, with CSV import and export

## How it works

R is `(exit - entry) / (entry - stop)` for a long and `(entry - exit) / (stop - entry)` for a short. Expectancy is the mean R per trade. Profit factor is gross dollar profit divided by gross dollar loss.

The full method, assumptions and limits are on the page under **How it works**.

## Run it locally

No build step and no dependencies. It is plain HTML, CSS and JavaScript modules.

```bash
git clone https://github.com/Essa-Shakeel/trading-journal-r-multiple.git
cd trading-journal-r-multiple
npx serve .            # or: python -m http.server 8000
```

Then open the URL it prints. Browsers block JavaScript modules on `file://`, so you need a local server rather than double-clicking `index.html`.

## Tests

```bash
node --test "test/*.test.mjs"
```

All the math lives in `js/calc.js` as pure functions with unit tests in `test/`. `js/app.js` connects them to the page, and GitHub Actions runs the tests on every push.

```
index.html        page and inputs
js/calc.js        the finance math (pure, tested)
js/app.js         UI wiring
js/fin.js         shared finance helpers (PMT, NPV, IRR, ...)
js/ui.js          formatting, forms, CSV, local storage
js/chart.js       tiny canvas charts, no libraries
test/             node:test unit tests
```

## Privacy

Everything runs in your browser. No accounts, no tracking, no server: nothing you type leaves your device.

## Disclaimer

This is an educational tool, not financial, tax, legal or investment advice. Check the results against official sources or a qualified professional before you make decisions.

## Contributing

Issues and pull requests are welcome. Keep the zero-dependency approach and add a test for any change to `js/calc.js`.

## License

[MIT](LICENSE) © 2026 [Essa Shakeel](https://www.essashakeel.com)
