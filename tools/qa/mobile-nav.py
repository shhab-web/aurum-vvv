"""Mobile navbar checks with real mobile emulation (Chromium). Run: python3 mobile-nav.py [screenshot-dir]"""
import os,sys,asyncio,threading,http.server,functools
from playwright.async_api import async_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/'
PAGES=['index','features','pricing','about','contact','login','404','blog','blog-post','dashboard','blockchain']
INSIDE="s=>{const b=document.querySelector(s).getBoundingClientRect();return b.width>0&&b.left>=0&&b.right<=innerWidth+0.5}"
async def main():
  fails=[];n=0;shots=sys.argv[1] if len(sys.argv)>1 else None
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--disable-webgl'])
    for lang in ['ar','en']:
      for w in [320,360,375,390,430,768,1024,1440]:
        mobile=w<=992
        c=await b.new_context(viewport={'width':w,'height':800},is_mobile=w<1024,has_touch=w<=1024,reduced_motion='reduce')
        await c.add_init_script(f"if(!localStorage.getItem('aurum_lang'))localStorage.setItem('aurum_lang','{lang}');localStorage.setItem('aurum_consent',JSON.stringify({{version:1,necessary:true}}))")
        await c.route(lambda u:not u.startswith(U),lambda r:r.abort())
        for name in PAGES:
          pg=await c.new_page();await pg.goto(U+name+'.html');await pg.wait_for_timeout(500);n+=1
          def chk(t,v):
              if not v: fails.append(f'{lang} {w} {name}: {t}')
          chk('viewport widened',await pg.evaluate('innerWidth')==w)
          chk('logo',await pg.evaluate(INSIDE,'header .logo'));chk('language button',await pg.evaluate(INSIDE,'#langBtn'))
          if mobile:
            t=pg.locator('#menuToggle');nav=pg.locator('.nav-links')
            press=(lambda l:l.tap()) if w<=992 else (lambda l:l.click())
            chk('burger visible',await t.is_visible() and await pg.evaluate(INSIDE,'#menuToggle'))
            box=await t.bounding_box();chk('touch target',box and box['width']>=44 and box['height']>=44)
            await press(t);chk('opens',await nav.is_visible())
            has_cta=await pg.locator('.nav-mobile-cta').count()
            chk('all links',await nav.locator('a:visible').count()==await nav.evaluate("n=>n.querySelectorAll('a').length-1"))
            if has_cta: chk('CTA',await pg.locator('.nav-mobile-cta').is_visible())
            if await pg.locator('#walletBtnMobile').count(): chk('wallet',await pg.locator('#walletBtnMobile').is_visible())
            chk('panel inside screen',await pg.evaluate(INSIDE,'.nav-links'))
            if shots and name=='index' and w in(320,390): await pg.screenshot(path=f'{shots}/{lang}{w}.png')
            await pg.keyboard.press('Escape');chk('Escape closes',not await nav.is_visible())
            await press(t);await pg.mouse.click(w/2,790);
            chk('outside closes',not await nav.is_visible() or await pg.evaluate("(()=>{const e=document.elementFromPoint(innerWidth/2,790);return document.querySelector('.nav-links').contains(e)})()"))
            if await nav.is_visible(): await press(t)
            if name=='index':
              other='en' if lang=='ar' else 'ar'
              await press(pg.locator('#langBtn'));await press(pg.locator(f'.lang-menu [data-lang={other}]'))
              chk('language switches',await pg.evaluate('document.documentElement.lang')==other)
              await press(pg.locator('#langBtn'));await press(pg.locator(f'.lang-menu [data-lang={lang}]'))
              await press(t);await press(nav.locator('a[href="pricing.html"]').first);await pg.wait_for_url('**/pricing.html');await pg.wait_for_timeout(400)
              chk('link navigates and menu closed',not await pg.locator('.nav-links').is_visible())
              await press(pg.locator('#menuToggle'));await pg.set_viewport_size({'width':800,'height':w});await pg.wait_for_timeout(300)
              chk('rotate: burger or full nav',await pg.locator('#menuToggle').is_visible())
              await pg.set_viewport_size({'width':w,'height':800})
          else:
            chk('desktop links',await pg.locator('.nav-links').is_visible() and not await pg.locator('#menuToggle').is_visible())
          await pg.close()
        await c.close()
    for w in [320,393,430]:
      c=await b.new_context(viewport={'width':w,'height':800},is_mobile=True,has_touch=True)
      for u in ['dashboards/index.html','dashboards/investment/index.html']:
        pg=await c.new_page();await pg.goto(U+u);await pg.wait_for_timeout(700);n+=1
        if await pg.evaluate('innerWidth')!=w: fails.append(f'{w} {u}: viewport widened to {await pg.evaluate("innerWidth")}')
        await pg.close()
      await c.close()
    await b.close()
  for f in fails[:25]: print('FAIL',f)
  print(n,'page runs,',len(fails),'failed checks')
asyncio.run(main())
