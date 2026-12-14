"""Chromium checks for entrance/scroll effects and counters. Run: python3 motion.py"""
import os,asyncio,threading,http.server,functools
from playwright.async_api import async_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/'
STATE='''()=>({hidden:[...document.querySelectorAll('.feature-card,.step-card,.stat-box,.split-media,.split-copy,.cta-section,.page-header h1,.kinetic-word-inner,.badge')].filter(e=>+getComputedStyle(e).opacity<0.99).length,
 zero:[...document.querySelectorAll('[data-count]')].filter(e=>e.getClientRects().length&&parseFloat(e.getAttribute('data-count'))&&!/[1-9]/.test(e.textContent)).length,gsap:!!window.gsap})'''
async def main():
  bad=0;runs=0
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--disable-webgl'])
    for motion in ('no-preference','reduce'):
     for w in (375,1440):
      c=await b.new_context(viewport={'width':w,'height':800},reduced_motion=motion)
      await c.route(lambda u:not u.startswith(U),lambda r:r.abort())
      for n in ['index','features','about','pricing','contact','dashboard','blockchain','blog','blog-post']:
        pg=await c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(U+n+'.html');await pg.wait_for_timeout(500)
        for y in range(0,await pg.evaluate('document.body.scrollHeight')+600,500):
            await pg.evaluate(f"window.scrollTo({{top:{y},behavior:'instant'}})");await pg.wait_for_timeout(60)
        await pg.wait_for_timeout(2000);s=await pg.evaluate(STATE);runs+=1
        if errs or s['hidden'] or s['zero'] or s['gsap']: bad+=1;print('FAIL',n,w,motion,s,errs[:1])
        await pg.close()
      await c.close()
    pg=await b.new_page();await pg.goto(U+'features.html');await pg.wait_for_timeout(150)
    print('page-header animating:',await pg.evaluate("document.querySelector('.page-header h1').getAnimations().length>0"))
    await b.close()
  print(runs-bad,'/',runs,'passed')
asyncio.run(main())
