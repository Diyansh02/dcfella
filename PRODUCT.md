# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Beginners learning how a discounted cash flow (DCF) valuation works, often with short attention spans, who need calm, guided steps rather than a wall of finance.

## Product Purpose
DCFella teaches, builds, and drills DCF valuation in one place. Success: a newcomer understands what a business is worth and why, builds a five-year DCF for a company of their choice, exports a clean PDF of it, and can stress-test their intuition on real filings.

## Positioning
Three folders over one shared engine: Learn (20 lessons from zero, written for a middle schooler, at three speeds), Make (a five-year DCF in a small spreadsheet, one sheet at a time, with bear, base and bull cases, that exports a PDF matching the creator's template and an Excel workbook with live formulas), and Master (12 opening questions that sort topics into Needs improvement and Great, then deeper pages, practice and explaining it to someone else). A daily 60-second call hides one real company and pays points, levels and streaks. A buddy leads every step.

## Operating Context
Static site, vanilla ES modules bundled by `scripts/build.mjs` into `app.bundle.js`; served over a local HTTP server or opened from `file://`. Hash routes: `#hub`, `#learn-N`, `#make`, `#master/<topic>/<page>`, `#daily`. Inputs, speed and progress persist in localStorage. Escape closes the open folder.

## Capabilities and Constraints
- DCF math lives in `engine.js` and is verified by `npm run test:math`; it must not change.
- The PDF export (`pdf-export.js`, jsPDF) keeps page one as the creator's template. Page two (cases and football field) appears only when cases exist. Files are named `[Company]_DCFella`.
- The Excel export (`xlsx.js`) must match the engine; `scripts/verify-xlsx.mjs` recalculates every formula.
- The data has no share prices at all, so the reader types today's price and the daily call never claims a company was under or overvalued.
- Lessons are in `course.js`, Master topics in `topics.js`, the spreadsheet in `make.js`.
- Vendored libraries in use: Three.js r149, jsPDF.
- No pixelated fonts anywhere.

## Brand Commitments
- Name: DCFella.
- The buddy-face mark, the three folders and the white 3D buddy.
- Light desk, crisp large type, one thing on screen at a time.

## Evidence on Hand
- `data/index.json` and `data/c/`: the latest twelve months for about 600 companies and the 10-year Treasury rate, used by Make (added 2026-12-22, when the owner asked for current data).
- `data/companies.json`: 53 companies from SEC EDGAR 10-K filings, used by the lessons and the daily call; `data/baserates.json`.
- No testimonials, user counts, logos, or press exist. None may be invented.

## Product Principles
1. One focal point per screen; a beginner always knows the next step.
2. Every figure is exact and explained in plain words.
3. Educational, never advice: state plainly that this is not investment advice.
4. Switching paths never loses work.

## Accessibility & Inclusion
WCAG AA contrast, visible keyboard focus, full prefers-reduced-motion support, mobile down to 390px.
