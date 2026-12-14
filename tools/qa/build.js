const fs=require('fs'),path=require('path'),es=require('esbuild');
const A=path.resolve(__dirname,'../../assets'), check=process.argv.includes('--check'); let stale=0;
const out=(f,c)=>{ if(!check) return fs.writeFileSync(f,c); if(!fs.existsSync(f)||fs.readFileSync(f,'utf8')!==c){ stale++; console.log('STALE',path.basename(f)); } };
for(const f of fs.readdirSync(A+'/js')) out(`${A}/dist/${f.replace('.js','.min.js')}`, es.transformSync(fs.readFileSync(`${A}/js/${f}`,'utf8'),{minify:true,charset:'utf8'}).code);
out(A+'/dist/style.min.css', es.transformSync(fs.readFileSync(A+'/css/style.css','utf8'),{loader:'css',minify:true,charset:'utf8'}).code);
console.log(check ? (stale ? stale+' stale' : 'dist matches sources') : 'dist rebuilt'); process.exit(stale?1:0);
