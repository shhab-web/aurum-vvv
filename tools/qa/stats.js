// JavaScript size by category: physical lines and non-blank lines. Run: npm run stats
const fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'../..');
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.name==='node_modules'?[]:e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
const cats=['Application logic','Translation dictionaries','Demo data','Inline <script> in HTML','Minified (assets/dist)','Third-party vendor','QA and build scripts'];
const T=Object.fromEntries(cats.map(c=>[c,{files:0,lines:0,nonBlank:0}]));
const add=(c,text)=>{const l=text.replace(/\n$/,'').split('\n');T[c].files++;T[c].lines+=l.length;T[c].nonBlank+=l.filter(x=>x.trim()).length;};
for(const f of walk(root)){const r=path.relative(root,f).split(path.sep).join('/'),s=()=>fs.readFileSync(f,'utf8');
  if(r.endsWith('.html')){for(const m of s().matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) if(m[1].trim()) add(cats[3],m[1].trim());continue;}
  if(!r.endsWith('.js'))continue;
  add(r.startsWith('assets/dist/')?cats[4]:r.startsWith('assets/vendor/')?cats[5]:r.startsWith('tools/')?cats[6]:r.endsWith('i18n.js')?cats[1]:r.startsWith('data/')?cats[2]:cats[0],s());}
console.table(T);
