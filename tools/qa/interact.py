"""Real-browser interaction checks (Chromium). Run: python3 interact.py"""
import os,asyncio,threading,http.server,functools
from playwright.async_api import async_playwright
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/';res=[]
def ok(n,c): res.append(c);print('PASS' if c else 'FAIL',n)
WALLET="""window.ethereum={on(){},async request({method}){return {eth_requestAccounts:['0x'+'1'.repeat(40)],eth_accounts:[],eth_chainId:'0xaa36a7',net_version:'11155111',eth_getBalance:'0xde0b6b3a7640000',eth_blockNumber:'0x10'}[method]??null}}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch();c=await b.new_context(viewport={'width':1280,'height':900},accept_downloads=True)
    await c.route(lambda u:not u.startswith(U),lambda r:r.abort())
    await c.add_init_script("localStorage.setItem('aurum_consent',JSON.stringify({version:1,necessary:true}))")
    pg=await c.new_page();errs=[];bad=[]
    pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('response',lambda r:bad.append(r.url) if r.status>=400 else None)
    wait=lambda ms=700:pg.wait_for_timeout(ms)
    inv=U+'dashboards/investment/index.html'
    await pg.goto(inv+'#holdings');await wait(1500)
    rows=pg.locator('.ak-table tbody tr');n=await rows.count();first=await rows.first.inner_text()
    await pg.fill('[data-q]','BTC');await wait();ok('search filters rows',0<await rows.count()<n)
    await pg.fill('[data-q]','');await wait();await pg.locator('[data-sort]').first.click();await wait();ok('sort changes order',await rows.first.inner_text()!=first)
    await rows.first.click();await wait();ok('drawer opens',await pg.locator('.ak-drawer').is_visible())
    await pg.locator('.ak-drawer .ak-x').click();await wait();ok('drawer closes',not await pg.locator('.ak-drawer.open').count())
    async with pg.expect_download() as d: await pg.click('[data-export]')
    ok('CSV download',(await d.value).suggested_filename.endswith('.csv'))
    await pg.goto(inv+'#transactions');await wait();a=await rows.first.inner_text();await pg.click('[data-next]');await wait();ok('pagination',await rows.first.inner_text()!=a)
    await pg.goto(inv+'#overview');await wait(1200)
    drawn="()=>[...document.querySelectorAll('canvas')].filter(c=>c.width>0&&window.Chart&&Chart.getChart(c)).length"
    ok('charts created',await pg.evaluate(drawn)>0)
    if await pg.locator('.ak-range button').count()>1:
        await pg.locator('.ak-range button').first.click();await wait();ok('range change keeps charts',await pg.evaluate(drawn)>0)
    for v in ['watchlist','reports','activity']:
        await pg.goto(inv+'#'+v);await wait();ok('view renders: '+v,await pg.locator('.ak-state-error,.ak-error').count()==0 and len(await pg.inner_text('body'))>100)
    for l in ['ar','zh','hi','fr','en']:
        await pg.evaluate(f"AurumI18n.apply('{l}')" if await pg.evaluate("!!(window.AurumI18n&&AurumI18n.apply)") else f"localStorage.setItem('aurum_lang','{l}')")
        await pg.reload();await wait()
        ok('language '+l,await pg.evaluate('document.documentElement.lang')==l and await pg.evaluate('document.documentElement.dir')==('rtl' if l=='ar' else 'ltr'))
    await pg.set_viewport_size({'width':375,'height':800});await pg.goto(U+'index.html');await wait(1200)
    t=pg.locator('.hamburger, .menu-toggle, #hamburger, #menuToggle').first
    if await t.count():
        before=await pg.screenshot();await t.click();await wait();ok('mobile menu opens',await pg.screenshot()!=before)
    else: print('SKIP mobile menu (toggle not found)')
    w=await c.new_page();w.on('pageerror',lambda e:errs.append(str(e)));await w.add_init_script(WALLET)
    await w.goto(U+'blockchain.html');await w.wait_for_timeout(1500)
    btn=w.locator('[data-wallet-btn], .btn-wallet, #walletBtn, #connectWallet').first
    if await btn.count() and await btn.is_visible():
        await btn.click();await w.wait_for_timeout(1500);ok('wallet connect (mock provider)','0x11' in await w.inner_text('body'))
    else: print('SKIP wallet (button not found)')
    ok('no page errors '+str(errs[:2]),not errs);ok('no HTTP errors '+str(bad[:2]),not bad)
    await b.close()
  print(sum(res),'/',len(res),'passed')
asyncio.run(main())
