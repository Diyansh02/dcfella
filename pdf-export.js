// Exact single-page Letter PDF export matching the attached DCF Excel template layout (rows B2–H86).
// Uses vendored jsPDF (Helvetica sans-serif — zero pixel fonts!).

import * as E from './engine.js';

// "Apple (AAPL)" becomes "Apple", so the files are called Apple_DCFella.pdf and Apple_DCFella.xlsx.
export function fileBase(name) {
  const n = String(name || '').replace(/\s*\([^)]*\)\s*$/, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().replace(/\s+/g, '_').replace(/^[._]+|[._]+$/g, '');
  return `${n || 'Company'}_DCFella`;
}

// jsPDF is large and only the export needs it, so it loads when Make opens and not with every page.
let loading = null;
export function loadPdf() {
  if (window.jspdf) return Promise.resolve();
  return loading ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'vendor/jspdf.umd.min.js'; s.onload = ok;
    s.onerror = () => { s.remove(); loading = null; no(new Error('The PDF maker didn’t load. Check your connection, then try again.')); };
    document.head.append(s);
  });
}

// more: { cases, target, up, bars } adds a second page with the scenarios and the football field.
export function exportTemplatePdf(inputs, result, sens, more = null) {
  const jspdfNS = window.jspdf;
  if (!jspdfNS || !jspdfNS.jsPDF) {
    throw new Error('PDF generator library is still loading. Please try again in a second.');
  }

  const { jsPDF } = jspdfNS;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter' });

  // Letter page: 612 × 792 pt. Margins: 30pt left/right → content width 552pt
  const M = 30;
  const CW = 612 - M * 2;
  // Column widths mirroring Excel columns B (label) + C (single value / -1.0%) + D..H (5 years)
  const colW = [212, 68, 54.4, 54.4, 54.4, 54.4, 54.4];
  const colX = [];
  let acc = M;
  for (const w of colW) { colX.push(acc); acc += w; }

  const fmtNum = (v) => (isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : 'N/A');
  const fmtPct = (v) => (isFinite(v) ? (v * 100).toFixed(1) + '%' : 'N/A');
  const fmtUsd = (v) => (isFinite(v) ? (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : 'N/A');
  const fmtDf = (v) => (isFinite(v) ? v.toFixed(3) : 'N/A');

  // Template exact palette
  const NAVY = [31, 56, 100];     // #1F3864
  const BLUE_HDR = [46, 117, 182];// #2E75B6
  const GRAY_HDR = [89, 89, 89];  // #595959
  const GRAY_SUB = [217, 217, 217];// #D9D9D9
  const YELLOW = [255, 255, 0];   // #FFFF00
  const BORDER = [180, 186, 194];
  const TXT_BLACK = [20, 20, 20];
  const TXT_BLUE = [0, 82, 180];  // Excel blue input convention
  const WHITE = [255, 255, 255];

  let y = 26;
  const RH = 10; // compact crisp row height so all rows B2–H86 sit on 1 clean Letter page

  function rectCell(x, top, w, h, fill = null, stroke = true) {
    if (fill) {
      doc.setFillColor(...fill);
      doc.rect(x, top, w, h, stroke ? 'FD' : 'F');
    } else if (stroke) {
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.45);
      doc.rect(x, top, w, h, 'S');
    }
  }

  function cellText(str, colIdx, top, h, { align = 'right', color = TXT_BLACK, bold = false, size = 7.3, fill = null, stroke = true, span = 1 } = {}) {
    let w = 0;
    for (let k = 0; k < span; k++) w += colW[colIdx + k];
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.4);
    rectCell(colX[colIdx], top, w, h, fill, stroke);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const ty = top + h * 0.68;
    const tx = align === 'left' ? colX[colIdx] + 4 : align === 'center' ? colX[colIdx] + w / 2 : colX[colIdx] + w - 4;
    doc.text(String(str ?? ''), tx, ty, { align });
  }

  function sectionBanner(title, fill = NAVY) {
    cellText(title, 0, y, 13.5, { align: 'left', color: WHITE, bold: true, size: 7.8, fill, stroke: false, span: 7 });
    y += 13.5;
  }

  function singleRow(label, valStr, { valColor = TXT_BLACK, fill = null, bold = false, valFill = null } = {}) {
    cellText(label, 0, y, RH, { align: 'left', color: TXT_BLACK, bold, fill });
    cellText(valStr, 1, y, RH, { align: 'right', color: valColor, bold, fill: valFill || fill });
    for (let c = 2; c < 7; c++) cellText('', c, y, RH, { fill, stroke: true });
    y += RH;
  }

  function multiRow(label, values, { color = TXT_BLACK, fill = null, bold = false, italic = false } = {}) {
    cellText(label, 0, y, RH, { align: 'left', color: TXT_BLACK, bold: bold, fill });
    cellText('', 1, y, RH, { fill });
    for (let k = 0; k < 5; k++) {
      doc.setFont('helvetica', bold ? 'bold' : italic ? 'italic' : 'normal');
      cellText(values[k] ?? '', 2 + k, y, RH, { align: 'right', color, bold, fill });
    }
    y += RH;
  }

  // Row 2: Company Name
  const name = (inputs.companyName || 'Company Name').trim();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(...NAVY);
  doc.text(name, M, y + 12);
  y += 15;

  // Row 3: Subtitle
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(70, 80, 95);
  doc.text('Discounted Cash Flow Analysis  |  ($ in millions)', M, y + 8);
  const stamp = `Generated ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}  ·  DCFella`;
  doc.text(stamp, M + CW, y + 8, { align: 'right' });
  y += 14;

  // Row 5: Projection Period Header (blue fill #2E75B6 on years)
  cellText('Projection Period (5 Years)', 0, y, 13.5, { align: 'left', color: TXT_BLACK, bold: true, size: 7.8, fill: [232, 238, 245] });
  cellText('', 1, y, 13.5, { fill: [232, 238, 245] });
  result.rows.forEach((r, idx) => {
    cellText(`${r.year}E`, 2 + idx, y, 13.5, { align: 'center', color: WHITE, bold: true, size: 7.8, fill: BLUE_HDR });
  });
  y += 16.5;

  // Row 7: KEY ASSUMPTIONS
  sectionBanner('KEY ASSUMPTIONS  (blue = inputs)');
  singleRow('Revenue ($mm) — Base Year Input', fmtNum(inputs.rev), { valColor: TXT_BLUE, bold: true, valFill: YELLOW });
  singleRow('Revenue Growth Rate', fmtPct(inputs.g), { valColor: TXT_BLUE });
  singleRow('EBITDA Margin', fmtPct(inputs.ebitda), { valColor: TXT_BLUE });
  singleRow('D&A (% of Revenue)', fmtPct(inputs.da), { valColor: TXT_BLUE });
  singleRow('CapEx (% of Revenue)', fmtPct(inputs.capex), { valColor: TXT_BLUE });
  singleRow('Change in NWC (% of Revenue)', fmtPct(inputs.nwc), { valColor: TXT_BLUE });
  singleRow('Tax Rate', fmtPct(inputs.tax), { valColor: TXT_BLUE });
  y += 4;

  // Row 16: FREE CASH FLOW PROJECTION
  sectionBanner('FREE CASH FLOW PROJECTION');
  multiRow('Revenue', result.rows.map(r => fmtNum(r.R)), { bold: true });
  multiRow('   % Growth', result.rows.map(r => fmtPct(r.g)), { color: [75, 85, 99] });
  multiRow('EBITDA', result.rows.map(r => fmtNum(r.ebitda)), { bold: true });
  multiRow('   % Margin', result.rows.map(r => fmtPct(r.ebitdaM)), { color: [75, 85, 99] });
  multiRow('   Less: D&A', result.rows.map(r => fmtNum(r.da)));
  multiRow('EBIT', result.rows.map(r => fmtNum(r.ebit)), { bold: true });
  multiRow('   Less: Taxes (on EBIT)', result.rows.map(r => fmtNum(r.taxes)));
  multiRow('NOPAT (EBIAT)', result.rows.map(r => fmtNum(r.nopat)), { bold: true });
  y += 2;
  multiRow('   Plus: D&A', result.rows.map(r => fmtNum(r.da)));
  multiRow('   Less: CapEx', result.rows.map(r => fmtNum(r.capex)));
  multiRow('   Less: Change in NWC', result.rows.map(r => fmtNum(r.dnwc)));
  y += 2;
  multiRow('Unlevered Free Cash Flow', result.rows.map(r => fmtNum(r.fcf)), { bold: true, fill: GRAY_SUB });
  y += 4;

  // Row 32: WACC & TERMINAL VALUE
  sectionBanner('WACC & TERMINAL VALUE');
  singleRow('Risk-Free Rate (10-yr Treasury)', fmtPct(inputs.rf), { valColor: TXT_BLUE });
  singleRow('Equity Risk Premium', fmtPct(inputs.erp), { valColor: TXT_BLUE });
  singleRow('Beta', Number(inputs.beta).toFixed(2), { valColor: TXT_BLUE });
  singleRow('Cost of Debt (pre-tax)', fmtPct(inputs.kd), { valColor: TXT_BLUE });
  singleRow('Debt / Total Capital', fmtPct(inputs.dw), { valColor: TXT_BLUE });
  singleRow('Tax Rate', fmtPct(inputs.tax), { valColor: TXT_BLUE });
  singleRow('Cost of Equity  [= Rf + b x ERP]', fmtPct(result.ke));
  singleRow('WACC  [= Ke*(1-D%) + Kd*(1-T)*D%]', fmtPct(result.wacc), { bold: true, fill: GRAY_SUB });
  y += 2;
  singleRow('Terminal Growth Rate (g)', fmtPct(inputs.g_tv), { valColor: TXT_BLUE });
  singleRow('Exit EBITDA Multiple (alternative)', Number(inputs.mult).toFixed(1) + 'x', { valColor: TXT_BLUE });
  singleRow('Terminal Value — Gordon Growth Method', isFinite(result.tvG) ? fmtNum(result.tvG) : 'N/A (g >= WACC)');
  singleRow('Terminal Value — Exit Multiple Method', fmtNum(result.tvM));
  y += 4;

  // Row 47: VALUATION SUMMARY
  sectionBanner('VALUATION SUMMARY');
  multiRow('Discount Period (mid-year convention)', result.periods.map(p => p.toFixed(1)));
  multiRow('Discount Factor', result.dfs.map(d => fmtDf(d)));
  multiRow('PV of FCF', result.pvs.map(p => fmtNum(p)), { bold: true });
  singleRow('PV of Terminal Value (Gordon Growth)', isFinite(result.pvTV_G) ? fmtNum(result.pvTV_G) : 'N/A');
  singleRow('PV of Terminal Value (Exit Multiple)', fmtNum(result.pvTV_E));
  y += 2;
  cellText('Enterprise Value (Gordon Growth)', 0, y, RH + 1, { align: 'left', color: WHITE, bold: true, fill: NAVY });
  cellText(isFinite(result.evG) ? fmtNum(result.evG) : 'N/A', 1, y, RH + 1, { align: 'right', color: TXT_BLACK, bold: true, fill: GRAY_SUB });
  for (let c = 2; c < 7; c++) cellText('', c, y, RH + 1, { fill: [240, 243, 247] });
  y += RH + 1;
  cellText('Enterprise Value (Exit Multiple)', 0, y, RH + 1, { align: 'left', color: WHITE, bold: true, fill: BLUE_HDR });
  cellText(fmtNum(result.evM), 1, y, RH + 1, { align: 'right', color: TXT_BLACK, bold: true, fill: GRAY_SUB });
  for (let c = 2; c < 7; c++) cellText('', c, y, RH + 1, { fill: [240, 243, 247] });
  y += RH + 5;

  // Row 57: EQUITY VALUE BRIDGE
  sectionBanner('EQUITY VALUE BRIDGE  ($ in millions, shares in millions)');
  const chosenLabel = inputs.useExit ? 'Enterprise Value (Exit Multiple selected)' : 'Enterprise Value (Gordon Growth selected)';
  singleRow(chosenLabel, isFinite(result.ev) ? fmtNum(result.ev) : 'N/A', { bold: true });
  singleRow('   Less: Total Debt', fmtNum(inputs.debt), { valColor: TXT_BLUE });
  singleRow('   Less: Preferred Stock', fmtNum(inputs.pref), { valColor: TXT_BLUE });
  singleRow('   Plus: Cash & Equivalents', fmtNum(inputs.cash), { valColor: TXT_BLUE });
  singleRow('Implied Equity Value', isFinite(result.eq) ? fmtNum(result.eq) : 'N/A', { bold: true });
  singleRow('Shares Outstanding (mm)', fmtNum(inputs.shares), { valColor: TXT_BLUE });
  singleRow('Implied Share Price', fmtUsd(result.ps), { bold: true, fill: GRAY_SUB });
  singleRow('Current Share Price', inputs.price > 0 ? fmtUsd(inputs.price) : 'Not set', { valColor: TXT_BLUE });
  singleRow('Upside / (Downside)', inputs.price > 0 ? fmtPct(result.up) : '—', { bold: true, valColor: result.up >= 0 ? [22, 110, 68] : [170, 46, 40] });
  y += 5;

  // Row 68: SENSITIVITY ANALYSIS
  sectionBanner('SENSITIVITY ANALYSIS  —  Implied Share Price  (WACC rows vs. Terminal Growth Rate columns)');
  // Header row (dark gray #595959)
  cellText('WACC \\ g', 0, y, RH + 1, { align: 'left', color: WHITE, bold: true, fill: GRAY_HDR });
  for (let c = 0; c < 5; c++) {
    cellText(fmtPct(sens.cols[c]), 1 + c, y, RH + 1, { align: 'center', color: WHITE, bold: true, fill: GRAY_HDR });
  }
  cellText('', 6, y, RH + 1, { stroke: false });
  y += RH + 1;

  for (let r = 0; r < 5; r++) {
    cellText(fmtPct(sens.rows[r]), 0, y, RH, { align: 'left', color: TXT_BLACK, bold: true, fill: GRAY_SUB });
    for (let c = 0; c < 5; c++) {
      const val = sens.grid[r][c];
      const isCenter = r === 2 && c === 2;
      cellText(isFinite(val) ? fmtUsd(val) : 'N/A', 1 + c, y, RH, {
        align: 'center',
        bold: isCenter,
        fill: isCenter ? YELLOW : null,
        color: isCenter ? TXT_BLACK : isFinite(val) ? (inputs.price > 0 ? (val >= inputs.price ? [20, 100, 62] : [165, 48, 42]) : TXT_BLACK) : [120, 120, 120],
      });
    }
    cellText('', 6, y, RH, { stroke: false });
    y += RH;
  }
  y += 6;

  // Row 78: INSTRUCTIONS & COLOR LEGEND
  sectionBanner('SOURCES & COLOR LEGEND');
  const notes = [
    'Blue values = inputs entered (assumptions, balance sheet items, share price)   |   Yellow cells = key base revenue & base-case sensitivity cell   |   Black = formulas   |   For learning, not investment advice',
    ...E.sourceLines(inputs),
  ];
  for (const line of notes) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(6.4); // a line too long for the table is set a little smaller, so it stays inside
    const size = 6.4 * Math.min(1, (CW - 14) / doc.getTextWidth(line));
    cellText(line, 0, y, 10.5, { align: 'left', color: [55, 65, 81], size, stroke: true, span: 7 });
    y += 10.5;
  }

  if (more) casesPage();
  const base = fileBase(inputs.companyName);
  doc.setProperties({ title: base, subject: 'Discounted cash flow analysis', creator: 'DCFella' });
  const fileName = `${base}.pdf`;
  doc.save(fileName);
  return fileName;

  // Page 2: three cases side by side, the weighted target, and the football field.
  function casesPage() {
    doc.addPage(); y = 26;
    const { cases, target, up, bars } = more, price = inputs.price > 0 ? inputs.price : null, H = 17;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(14.5); doc.setTextColor(...NAVY); doc.text(name, M, y + 12); y += 15;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(70, 80, 95);
    doc.text('Scenarios and Football Field  |  ($ in millions, except per share)', M, y + 8); doc.text(stamp, M + CW, y + 8, { align: 'right' }); y += 18;
    const W = [CW - 330, 110, 110, 110], X = [M, M + W[0], M + W[0] + 110, M + W[0] + 220];
    const box = (t, c, h, o = {}) => { rectCell(X[c], y, o.w || W[c], h, o.fill || null, true); doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(o.size || 9); doc.setTextColor(...(o.color || TXT_BLACK)); const a = c ? 'right' : 'left', w = o.w || W[c]; doc.text(String(t), o.mid ? X[c] + w / 2 : c ? X[c] + w - 6 : X[c] + 6, y + h * 0.66, { align: o.mid ? 'center' : a }); };
    const banner = t => { rectCell(M, y, CW, 17, NAVY, false); doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); doc.setTextColor(...WHITE); doc.text(t, M + 6, y + 11.6); y += 17; };
    const row = (label, get, o = {}) => { box(label, 0, H, { bold: o.bold, fill: o.fill }); cases.forEach((c, n) => box(get(c), n + 1, H, { bold: o.bold, fill: o.fill, color: typeof o.color === 'function' ? o.color(c) : o.color })); y += H; };
    banner('SCENARIOS  (blue = inputs)');
    box('', 0, H, { fill: GRAY_SUB }); cases.forEach((c, n) => box(c.name, n + 1, H, { bold: true, mid: true, color: WHITE, fill: BLUE_HDR })); y += H;
    row('Probability', c => (c.p * 100).toFixed(0) + '%', { color: TXT_BLUE });
    row('Revenue Growth Rate', c => fmtPct(c.i.g), { color: TXT_BLUE });
    row('EBITDA Margin', c => fmtPct(c.i.ebitda), { color: TXT_BLUE });
    row('Beta', c => Number(c.i.beta).toFixed(2), { color: TXT_BLUE });
    inputs.useExit ? row('Exit EBITDA Multiple', c => Number(c.i.mult).toFixed(1) + 'x', { color: TXT_BLUE }) : row('Terminal Growth Rate', c => fmtPct(c.i.g_tv), { color: TXT_BLUE });
    row('WACC', c => fmtPct(c.r.wacc)); row('Year 5 Free Cash Flow', c => fmtNum(c.r.rows[4].fcf)); row('Enterprise Value', c => fmtNum(c.r.ev)); row('Equity Value', c => fmtNum(c.r.eq));
    row('Implied Share Price', c => fmtUsd(c.r.ps), { bold: true, fill: GRAY_SUB });
    if (price) row('Upside / (Downside)', c => fmtPct(c.r.up), { color: c => (c.r.up >= 0 ? [22, 110, 68] : [170, 46, 40]) });
    y += 6; box('Probability-Weighted Target Price', 0, 24, { bold: true, color: WHITE, fill: NAVY, size: 10.5 }); box(fmtUsd(target) + (price && isFinite(up) ? `   (${up >= 0 ? '+' : ''}${fmtPct(up)} vs. ${fmtUsd(price)}${inputs.priceAt ? ` on ${inputs.priceAt.day}` : ''})` : ''), 1, 24, { w: 330, bold: true, fill: YELLOW, size: 10.5 }); y += 42;

    banner('FOOTBALL FIELD  -  Implied Share Price by Method'); y += 34;
    const all = [...bars.flatMap(b => [b.lo, b.hi]), ...(price ? [price] : []), ...(isFinite(target) ? [target] : [])], lo0 = Math.min(...all), hi0 = Math.max(...all), pad = (hi0 - lo0 || Math.abs(hi0) || 1) * 0.12;
    const raw = (hi0 - lo0 + pad * 2) / 5, mag = 10 ** Math.floor(Math.log10(raw)), stepV = [1, 2, 2.5, 5, 10].map(k => k * mag).find(k => k >= raw), lo = Math.floor((lo0 >= 0 ? Math.max(0, lo0 - pad) : lo0 - pad) / stepV) * stepV, hi = Math.ceil((hi0 + pad) / stepV) * stepV;
    const L = M + 176, Rr = M + CW - 14, sx = v => L + (v - lo) / (hi - lo) * (Rr - L), top = y, rowH = 54, bot = top + bars.length * rowH;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8);
    for (let v = lo; v <= hi + stepV / 1e6; v += stepV) { doc.setDrawColor(222, 226, 231); doc.setLineWidth(0.5); doc.line(sx(v), top, sx(v), bot); doc.setTextColor(110, 118, 128); doc.text((v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 2 }), sx(v), bot + 12, { align: 'center' }); }
    bars.forEach((b, n) => {
      const cy = top + n * rowH + rowH / 2, a = sx(b.lo), z = Math.max(sx(b.hi), a + 1.5);
      doc.setFillColor(...(b.id === 'cases' ? NAVY : BLUE_HDR)); doc.rect(a, cy - 11, z - a, 22, 'F');
      doc.setDrawColor(...WHITE); doc.setLineWidth(1.6); doc.line(sx(b.mid), cy - 11, sx(b.mid), cy + 11);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...TXT_BLACK); doc.text(b.long, M + 2, cy - 1); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(70, 80, 95); doc.text(`${fmtUsd(b.lo)} to ${fmtUsd(b.hi)}`, M + 2, cy + 10);
    });
    const mark = (v, t, color, above) => { const x = sx(v); doc.setDrawColor(...color); doc.setLineWidth(1.3); doc.setLineDashPattern(above ? [4, 3] : [], 0); doc.line(x, top - 8, x, bot); doc.setLineDashPattern([], 0); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...color); const w = doc.getTextWidth(t); doc.text(t, Math.max(M, Math.min(M + CW - w, x - w / 2)), above ? top - 21 : top - 11); };
    if (price) mark(price, `Price${inputs.priceAt ? ` on ${inputs.priceAt.day}` : ''} ${fmtUsd(price)}`, [170, 46, 40], true);
    if (isFinite(target)) mark(target, `Weighted target ${fmtUsd(target)}`, [22, 110, 68], false);
    y = bot + 34; doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90, 98, 110);
    doc.text(['White tick = base case for each method. The base case is the model on page 1. Bear and bull change only the blue rows above.', 'For learning, not investment advice.'], M, y, { lineHeightFactor: 1.5 });
  }
}
