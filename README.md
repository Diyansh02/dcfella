# DCFella

Learn what a business is worth, then work it out yourself. DCFella teaches the discounted cash flow (DCF) method in 20 short lessons, builds a five-year DCF one sheet at a time, and drills you until you can explain it.

**Live site: https://diyansh02.github.io/dcfella/**

## What's inside
- **Learn:** 20 lessons at three speeds, starting from zero.
- **Make:** a five-year DCF in a small spreadsheet, with bear, base and bull cases. Exports a PDF and an Excel file with live formulas.
- **Master:** opening questions that find your weak spots, then practice on each topic.
- **The 60-second call:** one hidden real company a day, one question, one minute.

## Where the numbers come from
- **Company figures in Make:** the latest twelve months for about 600 US companies, from [SEC EDGAR](https://www.sec.gov/edgar). They are a saved copy with its dates shown under the sheet and a link to the filing. The Mac app can look them up live.
- **10-year Treasury rate:** the [US Treasury](https://home.treasury.gov/), collected with the company figures.
- **Learn, Master and the daily call:** yearly reports of 53 of those companies, a fixed set so the lessons don't shift.
- **Share price:** you type it. Free price feeds don't allow their data to be republished, so none is included.
- **Starting debt share and exit multiple:** these need a market value, so they begin from the public float printed on the 10-K cover. It leaves out insiders' shares and can be over a year old. Growth, beta and working capital are starting guesses too. Check them all and change them.
- **Any other company:** type its numbers. Banks and insurers are mostly missing, because this kind of DCF doesn't suit them.

Your inputs stay in your browser. There is no account and no tracking. Fonts load from Google Fonts.

## Run it
```bash
python3 -m http.server 8000
```
Then open http://localhost:8000.

## The Mac app
The same pages in a window of their own, plus live lookups a website can't do. It needs macOS 13 or later.

```bash
npm run mac
```

That builds `dist/DCFella.app` using Apple's free Command Line Tools (`xcode-select --install`). In **DCFella > Data Settings** you can add:
- **Your email:** turns on live SEC lookups. The SEC asks every program for one, and it goes to sec.gov only.
- **Your own Finnhub key (optional):** fills in share prices. It is kept in the Mac's Keychain and goes to finnhub.io only. Finnhub's free plan is described as personal use only, so check its terms.

Without either, the app works from the saved figures and you type prices. It runs in Apple's sandbox, and the pages can't see the email or the key.

## Work on it
There is nothing to install. With Node 21.2 or newer:

| Command | What it does |
|---|---|
| `npm run build` | Rebuilds `app.bundle.js`. Run it after changing any `.js` or data file. |
| `npm test` | Checks the maths, recalculates every Excel formula, and checks the collected data. |
| `SEC_CONTACT=you@example.com npm run data -- 600` | Collects the SEC figures and the Treasury rate again. SEC asks for a contact email. |
| `npm run mac` | Builds the Mac app. |

A GitHub Action can collect the data every weekday. It stays off until the repository has a secret named `SEC_CONTACT`.

The maths is in `engine.js`, the lessons in `course.js`, the spreadsheet in `make.js`.

Built with [Three.js](https://threejs.org) and [jsPDF](https://github.com/parallax/jsPDF), both MIT licensed. Sibling project: [CCAlly](https://github.com/Diyansh02/ccally).

For learning only. Not investment advice.
