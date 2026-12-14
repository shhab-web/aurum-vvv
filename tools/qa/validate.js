const Ajv = require('ajv'), addFormats = require('ajv-formats'), fs = require('fs');
const ajv = new Ajv({ allErrors:true, strict:false }); addFormats(ajv);
const B = '' + require('path').resolve(__dirname, '../../') + '/backend-integration/';
const load = f => JSON.parse(fs.readFileSync(B + f));
const map = { 'summary':['summary',0], 'performance-3m':['performance',0], 'allocation':['allocation',0], 'holdings':['holding',1], 'transactions':['transaction',1], 'activity':['activity-event',1], 'reports':['report',1], 'watchlist':['watchlist',0] };
let bad = 0;
for(const [ex, [schema, isArr]] of Object.entries(map)){
  const validate = ajv.compile(load('models/investment/' + schema + '.json')), data = load('api-examples/investment/' + ex + '.json').data;
  const items = isArr ? data : [data];
  items.forEach((it, i) => { if(!validate(it)){ bad++; console.log('FAIL', ex, i, JSON.stringify(validate.errors.slice(0, 2))); } });
  console.log((items.every(it => validate(it)) ? 'PASS ' : 'FAIL ') + ex + ' ⇄ ' + schema + ' (' + items.length + ' item' + (items.length > 1 ? 's' : '') + ')');
}
console.log(bad ? bad + ' invalid' : 'ALL EXAMPLES MATCH THEIR SCHEMAS'); process.exit(bad ? 1 : 0);
