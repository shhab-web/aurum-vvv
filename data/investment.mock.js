/* ==========================================================================
   MOCK DATA — Investment & Portfolio module
   Everything here is fabricated for demonstration. Fund names are fictional;
   BTC/ETH are real assets but every price, quantity and return is invented.
   Registered on the mock API only; with AURUM_CONFIG.api.baseUrl set, this file
   is never consulted. Shapes: backend-integration/models/investment-*.json
   ========================================================================== */
(function(){
  const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const hash = s => Array.from(s).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const DAY = 86400000, END = Date.UTC(2026, 6, 18);
  const iso = ms => new Date(ms).toISOString().slice(0, 10);

  const ASSETS = [
    { symbol:'NGEF', name:'Nova Global Equity Fund',        class:'equities',    price:48.62,  qty:820,  avg:41.2 },
    { symbol:'AULC', name:'Atlas US Large Cap ETF',         class:'equities',    price:212.4,  qty:96,   avg:188.9 },
    { symbol:'MEMK', name:'Meridian Emerging Markets ETF',  class:'equities',    price:37.15,  qty:540,  avg:39.8 },
    { symbol:'HTBF', name:'Harbor Treasury Bond Fund',      class:'bonds',       price:98.3,   qty:300,  avg:99.6 },
    { symbol:'CCBE', name:'Crest Corporate Bond ETF',       class:'bonds',       price:104.75, qty:210,  avg:101.2 },
    { symbol:'BTC',  name:'Bitcoin',                        class:'crypto',      price:67420,  qty:0.62, avg:48200 },
    { symbol:'ETH',  name:'Ethereum',                       class:'crypto',      price:3350,   qty:6.4,  avg:2480 },
    { symbol:'SRET', name:'Summit Real Estate Trust',       class:'real_assets', price:61.9,   qty:380,  avg:57.3 },
    { symbol:'GBLT', name:'Gold Bullion Tracker',           class:'real_assets', price:187.2,  qty:110,  avg:172.5 }
  ];
  const UNIVERSE = [
    { symbol:'NVTF', name:'Nova Tech Innovators ETF',  price:54.2,  change_24h: 0.84 },
    { symbol:'GRNE', name:'Green Energy Index ETF',    price:28.9,  change_24h:-0.42 },
    { symbol:'HLTH', name:'Meridian Healthcare ETF',   price:73.8,  change_24h: 0.31 },
    { symbol:'WBIF', name:'Wide Bond Income Fund',     price:21.3,  change_24h: 0.05 },
    { symbol:'SOL',  name:'Solana',                    price:168.4, change_24h:-1.12 },
    { symbol:'BNB',  name:'BNB',                       price:598.7, change_24h: 0.62 }
  ];
  const CASH = 18450.32;

  function series(symbol, price, n, vol){
    const r = rng(hash(symbol)), out = [price];
    for(let i = 1; i < n; i++) out.unshift(+(out[0] * (1 + (r() - 0.5) * vol)).toFixed(price < 10 ? 4 : 2));
    return out;
  }
  const holdings = ASSETS.map(a => {
    const r = rng(hash(a.symbol) + 3), value = a.qty * a.price, cost = a.qty * a.avg;
    return { id:'h_' + a.symbol, symbol:a.symbol, name:a.name, class:a.class, quantity:a.qty, avg_cost:a.avg, price:a.price,
             value:+value.toFixed(2), cost_basis:+cost.toFixed(2), pl:+(value - cost).toFixed(2), pl_pct:+((value - cost) / cost * 100).toFixed(2),
             day_change_pct:+((r() - 0.45) * 2.4).toFixed(2), price_history:series(a.symbol, a.price, 30, a.class === 'crypto' ? 0.05 : 0.014) };
  });
  const invested = holdings.reduce((s, h) => s + h.value, 0), total = invested + CASH;
  holdings.forEach(h => { h.weight = +(h.value / total * 100).toFixed(2); });

  /* ---- transactions ---- */
  function makeTx(){
    const r = rng(2026), types = ['buy','buy','buy','sell','dividend','deposit','withdrawal','fee'], out = []; let day = END;
    for(let i = 0; i < 48; i++){
      const type = types[Math.floor(r() * types.length)], a = ASSETS[Math.floor(r() * ASSETS.length)];
      const qty = a.price > 1000 ? +(0.01 + r() * 0.1).toFixed(3) : (a.price > 100 ? +(1 + r() * 8).toFixed(1) : Math.round(10 + r() * 90));
      let amount, symbol = a.symbol, name = a.name, price = a.price, q = qty;
      if(type === 'buy') amount = -(qty * price); else if(type === 'sell') amount = qty * price;
      else if(type === 'dividend'){ amount = +(40 + r() * 260).toFixed(2); q = null; price = null; }
      else { symbol = null; name = null; q = null; price = null; amount = (type === 'deposit' ? 1 : -1) * Math.round(500 + r() * 6000); if(type === 'fee') amount = -(2 + r() * 25); }
      const roll = r();
      out.push({ id:'tx_' + (1000 + i), date:iso(day), type, symbol, name, quantity:q, price, amount:+amount.toFixed(2), status: roll < 0.9 ? 'completed' : (roll < 0.98 ? 'pending' : 'failed') });
      day -= Math.floor(1 + r() * 5) * DAY;
    }
    return out;
  }
  const transactions = makeTx();

  /* ---- performance (cumulative % return, rebased to 0 at the start) ---- */
  const RANGES = {
    '1m':  { n:30, step:DAY,       port:2.1,  bench:1.6 },
    '3m':  { n:13, step:7 * DAY,   port:5.4,  bench:4.1 },
    '6m':  { n:26, step:7 * DAY,   port:9.8,  bench:7.5 },
    '1y':  { n:12, step:30 * DAY,  port:14.2, bench:11.0 },
    'all': { n:24, step:30 * DAY,  port:26.5, bench:20.3 }
  };
  function perf(range){
    const c = RANGES[range] || RANGES['3m'], r = rng(hash(range)), labels = [], p = [], b = [];
    for(let i = 0; i < c.n; i++){
      const k = i / (c.n - 1);
      labels.push(iso(END - (c.n - 1 - i) * c.step));
      p.push(i === 0 ? 0 : (i === c.n - 1 ? c.port : +(c.port * k + (r() - 0.5) * c.port * 0.35 * Math.sin(Math.PI * k)).toFixed(2)));
      b.push(i === 0 ? 0 : (i === c.n - 1 ? c.bench : +(c.bench * k + (r() - 0.5) * c.bench * 0.3 * Math.sin(Math.PI * k)).toFixed(2)));
    }
    return { range, labels, portfolio_pct:p, benchmark_pct:b, benchmark_name:'Reference index (mock)' };
  }

  const dayChange = holdings.reduce((s, h) => s + h.value * h.day_change_pct / 100, 0);
  const summary = () => ({ currency:'USD', as_of:iso(END), total_value:+total.toFixed(2), invested:+invested.toFixed(2), cash:CASH,
    day_change_value:+dayChange.toFixed(2), day_change_pct:+(dayChange / total * 100).toFixed(2),
    unrealized_pl:+holdings.reduce((s, h) => s + h.pl, 0).toFixed(2),
    unrealized_pl_pct:+(holdings.reduce((s, h) => s + h.pl, 0) / holdings.reduce((s, h) => s + h.cost_basis, 0) * 100).toFixed(2) });

  const allocation = () => {
    const by = {}; holdings.forEach(h => { by[h.class] = (by[h.class] || 0) + h.value; }); by.cash = CASH;
    return { by_class:Object.keys(by).map(k => ({ class:k, value:+by[k].toFixed(2), percent:+(by[k] / total * 100).toFixed(2) })),
             by_asset:holdings.map(h => ({ symbol:h.symbol, class:h.class, value:h.value, percent:h.weight })).concat([{ symbol:'USD', class:'cash', value:CASH, percent:+(CASH / total * 100).toFixed(2) }]) };
  };

  const activity = () => {
    const ev = transactions.slice(0, 14).map(t => ({ id:'ev_' + t.id, ts:t.date + 'T10:00:00Z', kind:t.type, symbol:t.symbol, quantity:t.quantity, amount:t.amount }));
    ev.push({ id:'ev_rb1', ts:'2026-07-01T08:00:00Z', kind:'rebalance' }, { id:'ev_al1', ts:'2026-07-09T14:20:00Z', kind:'alert', symbol:'BTC' }, { id:'ev_al2', ts:'2026-06-24T09:05:00Z', kind:'alert', symbol:'ETH' });
    return ev.sort((a, b) => b.ts.localeCompare(a.ts));
  };

  const reports = () => [
    { id:'r1', type:'monthly_statement', period:'2026-06', generated_at:'2026-07-02T06:00:00Z', status:'ready' },
    { id:'r2', type:'monthly_statement', period:'2026-05', generated_at:'2026-06-02T06:00:00Z', status:'ready' },
    { id:'r3', type:'monthly_statement', period:'2026-04', generated_at:'2026-05-02T06:00:00Z', status:'ready' },
    { id:'r4', type:'performance',       period:'2026-Q2', generated_at:'2026-07-05T09:30:00Z', status:'ready' },
    { id:'r5', type:'tax_summary',       period:'2025',    generated_at:'2026-02-10T12:00:00Z', status:'ready' },
    { id:'r6', type:'monthly_statement', period:'2026-07', generated_at:'2026-07-18T06:00:00Z', status:'processing' }
  ];

  /* watchlist = a per-user preference; the mock keeps it in localStorage */
  const WKEY = 'aurum_mock_watchlist';
  const wl = () => { try{ return JSON.parse(localStorage.getItem(WKEY)) || ['NVTF', 'SOL', 'GRNE']; }catch(e){ return ['NVTF', 'SOL', 'GRNE']; } };
  const watchlist = () => { const s = wl(); return { items:UNIVERSE.filter(u => s.includes(u.symbol)), available:UNIVERSE.filter(u => !s.includes(u.symbol)) }; };

  AurumAPI.mock('GET /investment/summary',      () => summary());
  AurumAPI.mock('GET /investment/performance',  q => perf(q.range || '3m'));
  AurumAPI.mock('GET /investment/allocation',   () => allocation());
  AurumAPI.mock('GET /investment/holdings',     () => holdings);
  AurumAPI.mock('GET /investment/transactions', () => transactions);
  AurumAPI.mock('GET /investment/activity',     () => activity());
  AurumAPI.mock('GET /investment/reports',      () => reports());
  AurumAPI.mock('GET /investment/watchlist',    () => watchlist());
  AurumAPI.mock('POST /investment/watchlist',   (q, body) => {
    let s = wl(); s = body.action === 'remove' ? s.filter(x => x !== body.symbol) : (s.includes(body.symbol) ? s : s.concat(body.symbol));
    try{ localStorage.setItem(WKEY, JSON.stringify(s)); }catch(e){}
    return watchlist();
  });
})();
