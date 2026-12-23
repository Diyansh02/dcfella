// A working .xlsx, written by hand: every answer is a formula, linked to the blue inputs. No library, no server.
import { runCases, fieldBars, solve, CASE_NAMES } from './cases.js';

const NAVY = '1F3864', BLUE = '2E75B6', GRAY = 'D9D9D9', INPUT = '0000FF';
const F = { m: '#,##0.0;(#,##0.0)', p: '0.0%', p2: '0.00%', x: '0.00', f: '0.000', t: '0.0"x"', d: '"$"#,##0.00;-"$"#,##0.00', y: '0"E"', n: '0' };
const Y = ['C', 'D', 'E', 'F', 'G'];

// Returns [{ name, cols, cells: { A1: { v, f, s } } }]. v is the value the engine gets; Excel recalculates it on open.
export function buildWorkbook(i, E) {
  const r = solve(i, E), sens = E.templateSensitivity(i), at = {}, d = {}; let n = 1;
  const put = (o, ref, v, f, s = {}) => { o[ref] = { v, f, s }; };
  const bar = (o, t, last = 'G', fill = NAVY) => { for (let c = 65; c <= last.charCodeAt(0); c++) put(o, String.fromCharCode(c) + n, c === 65 ? t : null, null, { b: 1, color: 'FFFFFF', fill }); n++; };
  const inp = (k, label, fmt, v = Number(i[k]) || 0) => { at[k] = `$B$${n}`; put(d, 'A' + n, label); put(d, 'B' + n, v, null, { nf: F[fmt], color: INPUT }); n++; };
  const one = (k, label, fmt, v, f, s = {}) => { at[k] = `$B$${n}`; put(d, 'A' + n, label, null, { b: s.b, fill: s.fill }); put(d, 'B' + n, v, f, { nf: F[fmt], ...s }); n++; };
  const row = (k, label, fmt, vals, f, s = {}) => { at[k] = n; put(d, 'A' + n, label, null, { b: s.b, fill: s.fill }); if (s.fill) put(d, 'B' + n, null, null, { fill: s.fill }); Y.forEach((c, t) => put(d, c + n, vals[t], f(c, t, Y[t - 1]), { nf: F[fmt], ...s })); n++; };
  const A = k => at[k], Yr = (k, c) => c + at[k], all = k => `$C$${at[k]}:$G$${at[k]}`, x = k => r.rows.map(q => q[k]);

  put(d, 'A1', i.companyName || 'Company', null, { b: 1, sz: 16, color: NAVY }); put(d, 'A2', 'Discounted Cash Flow Analysis ($ in millions). Blue = inputs you can change, black = formulas.'); n = 4;
  put(d, 'A4', 'Projection Period (5 Years)', null, { b: 1 }); at.year = 4;
  Y.forEach((c, t) => put(d, c + 4, r.rows[t].year, t ? `${Y[t - 1]}4+1` : null, { nf: F.y, b: 1, color: 'FFFFFF', fill: BLUE, al: 'center' })); n = 6;
  bar(d, 'KEY ASSUMPTIONS');
  inp('rev', 'Revenue ($mm), last year', 'm'); inp('g', 'Revenue Growth Rate', 'p'); inp('ebitda', 'EBITDA Margin', 'p'); inp('da', 'D&A (% of Revenue)', 'p2'); inp('capex', 'CapEx (% of Revenue)', 'p2'); inp('nwc', 'Change in NWC (% of Revenue)', 'p2'); inp('tax', 'Tax Rate', 'p'); n++;
  bar(d, 'FREE CASH FLOW PROJECTION');
  row('R', 'Revenue', 'm', x('R'), (c, t, p) => `${t ? p + n : A('rev')}*(1+${A('g')})`, { b: 1 });
  row('ebitdaR', 'EBITDA', 'm', x('ebitda'), c => `${Yr('R', c)}*${A('ebitda')}`);
  row('daR', '   Less: D&A', 'm', x('da'), c => `${Yr('R', c)}*${A('da')}`);
  row('ebit', 'EBIT', 'm', x('ebit'), c => `${Yr('ebitdaR', c)}-${Yr('daR', c)}`, { b: 1 });
  row('taxes', '   Less: Taxes (on EBIT)', 'm', x('taxes'), c => `${Yr('ebit', c)}*${A('tax')}`);
  row('nopat', 'NOPAT (EBIAT)', 'm', x('nopat'), c => `${Yr('ebit', c)}-${Yr('taxes', c)}`, { b: 1 });
  row('daB', '   Plus: D&A', 'm', x('da'), c => Yr('daR', c));
  row('capexR', '   Less: CapEx', 'm', x('capex'), c => `${Yr('R', c)}*${A('capex')}`);
  row('dnwc', '   Less: Change in NWC', 'm', x('dnwc'), c => `${Yr('R', c)}*${A('nwc')}`);
  row('fcf', 'Unlevered Free Cash Flow', 'm', x('fcf'), c => `${Yr('nopat', c)}+${Yr('daB', c)}-${Yr('capexR', c)}-${Yr('dnwc', c)}`, { b: 1, fill: GRAY }); n++;
  bar(d, 'WACC BUILD');
  inp('rf', 'Risk-Free Rate (10-yr Treasury)', 'p2'); inp('erp', 'Equity Risk Premium', 'p2'); inp('beta', 'Beta', 'x'); inp('kd', 'Cost of Debt (pre-tax)', 'p2'); inp('dw', 'Debt / Total Capital', 'p');
  one('ke', 'Cost of Equity = Rf + Beta x ERP', 'p2', r.ke, `${A('rf')}+${A('beta')}*${A('erp')}`);
  one('kdt', 'Cost of Debt, after tax', 'p2', i.kd * (1 - i.tax), `${A('kd')}*(1-${A('tax')})`);
  one('wacc', 'WACC', 'p2', r.wacc, `${A('ke')}*(1-${A('dw')})+${A('kdt')}*${A('dw')}`, { b: 1, fill: GRAY }); n++;
  bar(d, 'TERMINAL VALUE');
  inp('g_tv', 'Terminal Growth Rate (g)', 'p2'); inp('mult', 'Exit EBITDA Multiple', 't'); inp('pick', 'Method to use (1 = Gordon growth, 2 = exit multiple)', 'n', i.useExit ? 2 : 1);
  one('tvG', 'Terminal Value, Gordon Growth', 'm', r.tvG, `IF(${A('wacc')}>${A('g_tv')},$G$${at.fcf}*(1+${A('g_tv')})/(${A('wacc')}-${A('g_tv')}),NA())`);
  one('tvM', 'Terminal Value, Exit Multiple', 'm', r.tvM, `$G$${at.ebitdaR}*${A('mult')}`); n++;
  bar(d, 'VALUATION SUMMARY');
  row('per', 'Discount Period (mid-year)', 'x', r.periods, (c, t, p) => t ? `${p}${n}+1` : null); d['C' + at.per].s.color = INPUT;
  row('df', 'Discount Factor', 'f', r.dfs, c => `1/(1+${A('wacc')})^${Yr('per', c)}`);
  row('pv', 'PV of FCF', 'm', r.pvs, c => `${Yr('fcf', c)}*${Yr('df', c)}`, { b: 1 });
  one('npv', 'PV of FCF, total = NPV(WACC, FCF) x (1 + WACC)^0.5', 'm', r.sumPv, `NPV(${A('wacc')},${all('fcf')})*(1+${A('wacc')})^0.5`);
  one('chk', 'Check: NPV less the sum of the row above (should be 0)', 'm', 0, `ROUND(${A('npv')}-SUM(${all('pv')}),6)`);
  one('pvG', 'PV of Terminal Value, Gordon Growth', 'm', r.pvTV_G, `${A('tvG')}/(1+${A('wacc')})^5`);
  one('pvM', 'PV of Terminal Value, Exit Multiple', 'm', r.pvTV_E, `${A('tvM')}/(1+${A('wacc')})^5`);
  one('evG', 'Enterprise Value, Gordon Growth', 'm', r.evG, `${A('npv')}+${A('pvG')}`, { b: 1 }); one('evM', 'Enterprise Value, Exit Multiple', 'm', r.evM, `${A('npv')}+${A('pvM')}`, { b: 1 }); n++;
  bar(d, 'EQUITY BRIDGE');
  one('ev', 'Enterprise Value, chosen method', 'm', r.ev, `IF(${A('pick')}=2,${A('evM')},${A('evG')})`, { b: 1 });
  inp('debt', '   Less: Total Debt', 'm'); inp('pref', '   Less: Preferred Stock', 'm'); inp('cash', '   Plus: Cash & Equivalents', 'm');
  one('eq', 'Implied Equity Value', 'm', r.eq, `${A('ev')}-${A('debt')}-${A('pref')}+${A('cash')}`, { b: 1 });
  inp('shares', 'Shares Outstanding (mm)', 'm');
  one('ps', 'Implied Share Price', 'd', r.ps, `IF(${A('shares')}>0,${A('eq')}/${A('shares')},0)`, { b: 1, fill: 'FFFF00' });
  inp('price', 'Current Share Price', 'd'); one('up', 'Upside / (Downside)', 'p', r.up, `IF(AND(${A('price')}>0,${A('shares')}>0),${A('ps')}/${A('price')}-1,0)`, { b: 1 }); n++;
  bar(d, 'SENSITIVITY: Implied Share Price, Gordon Growth (WACC down, terminal growth across)');
  const steps = [-0.01, -0.005, 0, 0.005, 0.01], C = ['B', 'C', 'D', 'E', 'F'], h = n, off = k => steps[k] ? (steps[k] > 0 ? '+' : '') + steps[k] : '';
  put(d, 'A' + h, 'WACC \\ g', null, { b: 1, color: 'FFFFFF', fill: '595959' }); C.forEach((c, k) => put(d, c + h, sens.cols[k], A('g_tv') + off(k), { nf: F.p2, b: 1, color: 'FFFFFF', fill: '595959' })); n++;
  const net = `-${A('debt')}-${A('pref')}+${A('cash')}`; at.g0 = n;
  steps.forEach((_, a) => { put(d, 'A' + n, sens.rows[a], A('wacc') + off(a), { nf: F.p2, b: 1, fill: GRAY, al: 'left' }); C.forEach((c, b) => { const w = `$A${n}`, g = `${c}$${h}`; put(d, c + n, isFinite(sens.grid[a][b]) ? sens.grid[a][b] : 'N/A', `IFERROR(IF(${w}>${g},(NPV(${w},${all('fcf')})*(1+${w})^0.5+$G$${at.fcf}*(1+${g})/(${w}-${g})/(1+${w})^5${net})/${A('shares')},"N/A"),"N/A")`, { nf: F.d, al: 'right', b: a === 2 && b === 2, fill: a === 2 && b === 2 ? 'FFFF00' : null }); }); n++; });
  n++; for (const t of [...E.sourceLines(i), 'Made with DCFella. For learning, not investment advice.']) put(d, 'A' + n++, t, null, { color: '7F7F7F' });
  const sheets = [{ name: 'DCF', cols: [54, 14, 13, 13, 13, 13, 13], cells: d }];

  const k = runCases(i, E); if (!k) return sheets;
  const o = {}, P = {}, D = q => 'DCF!' + at[q], V = ['B', 'C', 'D']; n = 1;
  put(o, 'A1', `${i.companyName || 'Company'}: Bear, Base and Bull`, null, { b: 1, sz: 16, color: NAVY }); put(o, 'A2', 'Base follows the DCF sheet. Change the blue numbers in Bear and Bull.'); n = 4;
  put(o, 'A4', 'SCENARIOS', null, { b: 1, color: 'FFFFFF', fill: NAVY }); V.forEach((c, a) => put(o, c + 4, CASE_NAMES[a], null, { b: 1, color: 'FFFFFF', fill: BLUE, al: 'center' })); n = 5;
  const line = (key, label, fmt, get, f, s = {}) => { P[key] = n; put(o, 'A' + n, label, null, { b: s.b, fill: s.fill }); V.forEach((c, a) => { const form = f(c, a); put(o, c + n, get(k.list[a]), form, { nf: F[fmt], color: form ? undefined : INPUT, ...s }); }); n++; };
  const own = (key, label, fmt) => line(key, label, fmt, c => Number(c.i[key]), (c, a) => a === 1 ? D(key) : null), at2 = (q, c) => c + P[q];
  line('p', 'Probability', 'p', c => c.p, (c, a) => a === 1 ? `1-B${n}-D${n}` : null);
  own('g', 'Revenue Growth Rate', 'p'); own('ebitda', 'EBITDA Margin', 'p'); own('beta', 'Beta', 'x'); own('g_tv', 'Terminal Growth Rate', 'p2'); own('mult', 'Exit EBITDA Multiple', 't');
  line('wacc', 'WACC', 'p2', c => c.r.wacc, c => `(${D('rf')}+${at2('beta', c)}*${D('erp')})*(1-${D('dw')})+${D('kd')}*(1-${D('tax')})*${D('dw')}`);
  line('k', 'Free cash flow per $1 of revenue', 'f', c => (c.i.ebitda - c.i.da) * (1 - c.i.tax) + c.i.da - c.i.capex - c.i.nwc, c => `(${at2('ebitda', c)}-${D('da')})*(1-${D('tax')})+${D('da')}-${D('capex')}-${D('nwc')}`);
  Y.forEach((_, t) => line('f' + t, `Free Cash Flow, year ${t + 1}`, 'm', c => c.r.rows[t].fcf, c => `${D('rev')}*(1+${at2('g', c)})^${t + 1}*${at2('k', c)}`));
  line('pv', 'PV of FCF', 'm', c => c.r.sumPv, c => `NPV(${at2('wacc', c)},${at2('f0', c)}:${at2('f4', c)})*(1+${at2('wacc', c)})^0.5`);
  line('tv', 'Terminal Value', 'm', c => c.i.useExit ? c.r.tvM : c.r.tvG, c => `IF(${D('pick')}=2,${D('rev')}*(1+${at2('g', c)})^5*${at2('ebitda', c)}*${at2('mult', c)},IF(${at2('wacc', c)}>${at2('g_tv', c)},${at2('f4', c)}*(1+${at2('g_tv', c)})/(${at2('wacc', c)}-${at2('g_tv', c)}),NA()))`);
  line('ev', 'Enterprise Value', 'm', c => c.r.ev, c => `${at2('pv', c)}+${at2('tv', c)}/(1+${at2('wacc', c)})^5`, { b: 1 });
  line('eq', 'Equity Value', 'm', c => c.r.eq, c => `${at2('ev', c)}-${D('debt')}-${D('pref')}+${D('cash')}`);
  line('ps', 'Implied Share Price', 'd', c => c.r.ps, c => `IF(${D('shares')}>0,${at2('eq', c)}/${D('shares')},0)`, { b: 1, fill: GRAY });
  line('up', 'Upside / (Downside)', 'p', c => c.r.up, c => `IF(AND(${D('price')}>0,${D('shares')}>0),${at2('ps', c)}/${D('price')}-1,0)`); n++;
  const solo = (label, fmt, v, f, s) => { put(o, 'A' + n, label, null, { b: 1 }); put(o, 'B' + n, v, f, { nf: F[fmt], b: 1, ...s }); n++; };
  const T = n; solo('Probability-Weighted Target Price', 'd', k.target, `SUMPRODUCT(B${P.p}:D${P.p},B${P.ps}:D${P.ps})`, { fill: 'FFFF00' }); solo('Target vs. share price', 'p', i.price > 0 ? k.up : 0, `IF(${D('price')}>0,B${T}/${D('price')}-1,0)`); n++;
  bar(o, 'FOOTBALL FIELD: Implied Share Price', 'D'); ['Method', 'Low', 'Base', 'High'].forEach((t, a) => put(o, 'ABCD'[a] + n, t, null, { b: 1, fill: GRAY, al: a ? 'right' : 'left' })); n++;
  const grid = `DCF!$B$${at.g0}:$F$${at.g0 + 4}`, ps = `B${P.ps}:D${P.ps}`, ex = s => `IF(${D('shares')}>0,(${D('npv')}+DCF!$G$${at.ebitdaR}*MAX(0,${D('mult')}${s})/(1+${D('wacc')})^5-${D('debt')}-${D('pref')}+${D('cash')})/${D('shares')},0)`;
  const forms = { cases: [`MIN(${ps})`, `C${P.ps}`, `MAX(${ps})`], grid: [`MIN(${grid})`, `DCF!$D$${at.g0 + 2}`, `MAX(${grid})`], exit: [ex('-2'), ex(''), ex('+2')] };
  fieldBars(i, E).forEach(b => { put(o, 'A' + n, b.long); [b.lo, b.mid, b.hi].forEach((v, a) => put(o, 'BCD'[a] + n, v, forms[b.id][a], { nf: F.d })); n++; });
  n++; put(o, 'A' + n, 'For learning, not investment advice.', null, { color: '7F7F7F' });
  sheets.push({ name: 'Cases', cols: [44, 15, 15, 15], cells: o });
  return sheets;
}

// ---------- the file itself ----------
const X = s => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function toXlsx(sheets) {
  const fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], nfs = [], xfs = [];
  const idx = (list, v) => { const p = list.indexOf(v); return p >= 0 ? p : list.push(v) - 1; };
  const style = s => {
    const font = idx(fonts, `<font>${s.b ? '<b/>' : ''}<sz val="${s.sz || 11}"/><color rgb="FF${s.color || '000000'}"/><name val="Calibri"/><family val="2"/></font>`);
    const fill = s.fill ? idx(fills, `<fill><patternFill patternType="solid"><fgColor rgb="FF${s.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0, nf = s.nf ? 164 + idx(nfs, s.nf) : 0;
    return idx(xfs, `<xf numFmtId="${nf}" fontId="${font}" fillId="${fill}" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"${s.al ? ` applyAlignment="1"><alignment horizontal="${s.al}"/></xf>` : '/>'}`);
  };
  style({});
  const xml = sheets.map((sh, q) => {
    const rows = {}; for (const [ref, c] of Object.entries(sh.cells)) { const [, col, row] = /^([A-Z]+)(\d+)$/.exec(ref); (rows[row] ||= []).push([col, ref, c]); }
    const cell = ([, ref, c]) => {
      const s = ` s="${style(c.s || {})}"`, f = c.f ? `<f>${X(c.f)}</f>` : '';
      if (c.v == null) return `<c r="${ref}"${s}/>`;
      if (typeof c.v === 'number') return isFinite(c.v) ? `<c r="${ref}"${s}>${f}<v>${c.v}</v></c>` : `<c r="${ref}"${s} t="e">${f}<v>#N/A</v></c>`;
      return f ? `<c r="${ref}"${s} t="str">${f}<v>${X(c.v)}</v></c>` : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${X(c.v)}</t></is></c>`;
    };
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0"${q ? '' : ' tabSelected="1"'} workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${sh.cols.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${Object.keys(rows).map(Number).sort((a, b) => a - b).map(r => `<row r="${r}">${rows[r].sort((a, b) => a[0] < b[0] ? -1 : 1).map(cell).join('')}</row>`).join('')}</sheetData><pageSetup orientation="portrait" fitToWidth="1" fitToHeight="1"/></worksheet>`;
  });
  const NS = 'http://schemas.openxmlformats.org', head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const files = {
    '[Content_Types].xml': `${head}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, q) => `<Override PartName="/xl/worksheets/sheet${q + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${head}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${head}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sheets.map((s, q) => `<sheet name="${s.name}" sheetId="${q + 1}" r:id="rId${q + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`,
    'xl/_rels/workbook.xml.rels': `${head}<Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((_, q) => `<Relationship Id="rId${q + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${q + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${head}<styleSheet xmlns="${NS}/spreadsheetml/2006/main"><numFmts count="${nfs.length}">${nfs.map((f, q) => `<numFmt numFmtId="${164 + q}" formatCode="${X(f)}"/>`).join('')}</numFmts><fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  xml.forEach((s, q) => { files[`xl/worksheets/sheet${q + 1}.xml`] = s; });
  return zip(files);
}

// A plain ZIP with nothing compressed. Small enough not to matter, and every spreadsheet app reads it.
function zip(files) {
  const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, date = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
  const enc = new TextEncoder(), parts = [], dir = []; let at = 0, dirSize = 0;
  for (const [name, text] of Object.entries(files)) {
    const nm = enc.encode(name), data = enc.encode(text), sum = crc(data);
    const rec = (sig, extra) => { const h = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let p = 0; const w2 = v => { h.setUint16(p, v, true); p += 2; }, w4 = v => { h.setUint32(p, v, true); p += 4; }; w4(sig); if (extra) w2(20); w2(20); w2(0x0800); w2(0); w2(time); w2(date); w4(sum); w4(data.length); w4(data.length); w2(nm.length); w2(0); if (extra) { w2(0); w2(0); w2(0); w4(0); w4(at); } return new Uint8Array(h.buffer); };
    const cd = rec(0x02014b50, true); dir.push(cd, nm); dirSize += cd.length + nm.length;
    const lh = rec(0x04034b50); parts.push(lh, nm, data); at += lh.length + nm.length + data.length;
  }
  const end = new DataView(new ArrayBuffer(22)), count = Object.keys(files).length; end.setUint32(0, 0x06054b50, true); end.setUint16(8, count, true); end.setUint16(10, count, true); end.setUint32(12, dirSize, true); end.setUint32(16, at, true);
  const all = [...parts, ...dir, new Uint8Array(end.buffer)], out = new Uint8Array(all.reduce((a, b) => a + b.length, 0)); let p = 0; for (const b of all) { out.set(b, p); p += b.length; } return out;
}

export function exportXlsx(i, E, base) {
  const url = URL.createObjectURL(new Blob([toXlsx(buildWorkbook(i, E))], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a'); a.href = url; a.download = `${base}.xlsx`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  return `${base}.xlsx`;
}
