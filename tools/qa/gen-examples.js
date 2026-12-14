const { load, sleep } = require('./smoke.js');
const fs = require('fs');
(async () => {
  const { dom } = await load('dashboards/investment/index.html', 'en'); await sleep(1500);
  const api = dom.window.AurumAPI, out = '' + require('path').resolve(__dirname, '../../') + '/backend-integration/api-examples/investment/';
  fs.mkdirSync(out, { recursive:true });
  const routes = { 'summary':'/investment/summary', 'performance-3m':'/investment/performance?range=3m', 'allocation':'/investment/allocation', 'holdings':'/investment/holdings',
                   'transactions':'/investment/transactions', 'activity':'/investment/activity', 'reports':'/investment/reports', 'watchlist':'/investment/watchlist' };
  for(const [name, path] of Object.entries(routes)){
    let d = await api.get(path); d = JSON.parse(JSON.stringify(d));
    if(Array.isArray(d)) d = d.slice(0, 3);
    if(name === 'allocation'){ d.by_asset = d.by_asset.slice(0, 3); }
    if(name === 'watchlist'){ d.available = d.available.slice(0, 2); }
    if(name === 'holdings') d.forEach(h => { h.price_history = h.price_history.slice(-6); });
    fs.writeFileSync(out + name + '.json', JSON.stringify({ _comment:'MOCK example response for GET ' + path + ' — truncated for readability, values are fabricated', data:d }, null, 2));
    console.log('wrote', name);
  }
  process.exit(0);
})();
