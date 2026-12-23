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
- **Companies from other countries:** Their yearly reports to the SEC (forms 20-F and 40-F), read by `npm run world`. They report in full once a year, so their figures are for the last full year. Amounts are turned into dollars at one dated rate from the [European Central Bank](https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html), or the [Federal Reserve](https://www.federalreserve.gov/releases/h10/current/) for Taiwan. Large European companies that don't report to the SEC, such as Engie and Heineken, come from the yearly reports the law makes them publish as data, collected by XBRL International at [filings.xbrl.org](https://filings.xbrl.org). Germany isn't in that collection. Some companies elsewhere, such as Samsung and Nestlé, publish no free data, so you type those in. Where one US share stands for several ordinary shares, the count is in US shares. The discount rate adds NYU Stern's extra return for the risk of the company's country.
- **10-year Treasury rate:** the [US Treasury](https://home.treasury.gov/), collected with the company figures.
- **Learn, Master and the daily call:** yearly reports of 53 of those companies, a fixed set so the lessons don't shift.
- **Equity risk premium, beta, credit spread and working capital:** from [Aswath Damodaran's free data](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/home.htm) at NYU Stern. The premium is his newest monthly figure. Beta is his yearly average for the company's industry before debt, adjusted for the company's own debt. Working capital is his yearly average for the industry, applied to the sales a company adds. Lenders and insurers use the market average. Where these rules break down, such as after a loss, the number is held in a sensible range and the page says so. With a Finnhub key, the company's own measured beta is used instead.
- **Share price:** your own free Finnhub key, or typed by you. See below.
- **Starting debt share and exit multiple:** worked out from the share price. Until there is one, they use the public float printed on the 10-K cover, which leaves out insiders' shares and can be over a year old. Growth comes from the company's past and is a starting guess. Check them all and change them. The page lists reasons to distrust an answer, such as a loss or unusually heavy spending.
- **Any other US company, and newer reports:** your own free Finnhub key, straight from Finnhub to your browser. Its share counts carry a note to check them.
- **Everything else:** type its numbers, with a guide to where each one is. Banks and insurers are mostly missing, because this kind of DCF doesn't suit them.

Your inputs stay in your browser. There is no account and no tracking. Fonts load from Google Fonts.

## Share prices
Free price feeds don't allow their prices to be republished, so none is stored here. Two ways to fill them in:
- **By themselves:** press "Fill in prices for me" and paste your own free [Finnhub](https://finnhub.io/register) key. It is saved in your browser (`localStorage`) and sent to finnhub.io only. DCFella and CCAlly share it, because they live at the same web address. "Forget my key" removes it. Finnhub's [terms](https://finnhub.io/terms-of-service) limit its plans to personal use, so don't republish its prices.
- **By hand:** press "Show me where" on any number. It says what the number means, opens the right page on Yahoo Finance, Finviz or TradingView, names the line to look for, and reads what you paste, such as `478.83B`. These sites are only linked to. Nothing is collected from them.

A price from before the latest trading day is marked as old.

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
- **Your own Finnhub key (optional):** fills in share prices. It is kept in the Mac's Keychain and goes to finnhub.io only.

Without either, the app works from the saved figures and you type prices. It runs in Apple's sandbox, and the pages can't see the email or the key.

## Work on it
There is nothing to install. With Node 21.2 or newer:

| Command | What it does |
|---|---|
| `npm run build` | Rebuilds `app.bundle.js` and stamps `index.html`, so browsers fetch the new files. Run it after changing any `.js`, `.css` or data file. |
| `npm test` | Checks that the build is up to date, checks the maths, recalculates every Excel formula, and checks the collected data. |
| `SEC_CONTACT=you@example.com npm run data -- 600` | Optional. Collects the built-in SEC, Treasury and NYU Stern figures again. SEC asks for a contact email. |
| `SEC_CONTACT=you@example.com npm run world -- 720` | Optional. Collects companies from other countries that file with the SEC, and the exchange rates. |
| `npm run mac` | Builds the Mac app. |

Nothing has to be collected for the site to work: people use their own key or type the numbers.

The maths is in `engine.js`, the lessons in `course.js`, the spreadsheet in `make.js`.

Built with [Three.js](https://threejs.org) and [jsPDF](https://github.com/parallax/jsPDF), both MIT licensed. Sibling project: [CCAlly](https://github.com/Diyansh02/ccally).

For learning only. Not investment advice.
