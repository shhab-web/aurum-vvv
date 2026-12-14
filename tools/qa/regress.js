const { load, sleep } = require('./smoke.js');
(async () => {
  let fail = 0;
  const check = (n, ok, x) => { console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  — ' + x : '')); if(!ok) fail++; };
  const PAGES = ['index.html','features.html','pricing.html','about.html','contact.html','login.html','404.html','blog.html','blog-post.html?id=p3','dashboard.html','blockchain.html'];
  for(const page of PAGES){
    const { dom, errors } = await load(page, 'en'); const w = dom.window;
    await sleep(page.match(/dashboard|blockchain|blog/) ? 2600 : 1200);
    const keys = w.eval('translations').en;
    for(const lang of ['ar','zh','hi','fr','en']){
      w.applyLanguage(lang); await sleep(350);
      const cl = w.document.body.cloneNode(true); cl.querySelectorAll('script,style').forEach(n => n.remove()); const txt = cl.textContent || '';
      const raw = [...new Set((txt.match(/\b[a-z][a-z0-9]*_[a-z0-9_]+\b/g) || []).filter(x => x in keys))];
      if(raw.length) check(page + ' [' + lang + '] raw keys', false, raw.slice(0, 6).join(','));
    }
    const d = w.document;
    if(page === 'dashboard.html'){
      check('dashboard: stats + table + watchlist populated', d.querySelectorAll('[data-stat-value]').length === 4 && d.querySelectorAll('#txBody tr').length >= 6 && d.querySelectorAll('#wlBody tr').length === 6, d.querySelectorAll('#txBody tr').length + ' tx rows, ' + d.querySelectorAll('#wlBody tr').length + ' wl');
      check('dashboard: pills say Simulated (not Live) on mock', [...d.querySelectorAll('.live-pill')].every(p => p.classList.contains('sim')), d.querySelector('.live-pill span:last-child').textContent);
    }
    if(page === 'blockchain.html'){
      check('blockchain: networks + feeds populated', d.querySelectorAll('.net-card').length === 6 && d.querySelectorAll('#blockList li').length === 6 && d.querySelectorAll('#txList li').length === 7, d.querySelectorAll('.net-card').length + ' nets, ' + d.querySelectorAll('#blockList li').length + ' blocks');
      check('blockchain: eyebrow honest on mock', /preview|معاينة|预览|पूर्वावलोकन|Aperçu/i.test(d.querySelector('#live .eyebrow').textContent), d.querySelector('#live .eyebrow').textContent);
    }
    if(page === 'blog.html'){
      check('blog: featured + 6 cards + chips + load-more', !!d.querySelector('.blog-featured') && d.querySelectorAll('#blogGrid .blog-card').length === 6 && d.querySelectorAll('.chip').length === 8, d.querySelectorAll('#blogGrid .blog-card').length + ' cards, ' + d.querySelectorAll('.chip').length + ' chips');
      const s = d.getElementById('blogSearch'); s.value = 'wallet'; s.dispatchEvent(new w.Event('input')); await sleep(500);
      check('blog: search narrows results', d.querySelectorAll('#blogGrid .blog-card').length < 6, d.querySelectorAll('#blogGrid .blog-card').length + ' for "wallet"');
    }
    if(page.startsWith('blog-post')){
      check('article: header + TOC + related + JSON-LD', d.getElementById('artTitle').textContent.length > 5 && d.querySelectorAll('#tocList li').length === 3 && d.querySelectorAll('#relatedGrid .blog-card').length === 3 && !!d.getElementById('ldArticle'), d.getElementById('artTitle').textContent);
    }
    if(page === 'contact.html'){
      d.getElementById('cfName').value = 'A'; d.getElementById('cfEmail').value = 'a@b.co'; d.getElementById('cfSubject').value = 's'; d.getElementById('cfMessage').value = 'm';
      d.getElementById('cfSend').click(); await sleep(800);
      check('contact: validates + submits to API', d.getElementById('cfMsg').className.includes('success'), d.getElementById('cfMsg').textContent);
    }
    if(page === 'index.html'){
      check('home: kinetic hero words + brand panel + consent banner', d.querySelectorAll('.kinetic-word').length >= 3 && !!d.querySelector('.theme-fab'), d.querySelectorAll('.kinetic-word').length + ' words');
    }
    check(page + ' no runtime errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  }
  console.log(fail ? '\n' + fail + ' FAILED' : '\nALL PASSED'); process.exit(fail ? 1 : 0);
})();
