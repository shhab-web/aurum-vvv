/* ==========================================================================
   AURUM — API layer (window.AurumAPI)

   Every dynamic part of the template (dashboard, watchlist, blockchain feed,
   blog, newsletter, notifications, contact form) talks to THIS file only:

       AurumAPI.get('/dashboard/stats').then(render)
       AurumAPI.post('/newsletter/subscribe', { email, consent:true })

   - AURUM_CONFIG.api.baseUrl === null  -> answered locally by the mock below
     (realistic, deterministic demo data shaped exactly like
     backend-integration/models/*.json).
   - AURUM_CONFIG.api.baseUrl = 'https://api.client.com/api' -> the SAME calls
     are sent to your real backend with fetch(). No page code changes.

   Endpoint list: backend-integration/02-suggested-api-endpoints.txt
   ========================================================================== */
(function(){

  const cfg = (window.AURUM_CONFIG && window.AURUM_CONFIG.api) || {};
  const LANGS = ['en','ar','zh','hi','fr'];
  const START = Date.now();

  /* ---------- tiny deterministic helpers (mock only) ---------- */
  function rng(seed){
    let a = seed >>> 0;
    return function(){
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const hex = (r, n)=> Array.from({ length:n }, ()=> '0123456789abcdef'[Math.floor(r() * 16)]).join('');
  const wait = ms => new Promise(res => setTimeout(res, ms));
  const iso = ms => new Date(ms).toISOString();

  /* multi-language object built from the i18n dictionary — the same
     {en,ar,zh,hi,fr} shape a real CMS/backend should return */
  function ml(key){
    const o = {};
    LANGS.forEach(l => { o[l] = (translations[l] && translations[l][key]) || (translations.en && translations.en[key]) || ''; });
    return o;
  }

  /* ---------- dashboard ---------- */
  function stats(){
    return {
      total_balance:     { value:248904.12, prefix:'$', decimals:2, change_percent:4.8,  trend:'up',   sparkline:[12,14,13,17,16,20,22,21,25,27,26,30] },
      monthly_pl:        { value:18420,     prefix:'$', decimals:0, change_percent:12.5, trend:'up',   sparkline:[8,10,9,11,10,14,13,16,15,19,18,22] },
      active_positions:  { value:27,        change_absolute:3,                          trend:'up',   sparkline:[20,19,22,21,24,23,25,24,26,25,27,27] },
      connected_wallets: { value:3,                                                     trend:'flat', sparkline:[3,3,3,3,3,3,3,3,3,3,3,3] }
    };
  }

  function performance(range){
    const END = 248904, endDate = Date.UTC(2026, 6, 18);
    const map = {
      '7d':  { n:7,  step:86400000,      start:241200 },
      '30d': { n:30, step:86400000,      start:226800 },
      '90d': { n:13, step:7 * 86400000,  start:204000 },
      '1y':  { n:12, step:30 * 86400000, start:182000 }
    };
    const c = map[range] || map['30d'];
    const r = rng(c.n * 97 + range.length);
    const values = [], labels = [];
    for(let i = 0; i < c.n; i++){
      const base = c.start + (END - c.start) * (i / (c.n - 1));
      values.push(i === c.n - 1 ? END : Math.round(base + (r() - 0.5) * 0.03 * END));
      labels.push(new Date(endDate - (c.n - 1 - i) * c.step).toISOString().slice(0, 10));
    }
    return { range: map[range] ? range : '30d', labels, values, currency:'USD' };
  }

  function allocation(){
    return { assets:[ {symbol:'BTC',percent:38}, {symbol:'ETH',percent:27}, {symbol:'SOL',percent:14}, {symbol:'USDC',percent:15}, {symbol:'Other',percent:6} ] };
  }

  function health(){
    return {
      risk_score: 54, risk_level: 'moderate', diversification_score: 78,
      insights: [
        { id:'i1', severity:'warning', text: ml('ins_1') },
        { id:'i2', severity:'positive', text: ml('ins_2') },
        { id:'i3', severity:'info',    text: ml('ins_3') }
      ]
    };
  }

  function transactions(){
    const r = rng(42);
    const assets = ['BTC','ETH','SOL','USDC','BNB','LINK'];
    const scale = { BTC:[0.01,0.2], ETH:[0.2,4], SOL:[5,200], USDC:[100,8000], BNB:[1,20], LINK:[20,400] };
    const types = ['buy','sell','swap','deposit'];
    const out = []; let day = Date.UTC(2026, 6, 18);
    for(let i = 0; i < 36; i++){
      const type = types[Math.floor(r() * 4)];
      let asset = assets[Math.floor(r() * assets.length)];
      const [lo, hi] = scale[asset];
      let amount = +(lo + r() * (hi - lo)).toFixed(asset === 'BTC' ? 3 : (asset === 'USDC' ? 0 : 2));
      let label = asset;
      if(type === 'swap'){ const to = asset === 'USDC' ? 'ETH' : 'USDC'; label = asset + ' → ' + to; }
      const signed = (type === 'sell') ? -amount : amount;
      const roll = r();
      out.push({
        id: [hex(r,8), hex(r,4), hex(r,4), hex(r,4), hex(r,12)].join('-'),
        date: new Date(day).toISOString().slice(0, 10),
        type, asset: label, symbol: asset,
        amount_raw: signed,
        amount_display: (signed > 0 ? '+' : '-') + Math.abs(signed) + ' ' + asset,
        status: roll < 0.8 ? 'completed' : (roll < 0.93 ? 'pending' : 'failed')
      });
      day -= Math.floor(r() * 2 + (r() < 0.4 ? 1 : 0)) * 86400000;
    }
    return out;
  }

  /* watchlist keeps state so repeated calls look like a live feed */
  const WL = [
    { symbol:'BTC',  name:'Bitcoin',   price:67420.5, change_24h: 2.41 },
    { symbol:'ETH',  name:'Ethereum',  price:3350.2,  change_24h: 1.18 },
    { symbol:'SOL',  name:'Solana',    price:168.42,  change_24h:-1.10 },
    { symbol:'BNB',  name:'BNB',       price:598.7,   change_24h: 0.62 },
    { symbol:'LINK', name:'Chainlink', price:14.83,   change_24h: 3.27 },
    { symbol:'XRP',  name:'XRP',       price:0.5214,  change_24h:-0.48 }
  ].map((a, idx) => {
    const r = rng(idx + 5);
    a.sparkline = Array.from({ length:24 }, (_, i) => +(a.price * (1 + Math.sin(i / 3 + idx) * 0.012 + (r() - 0.5) * 0.006)).toFixed(a.price < 10 ? 4 : 2));
    return a;
  });
  function tickWatchlist(){
    WL.forEach(a => {
      const step = (Math.random() - 0.48) * 0.0035;
      a.price = +(a.price * (1 + step)).toFixed(a.price < 10 ? 4 : 2);
      a.change_24h = +(a.change_24h + step * 100).toFixed(2);
      a.sparkline.push(a.price); a.sparkline.shift();
      a.direction = step >= 0 ? 'up' : 'down';
    });
    return WL.map(a => Object.assign({}, a, { sparkline: a.sparkline.slice() }));
  }

  function notifications(){
    const now = Date.now();
    return [
      { id:'n1', type:'alert',    text: ml('notif_n1'), created_at: iso(now - 5 * 60000),        read:false },
      { id:'n2', type:'deposit',  text: ml('notif_n2'), created_at: iso(now - 2 * 3600000),      read:false },
      { id:'n3', type:'security', text: ml('notif_n3'), created_at: iso(now - 26 * 3600000),     read:true  },
      { id:'n4', type:'report',   text: ml('notif_n4'), created_at: iso(now - 50 * 3600000),     read:true  }
    ];
  }

  /* ---------- blockchain ---------- */
  const BASE_BLOCK = 20584310, BLOCK_MS = 12000, TX_MS = 1800;
  const latestBlock = ()=> BASE_BLOCK + Math.floor((Date.now() - START) / BLOCK_MS);
  const latestTx = ()=> Math.floor((Date.now() - START) / TX_MS);
  function blockAt(n){
    const r = rng(n);
    return { number:n, hash:'0x' + hex(r, 64), validator:'0x' + hex(r, 40), tx_count:120 + Math.floor(r() * 180),
             gas_used_percent:40 + Math.floor(r() * 55), timestamp: iso(START + (n - BASE_BLOCK) * BLOCK_MS) };
  }
  function txAt(i){
    const r = rng(i + 900000);
    return { hash:'0x' + hex(r, 64), from:'0x' + hex(r, 40), to:'0x' + hex(r, 40),
             value_eth: +(r() * r() * 12).toFixed(4), status: r() < 0.96 ? 'success' : 'failed', timestamp: iso(START + i * TX_MS) };
  }
  const gasAt = (offsetMs) => { const t = (Date.now() + (offsetMs || 0)) / 1000; return +(18 + 6 * Math.sin(t / 900) + 2 * Math.sin(t / 60)).toFixed(1); };
  const ETH_USD = 3350;
  function gas(){
    const avg = gasAt(0);
    return { low:+(avg * 0.82).toFixed(1), average:avg, fast:+(avg * 1.4).toFixed(1), eth_price_usd:ETH_USD,
             history: Array.from({ length:24 }, (_, i) => gasAt(-(23 - i) * 300000)), updated_at: iso(Date.now()) };
  }
  function networkStats(){
    const g = gasAt(0), now = Date.now();
    return {
      total_transactions: 184.2,
      total_transactions_exact: 184213576 + Math.floor((now - START) / 80),
      active_wallets: 62400 + Math.round(Math.sin(now / 20000) * 40),
      avg_gas_price: +(g * 21000 * 1e-9 * ETH_USD).toFixed(2),
      avg_block_time_seconds: +(12 + Math.sin(now / 9000) * 0.15).toFixed(1),
      latest_block: latestBlock(),
      updated_at: iso(now)
    };
  }

  /* ---------- blog ---------- */
  const CATS = { product:'post1_tag', markets:'post2_tag', security:'post3_tag', ai:'post4_tag', guide:'post5_tag', company:'post6_tag' };
  const AUTHORS = [
    { name:'Layla Karim',    initials:'LK', role:'team_role1' },
    { name:'Daniel Moreau',  initials:'DM', role:'team_role2' },
    { name:'Aisha Suleiman', initials:'AS', role:'team_role3' },
    { name:'Rohan Thakur',   initials:'RT', role:'team_role4' }
  ];
  const POSTS = [
    ['p0', 'ai',       'blog_feat_title', 'blog_feat_desc', '2026-07-14', 8, 2, true],
    ['p1', 'product',  'post1_title', 'post1_desc', '2026-07-10', 4, 1],
    ['p2', 'markets',  'post2_title', 'post2_desc', '2026-07-06', 6, 0],
    ['p3', 'security', 'post3_title', 'post3_desc', '2026-06-29', 5, 1],
    ['p4', 'ai',       'post4_title', 'post4_desc', '2026-06-21', 9, 2],
    ['p5', 'guide',    'post5_title', 'post5_desc', '2026-06-15', 7, 3],
    ['p6', 'company',  'post6_title', 'post6_desc', '2026-06-08', 3, 0],
    ['p7', 'security', 'post7_title', 'post7_desc', '2026-06-02', 6, 1],
    ['p8', 'markets',  'post8_title', 'post8_desc', '2026-05-27', 5, 0],
    ['p9', 'product',  'post9_title', 'post9_desc', '2026-05-19', 4, 3],
    ['p10','guide',    'post10_title','post10_desc','2026-05-11', 8, 3]
  ];
  function posts(){
    return POSTS.map(([id, cat, tk, dk, date, minutes, author, featured]) => ({
      id, slug: id, category: cat, category_label: ml(CATS[cat]),
      title: ml(tk), excerpt: ml(dk), published_at: date, read_minutes: minutes,
      is_featured: !!featured,
      author: { name: AUTHORS[author].name, initials: AUTHORS[author].initials, role: ml(AUTHORS[author].role) }
    }));
  }

  /* ---------- local persistence for mock writes ---------- */
  function pushLocal(key, item){
    try{ const a = JSON.parse(localStorage.getItem(key) || '[]'); a.push(item); localStorage.setItem(key, JSON.stringify(a)); }catch(e){}
  }

  /* ---------- router ---------- */
  /* Dashboard modules register their own mock handlers (see /data/*.mock.js):
         AurumAPI.mock('GET /investment/holdings', (query, body) => [...])
     Only the mock layer ever sees them — with a real baseUrl they are never called. */
  const routes = {};
  async function mock(method, path, body){
    await wait(cfg.latencyMs == null ? 250 : cfg.latencyMs);
    const [route, qs] = path.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    const h = routes[method + ' ' + route];
    if(h) return h(q, body);

    if(method === 'GET'){
      switch(route){
        case '/dashboard/stats': return stats();
        case '/dashboard/chart/performance': return performance(q.range || '30d');
        case '/dashboard/chart/allocation': return allocation();
        case '/dashboard/health': return health();
        case '/dashboard/transactions': return transactions();
        case '/market/watchlist': return tickWatchlist();
        case '/notifications': return notifications();
        case '/network/stats': return networkStats();
        case '/network/gas': return gas();
        case '/network/blocks': {
          const n = +q.limit || 6, top = latestBlock();
          return Array.from({ length:n }, (_, i) => blockAt(top - i));
        }
        case '/network/transactions': {
          const n = +q.limit || 6, top = latestTx();
          return Array.from({ length:n }, (_, i) => txAt(top - i));
        }
        case '/blog/posts': return posts();
        default:
          if(route.startsWith('/blog/posts/')){
            const id = route.split('/').pop();
            const p = posts().find(x => x.id === id || x.slug === id);
            if(p) return p;
          }
      }
    } else if(method === 'POST'){
      if(route === '/newsletter/subscribe'){
        pushLocal('aurum_mock_newsletter', Object.assign({ at: iso(Date.now()) }, body));
        return { ok:true };
      }
      if(route === '/contact'){
        pushLocal('aurum_mock_contact', Object.assign({ at: iso(Date.now()) }, body));
        return { ok:true };
      }
    }
    throw Object.assign(new Error('Not found: ' + route), { status:404 });
  }

  async function real(method, path, body){
    let token = null; try{ token = localStorage.getItem('aurum_token'); }catch(e){}
    const res = await fetch(cfg.baseUrl.replace(/\/$/, '') + path, {
      method,
      headers: Object.assign({ 'Content-Type':'application/json', 'Accept-Language': (typeof currentLang !== 'undefined' ? currentLang : 'en') },
                             token ? { Authorization:'Bearer ' + token } : {}),
      body: body ? JSON.stringify(body) : undefined
    });
    if(!res.ok) throw Object.assign(new Error(res.statusText), { status:res.status });
    return res.status === 204 ? null : res.json();
  }

  const call = (method, path, body) => cfg.baseUrl ? real(method, path, body) : mock(method, path, body);

  window.AurumAPI = {
    get:  (path) => call('GET', path),
    post: (path, body) => call('POST', path, body),
    del:  (path) => call('DELETE', path),
    isMock: () => !cfg.baseUrl,
    mock: (key, handler) => { routes[key] = handler; }
  };
})();
