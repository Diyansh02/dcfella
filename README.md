# DCFella

Learn what a business is worth, then work it out yourself. DCFella teaches the discounted cash flow (DCF) method in 20 short lessons, builds a five-year DCF one sheet at a time, and drills you until you can explain it.

**Live site: https://diyansh02.github.io/dcfella/**

## What's inside
- **Learn:** 20 lessons at three speeds, starting from zero.
- **Make:** a five-year DCF in a small spreadsheet, with bear, base and bull cases. Exports a PDF and an Excel file with live formulas.
- **Master:** opening questions that find your weak spots, then practice on each topic.
- **The 60-second call:** one hidden real company a day, one question, one minute.

## Where the numbers come from
- **Company figures:** yearly reports (10-K) of 53 US companies, from [SEC EDGAR](https://www.sec.gov/edgar). They are a saved copy, not live.
- **Share price:** you type it. Free price feeds don't allow their data to be republished, so none is included.
- **Starting debt share and exit multiple:** these need a market value, so they begin from the public float printed on the 10-K cover. It leaves out insiders' shares and can be over a year old. Check both and change them.
- **Any other company:** type its numbers.

Your inputs stay in your browser. There is no account and no tracking. Fonts load from Google Fonts.

## Run it
```bash
python3 -m http.server 8000
```
Then open http://localhost:8000.

## Work on it
There is nothing to install. With Node 21.2 or newer:

| Command | What it does |
|---|---|
| `npm run build` | Rebuilds `app.bundle.js`. Run it after changing any `.js` or data file. |
| `npm test` | Checks the maths on all 53 companies and recalculates every Excel formula. |
| `SEC_CONTACT=you@example.com npm run data` | Refreshes the public float figures. SEC asks for a contact email. |

The maths is in `engine.js`, the lessons in `course.js`, the spreadsheet in `make.js`.

Built with [Three.js](https://threejs.org) and [jsPDF](https://github.com/parallax/jsPDF), both MIT licensed. Sibling project: [CCAlly](https://github.com/Diyansh02/ccally).

For learning only. Not investment advice.
