// DCFella valuation engine. All money in $ millions, rates as decimals.

export const ERP = 0.0462;     // equity risk premium: Damodaran, NYU Stern, 1 Dec 2026 (the site uses the newest one it has collected)
export const RF = 0.0498;      // 10-yr US Treasury, 18 Dec 2026
export const RF_DATE = '18 Dec 2026';

// Synthetic rating from interest coverage: Damodaran's large-firm table, NYU Stern, January 2026
const SPREADS = [[8.5,'AAA',0.004],[6.5,'AA',0.0055],[5.5,'A+',0.007],[4.25,'A',0.0078],[3,'A-',0.0089],[2.5,'BBB',0.0111],
  [2.25,'BB+',0.0138],[2,'BB',0.0184],[1.75,'B+',0.0275],[1.5,'B',0.0321],[1.25,'B-',0.0509],[0.8,'CCC',0.0885],[0.65,'CC',0.1261],[0.2,'C',0.16],[-1e9,'D',0.19]];
export function rating(coverage){
  if(!isFinite(coverage)) return {r:'AAA',s:0.004};
  for(const [c,r,s] of SPREADS) if(coverage>=c) return {r,s};
  return {r:'D',s:0.19};
}

// The three starting guesses that move with the share price: beta after debt, the debt share, and a selling price in year five.
export function atPrice({price, shares, debt, cash, ebitda, bu, tax}){
  const mcap = Math.max(1, price*shares), de = debt/mcap, ev = mcap+debt-cash;
  const cur = ebitda>0 ? clamp(ev/Math.max(1,ebitda), 4, 40) : 14;
  return {mcap, de, ev, curEvEbitda: cur, beta: bu*(1+(1-tax)*de), wd: debt/(debt+mcap), exitMult: round(clamp(cur*0.85, 8, 20), 1)};
}

const sum=a=>a.reduce((x,y)=>x+y,0);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const med=a=>{const b=[...a].sort((x,y)=>x-y);return b.length?b[Math.floor(b.length/2)]:0};
const round=(x,d)=>Math.round(x*10**d)/10**d;
export {clamp};

// Group fine-grained sectors into compact screener chips
export function sectorGroup(sector=''){
  const s=sector.toLowerCase();
  if(s.includes('semiconductor')) return 'Semis';
  if(s.includes('software')||s.includes('it service')||s.includes('networking')||s.includes('hardware')||s.includes('cloud')||s.includes('internet')) return 'Tech';
  if(s.includes('pharma')||s.includes('medical')||s.includes('health')) return 'Health';
  if(s.includes('payment')) return 'Fintech';
  if(s.includes('oil')||s.includes('industrial')||s.includes('aerospace')||s.includes('machinery')||s.includes('logistics')||s.includes('telecom')) return 'Industrial';
  return 'Consumer';
}

export function computeWacc({rf, erp, beta, kd, tax, wd}){
  const w = clamp(wd, 0, 0.95);
  const ke = rf + beta * erp;
  const wacc = ke * (1 - w) + kd * (1 - tax) * w;
  return {ke, wacc: clamp(wacc, 0.04, 0.25)};
}

// ---------- Defaults from a company's filings ----------
export function defaults(c, rf=RF, erp=ERP){
  const h=c.h, L=h[h.length-1], n=h.length;
  const k=Math.min(5,n-1), F=h[n-1-k];
  const cagr = k>0 && F.rev>0 && L.rev>0 ? (L.rev/F.rev)**(1/k)-1 : 0.05;
  const m3 = h.slice(-3).map(y=>y.rev>0?y.ebit/y.rev:0).filter(isFinite);
  const margin = m3.length? sum(m3)/m3.length : 0.15;
  const medM = med(h.map(y=>y.rev>0?y.ebit/y.rev:0).filter(isFinite));
  // sales-to-capital: new revenue per $ of net reinvestment over the last k years
  let dRev=0, reinv=0;
  for(let i=n-k;i<n;i++){
    const y=h[i], p=h[i-1];
    dRev += y.rev-p.rev;
    const dn = (y.nwc!=null && p.nwc!=null) ? y.nwc-p.nwc : 0;
    reinv += (y.capex??0)-(y.da??0)+dn;
  }
  let s2c = reinv>0 && dRev>0 ? dRev/reinv : 4;
  s2c = clamp(s2c,0.4,6);
  const mcap = Math.max(1, c.price*c.shares);
  const cov = (c.int!=null && c.int>0) ? L.ebit/c.int : Infinity;
  const rt = rating(cov);
  const de = c.debt/mcap;
  const beta = c.bu*(1+(1-c.tax)*de);
  const {ke, wacc} = computeWacc({rf, erp, beta, kd: rf+rt.s, tax: c.tax, wd: c.debt/(c.debt+mcap)});
  const kd = rf+rt.s;
  const wd = c.debt/(c.debt+mcap);
  const g1 = clamp(cagr,-0.05,0.35);
  const dNop=(L.ebit-F.ebit)*(1-c.tax);
  const histIncr = reinv>0 ? dNop/reinv : Infinity;
  const daPct = L.rev>0 ? clamp((L.da??0)/L.rev, 0, 0.25) : 0.03;
  const capexPct = L.rev>0 ? clamp((L.capex??0)/L.rev, 0, 0.35) : 0.04;
  const sbcPct = L.rev>0 ? clamp((L.sbc??0)/L.rev, 0, 0.25) : 0;
  const ebitda0 = Math.max(1, L.ebit + (L.da??0));
  const ev0 = mcap + c.debt - c.cash;
  const curEvEbitda = L.ebit+(L.da??0)>0 ? clamp(ev0/ebitda0, 4, 40) : 14;
  // Reasonable mature exit multiple capped between 8x and 22x
  const exitMult = round(clamp(curEvEbitda*0.85, 8, 20), 1);

  return {
    g1: round(g1,3),
    gT: round(Math.min(0.03, rf-0.01),3),
    margin: round(margin,3),
    mT: round(Math.max(margin, medM),3),
    tax: c.tax,
    s2c: round(s2c,2),
    wacc: round(wacc,4),
    roicT: round(clamp(Math.max(wacc+0.04, 0.12),0.08,0.3),3),
    tvMethod: 'gordon',
    exitMult,
    sbcCost: 0,
    mos: 0.20,
    daPct: round(daPct,4),
    capexPct: round(capexPct,4),
    sbcPct: round(sbcPct,4),
    detail:{
      histIncr, cagr, k, beta, ke, kd, wd,
      rating: rt.r, spread: rt.s, cov, mcap, de, rf, erp,
      ev0, curEvEbitda, daPct, capexPct, sbcPct,
      netDebt: c.debt - c.cash,
      fcf0: (L.ocf??(L.ebit*(1-c.tax)+(L.da??0))) - (L.capex??0),
    }
  };
}

// ---------- Core 10-year Unlevered DCF ----------
// a: {g1, gT, margin, mT, tax, s2c, wacc, roicT, sbcCost?, tvMethod?, exitMult?, daPct?, capexPct?}
export function dcf(c, a){
  const N=10, L=c.h[c.h.length-1];
  const R0=L.rev, m0=a.margin;
  const daRatio = a.daPct!=null ? a.daPct : (L.rev>0 ? clamp((L.da??0)/L.rev, 0, 0.25) : 0.03);
  const sbcRate = a.sbcCost || 0;
  const rows=[];
  let R=R0, pv=0, cumPv=0, totalReinv=0;
  for(let t=1;t<=N;t++){
    const g = t<=5 ? a.g1 : a.g1 + (a.gT-a.g1)*(t-5)/5;
    const m = t<=5 ? m0+(a.mT-m0)*t/5 : a.mT;
    const Rn=R*(1+g);
    const ebitPreSbc=Rn*m;
    const sbc=Rn*sbcRate;
    const ebit=ebitPreSbc-sbc;
    const taxes=ebit*a.tax;
    const nopat=ebit-taxes;
    const da=Rn*daRatio;
    const reinv=(Rn-R)/a.s2c;
    // Decompose net reinvestment cleanly for educational transparency
    const impliedCapexPlusNwc = da + reinv;
    const fcf=nopat-reinv;
    const fcfMargin = Rn>0 ? fcf/Rn : 0;
    const df=1/(1+a.wacc)**(t-0.5);
    const pvRow=fcf*df;
    pv+=pvRow;
    cumPv+=pvRow;
    totalReinv+=reinv;
    rows.push({t,g,m,rev:Rn,ebitPreSbc,sbc,ebit,taxes,nopat,da,reinv,impliedCapexPlusNwc,fcf,fcfMargin,df,pv:pvRow,cumPv});
    R=Rn;
  }
  const last=rows[N-1];
  const nopat11=last.nopat*(1+a.gT);
  const reinvRate = a.gT>0 && a.roicT>0 ? a.gT/a.roicT : 0;
  const fcf11=nopat11*(1-reinvRate);
  const tvGordon = a.wacc>a.gT ? fcf11/(a.wacc-a.gT) : NaN;
  const ebitda10 = last.ebit + last.da;
  const exitMult = a.exitMult ?? 14;
  const tvExit = ebitda10 * exitMult;
  const tvMethod = a.tvMethod === 'exit' ? 'exit' : 'gordon';
  const tv = tvMethod === 'exit' ? tvExit : tvGordon;
  const pvTV = isFinite(tv) ? tv/(1+a.wacc)**(N-0.5) : NaN;
  const ev = pv + pvTV;
  const netDebt = (c.debt??0) - (c.cash??0);
  const eq = ev - netDebt;
  const ps = c.shares>0 ? eq/c.shares : NaN;
  const mos = clamp(a.mos ?? 0.20, 0, 0.5);
  const buyBelow = isFinite(ps) && ps>0 ? ps*(1-mos) : 0;
  const dN = last.nopat - (L.ebit*(1-a.tax));
  const roicNew = totalReinv>0 ? dN/totalReinv : NaN;
  return {
    rows, pvFCF:pv, tv, tvGordon, tvExit, tvMethod, ebitda10, exitMult,
    pvTV, ev, netDebt, eq, ps, buyBelow, mos,
    tvShare: isFinite(ev) && ev>0 ? pvTV/ev : NaN,
    fcf11, reinvRate, R0, roicNew, totalReinv,
  };
}

// ---------- Reverse DCF: what growth is the price assuming? ----------
export function impliedGrowth(c,a,price=c.price){
  let lo=-0.3, hi=1.0;
  const f=g=>dcf(c,{...a,g1:g}).ps-price;
  if(!isFinite(f(lo))||!isFinite(f(hi))) return NaN;
  if(f(lo)>0) return lo; if(f(hi)<0) return hi;
  for(let i=0;i<60;i++){const mid=(lo+hi)/2; if(f(mid)>0) hi=mid; else lo=mid;}
  return (lo+hi)/2;
}
export function impliedMargin(c,a,price=c.price){
  let lo=-0.2, hi=0.95;
  const f=m=>dcf(c,{...a,mT:m}).ps-price;
  if(!isFinite(f(lo))||!isFinite(f(hi))) return NaN;
  if(f(lo)>0) return lo; if(f(hi)<0) return hi;
  for(let i=0;i<60;i++){const mid=(lo+hi)/2; if(f(mid)>0) hi=mid; else lo=mid;}
  return (lo+hi)/2;
}
export function cagr10(a){
  let R=1; for(let t=1;t<=10;t++){const g=t<=5?a.g1:a.g1+(a.gT-a.g1)*(t-5)/5; R*=1+g;} return R**0.1-1;
}

// ---------- Scenario Preset helper ----------
export function presetAssumptions(c, kind='base', keepSbc=false){
  const d=defaults(c);
  const L=c.h[c.h.length-1];
  const sbcCost = keepSbc && L.rev>0 ? (L.sbc??0)/L.rev : 0;
  if(kind==='market'){
    const g=impliedGrowth(c,{...d,sbcCost});
    return {...d, g1: round(isFinite(g)?g:d.g1, 3), sbcCost};
  }
  if(kind==='bear'){
    return {...d, g1: round(clamp(d.g1*0.5-0.015,-0.1,0.5),3), mT: round(clamp(d.mT-0.03,-0.1,0.8),3), wacc: round(d.wacc+0.0075,4), sbcCost};
  }
  if(kind==='bull'){
    return {...d, g1: round(clamp(d.g1*1.3+0.02,-0.1,0.6),3), mT: round(clamp(d.mT+0.03,-0.1,0.8),3), wacc: round(Math.max(0.05,d.wacc-0.005),4), sbcCost};
  }
  return {...d, sbcCost};
}

// ---------- Sensitivity Matrices ----------
export function sensitivityWaccGt(c, a){
  const wSteps = [-0.01, -0.005, 0, 0.005, 0.01];
  const gSteps = [-0.01, -0.005, 0, 0.005, 0.01];
  const ws = wSteps.map(d => clamp(a.wacc+d, 0.04, 0.25));
  const gs = gSteps.map(d => clamp(a.gT+d, 0, 0.05));
  const grid = ws.map(w => gs.map(gT => {
    if(w <= gT + 0.005) return NaN;
    return dcf(c, {...a, wacc: w, gT, tvMethod:'gordon'}).ps;
  }));
  return {rows: ws, cols: gs, grid};
}

export function sensitivityGrowthMargin(c, a){
  const gSteps = [-0.06, -0.03, 0, 0.03, 0.06];
  const mSteps = [-0.04, -0.02, 0, 0.02, 0.04];
  const gs = gSteps.map(d => clamp(a.g1+d, -0.1, 0.6));
  const ms = mSteps.map(d => clamp(a.mT+d, -0.1, 0.85));
  const grid = gs.map(g1 => ms.map(mT => dcf(c, {...a, g1, mT}).ps));
  return {rows: gs, cols: ms, grid};
}

export function footballField(c, a){
  const bear = dcf(c, {...a, g1: clamp(a.g1-0.05,-0.1,0.6), mT: clamp(a.mT-0.03,-0.1,0.85), wacc: a.wacc+0.01}).ps;
  const base = dcf(c, a).ps;
  const bull = dcf(c, {...a, g1: clamp(a.g1+0.05,-0.1,0.6), mT: clamp(a.mT+0.03,-0.1,0.85), wacc: Math.max(0.045,a.wacc-0.01)}).ps;
  const gordon = dcf(c, {...a, tvMethod:'gordon'}).ps;
  const exit = dcf(c, {...a, tvMethod:'exit'}).ps;
  const mc = simulate(c, a, 600);
  return {
    items: [
      {label:'25th–75th range', lo: mc.p25, hi: mc.p75, mid: mc.p50, kind:'mc'},
      {label:'Bear → Bull', lo: bear, hi: bull, mid: base, kind:'scenario'},
      {label:'Gordon vs Exit EV/EBITDA', lo: Math.min(gordon, exit), hi: Math.max(gordon, exit), mid: base, kind:'method'},
    ],
    price: c.price,
    base, bear, bull, gordon, exit, mc,
  };
}

// ---------- Base rates ----------
export function bucket(revM){ return revM>=50000?'50+': revM>=10000?'10-50':'1-10'; }
export function pctAbove(dist,x){
  if(!dist||!isFinite(x)) return 0.5;
  const p=dist.p; let i=0; while(i<101 && p[i]<x) i++;
  return Math.max(0,(101-i)/101);
}

// ---------- Monte Carlo ----------
function randn(rng){let u=0,v=0;while(!u)u=rng();while(!v)v=rng();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);}
export function mulberry(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
export function simulate(c,a,n=2000,spread={g:0.04,m:0.03,w:0.0075,gT:0.005}){
  const rng=mulberry(42), out=[];
  for(let i=0;i<n;i++){
    const w=Math.max(0.04,a.wacc+spread.w*randn(rng));
    const gT=Math.min(Math.max(0,a.gT+spread.gT*(2*rng()-1)), w-0.01);
    const b={...a,g1:a.g1+spread.g*randn(rng),mT:clamp(a.mT+spread.m*randn(rng),-0.1,0.9),wacc:w,gT};
    const v=dcf(c,b).ps; if(isFinite(v)) out.push(v);
  }
  out.sort((x,y)=>x-y);
  const q=p=>out.length?out[Math.floor(p*(out.length-1))]:0;
  return {vals:out,p10:q(.1),p25:q(.25),p50:q(.5),p75:q(.75),p90:q(.9),pUnder:out.length?out.filter(v=>v>c.price).length/out.length:0};
}

// ---------- Lie detector ----------
export function checks(c,a,res,BR){
  const out=[]; const L=c.h[c.h.length-1];
  const add=(level,title,why)=>out.push({level,title,why});
  const dN=res.rows[9].nopat-L.ebit*(1-a.tax);
  const capIn=sum(res.rows.map(r=>r.reinv));
  const roicNew = capIn>0? dN/capIn : NaN;
  const hi=defaults(c).detail.histIncr;
  if(isFinite(roicNew) && roicNew>0.6 && a.g1>0.05 && (!isFinite(hi) || roicNew>1.5*hi))
    add('red','Growth that costs almost nothing',`Each $1 you have ${c.name} reinvest produces about ${(roicNew*100).toFixed(0)}¢ of new yearly profit. Very few businesses ever do that at scale. Lower the sales-to-capital ratio or the growth rate.`);
  if(a.g1>0.02 && capIn<=0)
    add('red','Growing without investing',`You have revenue growing, but no money going into new factories, servers or working capital. Growth has to be paid for somewhere.`);
  if(a.tvMethod!=='exit' && a.gT>=RF)
    add('red','Outgrowing the economy forever',`Your terminal growth (${pc(a.gT)}) is at or above the risk-free rate (${pc(RF)}). A company that grows faster than the economy forever would eventually become the economy.`);
  if(a.tvMethod!=='exit' && a.wacc-a.gT<0.025)
    add('yellow','Discount rate too close to growth',`WACC minus terminal growth is only ${pc(a.wacc-a.gT)}. Tiny changes now swing the value wildly, so the answer is mostly noise.`);
  if(res.tvShare>0.8)
    add('yellow','Most of the value is in the far future',`${Math.round(res.tvShare*100)}% of the value comes after year 10. You are really betting on what ${c.name} looks like in 2037 and beyond.`);
  const b=bucket(L.rev);
  const g10=cagr10(a), pg=pctAbove(BR.growth['10|'+b],g10);
  if(pg<0.03)
    add('red','Growth almost no company of this size has achieved',`Only ${Math.max(1,Math.round(pg*100))}% of US companies with ${lab(b)} in revenue grew faster than ${pc(g10)} a year over 10 years.`);
  else if(pg<0.12)
    add('yellow','Top-decile growth',`Only ${Math.round(pg*100)}% of comparable companies grew this fast for a decade. Possible, but you need a reason.`);
  const pm=pctAbove(BR.margin[b],a.mT);
  const best=Math.max(...c.h.map(y=>y.rev>0?y.ebit/y.rev:0).filter(isFinite));
  if(a.mT>best+0.08 && pm<0.1)
    add('yellow','Margins it has never had',`Your target margin (${pc(a.mT)}) is well above ${c.name}'s best year in a decade (${pc(best)}), and only ${Math.max(1,Math.round(pm*100))}% of large companies run margins that high.`);
  const sbc=L.rev>0?(L.sbc??0)/L.rev:0;
  if(sbc>0.04 && !a.sbcCost)
    add('yellow','Stock pay is being ignored',`${c.name} pays about ${pc(sbc)} of revenue in stock compensation. A DCF treats it as free, but it dilutes you. Turn on "Count stock pay as a cost" to fix this.`);
  if(L.ebit<0)
    add('yellow','Currently unprofitable',`${c.name} reported negative operating profit (${Math.round(L.ebit).toLocaleString()}M) in FY${L.fy}. Margin recovery assumptions carry extra risk.`);
  if(!out.length)
    add('green','The story hangs together','No internal contradictions found. That does not make it right, only consistent.');
  return {list:out,roicNew,g10,pg,pm};
}
const pc=x=>(x*100).toFixed(1)+'%';
const lab=b=>({'50+':'$50B+','10-50':'$10–50B','1-10':'$1–10B'})[b];

// ---------- Export full DCF as CSV ----------
export function dcfCsv(c, a, res){
  const lines = [];
  lines.push(`DCFella Model,${c.name} (${c.t}),FY${c.src.fy} 10-K,Prices as of ${RF_DATE}`);
  lines.push(`Current Price,${c.price.toFixed(2)},Fair Value / Share,${isFinite(res.ps)?res.ps.toFixed(2):''},Upside,${isFinite(res.ps)?((res.ps/c.price-1)*100).toFixed(1)+'%':''}`);
  lines.push(`Stage-1 Growth,${(a.g1*100).toFixed(2)}%,Target Margin,${(a.mT*100).toFixed(2)}%,S/C Ratio,${a.s2c.toFixed(2)},WACC,${(a.wacc*100).toFixed(2)}%,Terminal g,${(a.gT*100).toFixed(2)}%,TV Method,${res.tvMethod}`);
  lines.push('');
  lines.push(['Line Item ($M)', ...res.rows.map(r=>'Yr '+r.t)].join(','));
  const fmtR = fn => res.rows.map(r=>fn(r)).join(',');
  lines.push('Revenue,'+fmtR(r=>r.rev.toFixed(1)));
  lines.push('YoY Growth %,'+fmtR(r=>(r.g*100).toFixed(2)+'%'));
  lines.push('EBIT (pre-SBC),'+fmtR(r=>r.ebitPreSbc.toFixed(1)));
  lines.push('Stock-based comp,'+fmtR(r=>(-r.sbc).toFixed(1)));
  lines.push('EBIT,'+fmtR(r=>r.ebit.toFixed(1)));
  lines.push('EBIT Margin %,'+fmtR(r=>(r.m*100).toFixed(2)+'%'));
  lines.push('Taxes,'+fmtR(r=>(-r.taxes).toFixed(1)));
  lines.push('NOPAT,'+fmtR(r=>r.nopat.toFixed(1)));
  lines.push('D&A (est.),'+fmtR(r=>r.da.toFixed(1)));
  lines.push('Net Reinvestment,'+fmtR(r=>(-r.reinv).toFixed(1)));
  lines.push('Unlevered FCF,'+fmtR(r=>r.fcf.toFixed(1)));
  lines.push('FCF Margin %,'+fmtR(r=>(r.fcfMargin*100).toFixed(2)+'%'));
  lines.push('Discount Factor,'+fmtR(r=>r.df.toFixed(4)));
  lines.push('PV of FCF,'+fmtR(r=>r.pv.toFixed(1)));
  lines.push('');
  lines.push('Valuation Bridge ($M),Value');
  lines.push(`PV of Years 1-10 FCF,${res.pvFCF.toFixed(1)}`);
  lines.push(`Terminal Value (${res.tvMethod}),${isFinite(res.tv)?res.tv.toFixed(1):''}`);
  lines.push(`PV of Terminal Value,${isFinite(res.pvTV)?res.pvTV.toFixed(1):''}`);
  lines.push(`Enterprise Value,${isFinite(res.ev)?res.ev.toFixed(1):''}`);
  lines.push(`Less: Total Debt,${(-c.debt).toFixed(1)}`);
  lines.push(`Plus: Cash & ST Inv.,${c.cash.toFixed(1)}`);
  lines.push(`Equity Value,${isFinite(res.eq)?res.eq.toFixed(1):''}`);
  lines.push(`Diluted Shares (M),${c.shares.toFixed(1)}`);
  lines.push(`Implied Value / Share,${isFinite(res.ps)?res.ps.toFixed(2):''}`);
  return lines.join('\n');
}

// ---------- Your Excel template, exactly ----------
// Plain lines for the exported files: how old the numbers are and who they came from.
const monthOf = t => { const m = /^(\d{4})-(\d\d)-\d\d$/.exec(t || ''); return m ? `${['January','February','March','April','May','June','July','August','September','October','November','December'][m[2]-1]} ${m[1]}` : t; };
export function sourceLines(i){
  const f = i.from, w = i.priceAt, out = [];
  if (i.price > 0) out.push(w ? `Share price: ${w.day}, ${w.by === 'you' ? `typed in${w.site ? ` from ${w.site}` : ''}` : 'from Finnhub, for personal use only'}.` : 'Share price: typed in, with no date.');
  if (f) out.push(`Company figures: twelve months to ${monthOf(f.asof)}, from its ${f.form === 'yearly report' ? '' : 'SEC '}${f.form} filed in ${monthOf(f.filed)}. Any of them may have been changed by hand since.`);
  if (f?.fx) out.push(`It reports in ${f.cur}. Dollars use one rate for everything: ${f.fx}.`);
  if (f?.on) out.push(`Starting rates: US Treasury 10-year, ${monthOf(f.on)}${f.erpOn ? `. NYU Stern equity risk premium, ${monthOf(f.erpOn)}, ${f.land?.v ? `including ${(f.land.v * 100).toFixed(2)}% for the risk of ${f.land.name}, ` : ''}and industry averages, ${monthOf(f.fieldOn)}` : ''}. Growth is a guess.`);
  return out;
}

// i: {companyName?, startYear?, rev, g, ebitda, da, capex, nwc, tax, rf, erp, beta, kd, dw, g_tv, mult, debt, pref, cash, shares, price, useExit}
export function template(i){
  const startYear = Math.round(Number(i.startYear) || 2025);
  const rev0 = Math.max(0, Number(i.rev) || 0);
  const g = Number(i.g) || 0;
  const ebitdaM = Number(i.ebitda) || 0;
  const daP = Number(i.da) || 0;
  const capexP = Number(i.capex) || 0;
  const nwcP = Number(i.nwc) || 0;
  const tax = clamp(Number(i.tax) || 0, 0, 0.99);
  const rf = Number(i.rf) || 0;
  const erp = Number(i.erp) || 0;
  const beta = Number(i.beta) || 0;
  const kd = Number(i.kd) || 0;
  const dw = clamp(Number(i.dw) || 0, 0, 1);
  const g_tv = Number(i.g_tv) || 0;
  const mult = Number(i.mult) || 0;
  const debt = Number(i.debt) || 0;
  const pref = Number(i.pref) || 0;
  const cash = Number(i.cash) || 0;
  const shares = Math.max(0, Number(i.shares) || 0);
  const price = Math.max(0, Number(i.price) || 0);

  const yrs=[1,2,3,4,5]; let R=rev0; const rows=[];
  for(const t of yrs){
    R=R*(1+g);
    const ebitda=R*ebitdaM, da=R*daP, ebit=ebitda-da, tx=ebit*tax, nopat=ebit-tx;
    const capex=R*capexP, dnwc=R*nwcP, fcf=nopat+da-capex-dnwc;
    rows.push({year:startYear+t-1,t,g,ebitdaM,R,ebitda,da,ebit,taxes:tx,nopat,capex,dnwc,fcf});
  }
  const ke=rf+beta*erp, waccRaw=ke*(1-dw)+kd*(1-tax)*dw;
  const wacc = waccRaw;
  const periods = [0.5,1.5,2.5,3.5,4.5];
  const dfs = periods.map(p => (1+wacc) > 0 ? 1/(1+wacc)**p : NaN);
  const pvs = rows.map((r,k) => r.fcf*dfs[k]);
  const sumPv = pvs.every(isFinite) ? sum(pvs) : NaN;
  const validGordon = (1+wacc) > 0 && (wacc - g_tv) > 1e-6;
  const tvG = validGordon ? rows[4].fcf*(1+g_tv)/(wacc-g_tv) : NaN;
  const tvM = rows[4].ebitda*mult;
  const pvTV_G = isFinite(tvG) && (1+wacc)>0 ? tvG/(1+wacc)**5 : NaN;
  const pvTV_E = isFinite(tvM) && (1+wacc)>0 ? tvM/(1+wacc)**5 : NaN;
  const evG = isFinite(sumPv) && isFinite(pvTV_G) ? sumPv+pvTV_G : NaN;
  const evM = isFinite(sumPv) && isFinite(pvTV_E) ? sumPv+pvTV_E : NaN;
  const ev = i.useExit ? evM : evG;
  const eq = isFinite(ev) ? ev-debt-pref+cash : NaN;
  const ps = shares>0 && isFinite(eq) ? eq/shares : 0;
  const up = price>0 && shares>0 && isFinite(ps) ? ps/price-1 : 0;
  const tvShare = isFinite(ev) && ev>0 ? (i.useExit ? pvTV_E : pvTV_G)/ev : NaN;
  return {
    rows, periods, dfs, pvs, sumPv,
    ke, wacc, tvG, tvM, pvTV_G, pvTV_E,
    evG, evM, ev, eq, ps, up, tvShare,
    validGordon,
    waccError: (1+wacc) <= 0 ? 'WACC must be greater than -100%.' : null,
    tvError: wacc <= g_tv ? 'Terminal growth (g) must be below WACC for Gordon Growth.' : null,
    sharesError: shares <= 0 ? 'Enter diluted shares > 0 to compute value per share.' : null,
  };
}

// 5x5 Sensitivity matrix matching attached Excel rows 70-75 exactly (WACC vs Terminal g)
export function templateSensitivity(i){
  const base = template(i);
  const steps = [-0.01, -0.005, 0, 0.005, 0.01];
  const wRows = steps.map(d => base.wacc + d);
  const gCols = steps.map(d => (Number(i.g_tv) || 0) + d);
  const debt = Number(i.debt) || 0;
  const pref = Number(i.pref) || 0;
  const cash = Number(i.cash) || 0;
  const shares = Math.max(0, Number(i.shares) || 0);
  const grid = wRows.map(w => gCols.map(gt => {
    if (shares <= 0 || (1+w) <= 0 || (w - gt) <= 1e-6) return NaN;
    const pvFcf = base.rows.reduce((acc, r, k) => acc + r.fcf / (1+w)**base.periods[k], 0);
    const tv = base.rows[4].fcf * (1+gt) / (w - gt);
    const ev = pvFcf + tv / (1+w)**5;
    return (ev - debt - pref + cash) / shares;
  }));
  return { rows: wRows, cols: gCols, grid, baseWacc: base.wacc, baseG: Number(i.g_tv) || 0 };
}
