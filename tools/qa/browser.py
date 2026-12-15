import os,asyncio,sys,functools,threading,http.server,json
from playwright.async_api import async_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
if len(sys.argv)<2: sys.argv.append('en')
H=functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)
class Q(H.func): 
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8123 if sys.argv[1]=='en' else 8124),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
PORT='8123' if sys.argv[1]=='en' else '8124'
P=['index','features','pricing','about','contact','login','404','blog','blog-post','dashboard','blockchain']
P=[p+'.html' for p in P]+['dashboards/index.html']+['dashboards/investment/index.html#'+v for v in 'overview holdings transactions watchlist reports activity'.split()]
W=[int(x) for x in sys.argv[2].split(',')] if len(sys.argv)>2 else [320,375,390,430,768,1024,1440]
JS='''()=>{const W=document.documentElement.clientWidth,out=[];for(const e of document.body.querySelectorAll('*')){const r=e.getBoundingClientRect();if(!r.width||(r.right<=W+1&&r.left>=-1))continue;let p=e.parentElement,c=false;while(p&&p!==document.body){const s=getComputedStyle(p);if(s.overflowX!=='visible'||s.position==='fixed'){c=true;break}p=p.parentElement}const s=getComputedStyle(e);if(c||s.position==='fixed'||s.visibility==='hidden'||!e.matches('a,button,input,select,h1,h2,h3,p,table,label'))continue;out.push(e.tagName+'.'+e.className+' '+Math.round(r.left)+'..'+Math.round(r.right))}return out.slice(0,3)}'''
async def main():
  res={};n=0
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for lang in [sys.argv[1]]:
      for w in W:
        c=await b.new_context(viewport={'width':w,'height':800},is_mobile=w<=430,has_touch=w<=430)
        await c.add_init_script(f"localStorage.setItem('aurum_lang','{lang}');localStorage.setItem('aurum_consent',JSON.stringify({{version:1,necessary:true}}))")
        await c.route(lambda u:not u.startswith('http://127.0.0.1'),lambda r:r.abort())
        for u in P:
          pg=await c.new_page();errs=[]
          pg.on('pageerror',lambda e:errs.append(str(e)[:100]))
          pg.on('console',lambda m:errs.append(m.type+': '+m.text[:100]) if m.type in('error','warning') and 'ERR_FAILED' not in m.text and 'GPU' not in m.text else None)
          pg.on('response',lambda r:errs.append(f'{r.status} {r.url}') if r.status>=400 else None)
          await pg.goto('http://127.0.0.1:'+PORT+'/'+u);await pg.wait_for_timeout(900);n+=1
          for y in range(0,await pg.evaluate('document.body.scrollHeight'),600): await pg.evaluate(f'window.scrollTo(0,{y})');await pg.wait_for_timeout(30)
          await pg.wait_for_timeout(800)
          errs+=['runaway canvas height '+str(h) for h in await pg.evaluate("[...document.querySelectorAll('canvas')].filter(c=>window.Chart&&Chart.getChart(c)).map(c=>c.clientHeight).filter(h=>h>1200).slice(0,1)")]
          if await pg.evaluate('innerWidth')!=w: errs.append('layout viewport widened')
          for x in errs+['overflow '+o for o in await pg.evaluate(JS)]:
            res.setdefault(u+' | '+x,[]).append(f'{lang}{w}')
          await pg.close()
        await c.close()
    await b.close()
  print('loads',n)
  for k,v in list(res.items())[:30]: print(k,'::',len(v),v[:4])
  print('unique issues',len(res))
asyncio.run(main())  # usage: python3 browser.py en|ar
