const { JSDOM, VirtualConsole } = require('jsdom');
const http = require('http'), fs = require('fs');
const path = require('path');
const ROOT = require('path').resolve(__dirname, '../../') + '/';
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.webp':'image/webp' };
const server = http.createServer((req, res) => {
  const p = ROOT + decodeURIComponent(req.url.split('?')[0].replace(/^\//, ''));
  fs.readFile(p, (e, d) => { if(e){ res.writeHead(404); return res.end('nf'); } res.writeHead(200, { 'Content-Type':MIME[require('path').extname(p)] || 'application/octet-stream' }); res.end(d); });
}).listen(8099);
process.on('exit', () => server.close());
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function load(file, lang){
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => { if(!/Not implemented|getContext|HTMLCanvasElement|navigation|Could not load link|fonts\.g/i.test(e.message)) errors.push('jsdomError: ' + (e.detail && e.detail.message || e.message)); });
  vc.on('error', (...a) => { const s = a.join(' '); if(!/Not implemented|canvas|context/i.test(s)) errors.push('console.error: ' + s.slice(0, 200)); });
  const dom = await JSDOM.fromURL('http://localhost:8099/' + file, {
    runScripts:'dangerously', resources:'usable', pretendToBeVisual:true, virtualConsole:vc,
    beforeParse(w){
      if(lang) w.localStorage.setItem('aurum_lang', lang);
      w.localStorage.setItem('aurum_consent', JSON.stringify({ version:1, necessary:true, analytics:false, marketing:false, timestamp:new Date().toISOString() }));
      w.HTMLCanvasElement.prototype.getContext = function(){ return new Proxy({ canvas:this }, { get:(t, k) => k in t ? t[k] : (k === 'measureText' ? () => ({ width:10 }) : () => ({ addColorStop(){}, width:10 })), set:() => true }); };
      w.matchMedia = w.matchMedia || (q => ({ matches:false, media:q, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
      w.IntersectionObserver = class { observe(){} disconnect(){} unobserve(){} };
      w.ResizeObserver = class { observe(){} disconnect(){} unobserve(){} };
      w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
      w.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 16);
    }
  });
  dom.window.addEventListener('error', e => errors.push('uncaught: ' + e.message));
  return { dom, errors };
}
module.exports = { load, sleep };

if(require.main === module){ (async () => {
  let fail = 0;
  const check = (name, ok, extra) => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra ? '  — ' + extra : '')); if(!ok) fail++; };

  /* ---- Investment module: every view, then every language ---- */
  const { dom, errors } = await load('dashboards/investment/index.html', 'en');
  await sleep(2200);
  const w = dom.window, main = () => w.document.getElementById('akMain');
  check('shell rendered', !!w.document.querySelector('.ak-top') && !!w.document.querySelector('.ak-side'));
  check('overview has KPIs', w.document.querySelectorAll('.ak-kpi').length === 4, main().querySelectorAll('.ak-kpi').length + ' kpis');
  for(const v of ['holdings','transactions','watchlist','reports','activity','overview']){
    w.location.hash = v; await sleep(1100);
    const bad = main().querySelector('.ak-state.error'), empty = main().innerHTML.length < 200;
    check('view ' + v, !bad && !empty, bad ? 'ERROR STATE' : (empty ? 'EMPTY' : main().querySelectorAll('tr').length + ' rows, ' + main().querySelectorAll('.ak-card').length + ' cards'));
  }
  w.location.hash = 'holdings'; await sleep(900);
  const rows = main().querySelectorAll('tbody tr.clickable');
  check('holdings table rows (page 1 = 8)', rows.length === 8, rows.length + '');
  rows[0].click(); await sleep(500);
  check('asset drawer opens', !!w.document.querySelector('.ak-drawer.open'));
  w.AurumKit.drawer.close();
  { // search + sort + pagination on the holdings table
    const q = main().querySelector('[data-q]'); q.value = 'bitcoin'; q.dispatchEvent(new w.Event('input')); await sleep(400);
    check('table search filters rows', main().querySelectorAll('tbody tr').length === 1, main().querySelectorAll('tbody tr').length + ' rows for "bitcoin"');
    q.value = ''; q.dispatchEvent(new w.Event('input')); await sleep(400);
    const first = () => main().querySelector('tbody tr td').textContent;
    const a = first(); main().querySelector('[data-sort="symbol"]').click(); await sleep(200);
    const b = first(); main().querySelector('[data-sort="symbol"]').click(); await sleep(200);
    check('column sort changes order', a !== b || first() !== b, a.slice(0,12) + ' | ' + b.slice(0,12) + ' | ' + first().slice(0,12));
    main().querySelector('[data-next]').click(); await sleep(200);
    check('pagination next -> 1 row on page 2', main().querySelectorAll('tbody tr').length === 1, main().querySelectorAll('tbody tr').length + '');
    const sel = main().querySelector('[data-f="class"]'); sel.value = 'crypto'; sel.dispatchEvent(new w.Event('change')); await sleep(300);
    check('class filter works (crypto = 2)', main().querySelectorAll('tbody tr').length === 2, main().querySelectorAll('tbody tr').length + '');
  }
  { // watchlist add / remove
    w.location.hash = 'watchlist'; await sleep(1000);
    const n0 = main().querySelectorAll('tbody tr').length;
    const pick = main().querySelector('#pick'); pick.value = pick.options[1].value; main().querySelector('#add').click(); await sleep(900);
    const n1 = main().querySelectorAll('tbody tr').length;
    main().querySelector('[data-rm]').click(); await sleep(900);
    check('watchlist add then remove', n1 === n0 + 1 && main().querySelectorAll('tbody tr').length === n0, n0 + ' -> ' + n1 + ' -> ' + main().querySelectorAll('tbody tr').length);
  }
  { // transactions period filter reduces rows
    w.location.hash = 'transactions'; await sleep(1000);
    const all = main().querySelector('[data-info]').textContent;
    main().querySelector('[data-id="1m"]').click(); await sleep(400);
    check('transactions period 1M filters', main().querySelector('[data-info]').textContent !== all, all + ' -> ' + main().querySelector('[data-info]').textContent);
  }
  { // CSV export builds a file
    let got = null; w.URL.createObjectURL = b => { got = b; return 'blob:x'; }; w.URL.revokeObjectURL = () => {};
    main().querySelector('[data-export]').click(); await sleep(300);
    check('CSV export produces a Blob', !!got && got.size > 100, got ? got.size + ' bytes' : 'none');
  }
  w.location.hash = 'holdings'; await sleep(900);
  for(const lang of ['ar','zh','hi','fr','en']){
    w.applyLanguage(lang); await sleep(700);
    const keys = w.eval('translations').en; let raw = ((main().textContent || '').match(/\b[a-z][a-z0-9]*_[a-z0-9_]+\b/g) || []).filter(x => x in keys); if(!raw.length) raw = null;
    check('language ' + lang, !raw && w.document.documentElement.lang === lang, raw ? 'RAW KEYS: ' + [...new Set(raw)].slice(0, 5) : 'dir=' + w.document.documentElement.dir);
  }
  check('no runtime errors (investment)', errors.length === 0, errors.slice(0, 4).join(' | '));

  /* ---- Hub ---- */
  const hub = await load('dashboards/index.html', 'en'); await sleep(1500);
  const cards = hub.dom.window.document.querySelectorAll('.ak-mod');
  check('hub renders 4 module cards', cards.length === 4, cards.length + '');
  check('hub: exactly 1 available module (honest status)', hub.dom.window.document.querySelectorAll('.ak-pill.success').length === 1);
  check('no runtime errors (hub)', hub.errors.length === 0, hub.errors.slice(0, 3).join(' | '));
  console.log(fail ? '\n' + fail + ' FAILED' : '\nALL PASSED');
  process.exit(fail ? 1 : 0);
})(); }
