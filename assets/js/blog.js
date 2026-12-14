/* ==========================================================================
   AURUM — Blog (blog.html) + shared blog helpers (window.AurumBlog)
   Posts come from AurumAPI.get('/blog/posts'). Every text field is a
   {en,ar,zh,hi,fr} object (see backend-integration/models/blog-post.json), so
   the same data re-renders instantly when the visitor switches language.
   ========================================================================== */
(function(){

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const { t, fmt, pick } = AurumUI;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

  /* category -> accent colours + icon (colours follow the live brand theme) */
  const CAT = {
    product:  { a:'rgba(var(--cyan-rgb),0.26)', b:'rgba(var(--gold-rgb),0.18)', icon:'M2 7h20v14H2zM16 21V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16' },
    markets:  { a:'rgba(var(--gold-rgb),0.26)', b:'rgba(0,255,136,0.16)',       icon:'M3 3v18h18M7 15l4-6 3 4 5-8' },
    security: { a:'rgba(0,255,136,0.22)',       b:'rgba(var(--cyan-rgb),0.16)', icon:'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z' },
    ai:       { a:'rgba(var(--cyan-rgb),0.26)', b:'rgba(var(--gold-rgb),0.16)', icon:'M12 2a5 5 0 00-5 5v2a5 5 0 0010 0V7a5 5 0 00-5-5zM8 14v2a4 4 0 008 0v-2M12 20v2' },
    guide:    { a:'rgba(var(--gold-rgb),0.24)', b:'rgba(255,71,87,0.12)',       icon:'M4 19.5A2.5 2.5 0 016.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z' },
    company:  { a:'rgba(255,71,87,0.16)',       b:'rgba(var(--cyan-rgb),0.18)', icon:'M12 3a3 3 0 100 6 3 3 0 000-6zM6 21v-2a6 6 0 0112 0v2' }
  };
  const visual = c => CAT[c] || CAT.product;
  const svgIcon = (d, cls) => `<svg class="${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  const bookmark = on => `<svg viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/></svg>`;

  /* ---------- saved articles (per visitor) ---------- */
  const KEY = 'aurum_saved_posts';
  const saved = {
    list(){ try{ return JSON.parse(localStorage.getItem(KEY) || '[]'); }catch(e){ return []; } },
    has(id){ return this.list().includes(id); },
    toggle(id){
      const l = this.list(), i = l.indexOf(id);
      i > -1 ? l.splice(i, 1) : l.push(id);
      try{ localStorage.setItem(KEY, JSON.stringify(l)); }catch(e){}
      return i === -1;
    }
  };

  function saveBtn(id){
    const on = saved.has(id);
    return `<button type="button" class="save-btn ${on ? 'on' : ''}" data-save="${esc(id)}" aria-pressed="${on}" aria-label="${esc(t(on ? 'blog_unsave' : 'blog_save'))}">${bookmark(on)}</button>`;
  }
  function cardHtml(p){
    const v = visual(p.category), href = 'blog-post.html?id=' + encodeURIComponent(p.id);
    return `<article class="blog-card">
      <a class="bc-media" href="${href}" tabindex="-1" aria-hidden="true" style="--bc-accent-a:${v.a};--bc-accent-b:${v.b}">${svgIcon(v.icon)}</a>
      <div class="bc-copy"><span class="tag-pill">${esc(pick(p.category_label))}</span>
        <h3><a href="${href}">${esc(pick(p.title))}</a></h3>
        <p>${esc(pick(p.excerpt))}</p>
        <div class="blog-meta"><span>${esc(fmt.date(p.published_at))}</span><span>${esc(t('blog_min_read', { n: fmt.number(p.read_minutes) }))}</span>${saveBtn(p.id)}</div>
      </div></article>`;
  }
  function featuredHtml(p){
    const v = visual(p.category), href = 'blog-post.html?id=' + encodeURIComponent(p.id);
    return `<article class="blog-featured">
      <a class="bf-media" href="${href}" tabindex="-1" aria-hidden="true" style="--bf-a:${v.a};--bf-b:${v.b}">${svgIcon(v.icon)}</a>
      <div class="bf-copy"><span class="tag-pill">${esc(t('blog_tag_featured'))}</span>
        <h2><a href="${href}">${esc(pick(p.title))}</a></h2>
        <p>${esc(pick(p.excerpt))}</p>
        <div class="blog-meta"><span>${esc(fmt.date(p.published_at))}</span><span>${esc(t('blog_min_read', { n: fmt.number(p.read_minutes) }))}</span>${saveBtn(p.id)}</div>
      </div></article>`;
  }

  /* ---------- newsletter (blog list + article pages) ---------- */
  function initNewsletter(){
    const form = $('#nlForm'); if(!form || form.dataset.bound) return;
    form.dataset.bound = '1';
    const msg = $('#nlMsg');
    const say = (key, kind) => { msg.setAttribute('data-i18n', key); msg.textContent = t(key); msg.className = 'nl-msg ' + (kind || ''); };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const email = $('#nlEmail').value.trim(), ok = $('#nlConsent').checked;
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return say('nl_err_email', 'error');
      if(!ok) return say('nl_err_consent', 'error');
      const btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
      try{
        await AurumAPI.post('/newsletter/subscribe', { email, consent:true, locale: (typeof currentLang !== 'undefined' ? currentLang : 'en') });
        form.reset(); say('nl_success', 'success');
      }catch(err){ say('form_err_generic', 'error'); }
      btn.disabled = false;
    });
  }

  window.AurumBlog = { cardHtml, featuredHtml, saved, saveBtn, visual, initNewsletter, esc };
  initNewsletter();

  /* ---------- list page ---------- */
  if(!$('#blogGrid')) return;
  const ORDER = ['product', 'markets', 'security', 'ai', 'guide', 'company'];
  const S = { posts:[], cat:'all', q:'', shown:6 };

  function matches(p){
    if(S.cat === 'saved' && !saved.has(p.id)) return false;
    if(S.cat !== 'all' && S.cat !== 'saved' && p.category !== S.cat) return false;
    if(S.q){
      const hay = (pick(p.title) + ' ' + pick(p.excerpt) + ' ' + pick(p.category_label)).toLowerCase();
      if(!hay.includes(S.q.toLowerCase())) return false;
    }
    return true;
  }
  function renderChips(){
    const cats = ORDER.filter(c => S.posts.some(p => p.category === c));
    const chip = (id, label) => `<button type="button" role="tab" class="chip ${S.cat === id ? 'active' : ''}" aria-selected="${S.cat === id}" data-cat="${id}">${esc(label)}</button>`;
    $('#blogChips').innerHTML = chip('all', t('blog_all')) +
      cats.map(c => chip(c, pick(S.posts.find(p => p.category === c).category_label))).join('') +
      chip('saved', t('blog_saved') + ' (' + fmt.number(saved.list().length) + ')');
  }
  function render(){
    renderChips();
    const base = S.posts.filter(matches);
    const showFeatured = S.cat === 'all' && !S.q;
    const feat = showFeatured ? S.posts.find(p => p.is_featured) : null;
    const list = feat ? base.filter(p => p.id !== feat.id) : base;
    $('#blogFeatured').innerHTML = feat ? featuredHtml(feat) : '';
    $('#blogGrid').innerHTML = list.slice(0, S.shown).map(cardHtml).join('');
    const total = list.length + (feat ? 1 : 0);
    $('#blogCount').textContent = total ? t('blog_count', { n: fmt.number(total) }) : '';
    $('#blogEmpty').hidden = total > 0;
    $('#blogMore').parentElement.hidden = S.shown >= list.length;
  }

  function bind(){
    $('#blogSearch').addEventListener('input', AurumUI.debounce(e => { S.q = e.target.value.trim(); S.shown = 6; render(); }, 150));
    $('#blogChips').addEventListener('click', e => { const c = e.target.closest('[data-cat]'); if(c){ S.cat = c.dataset.cat; S.shown = 6; render(); } });
    $('#blogMore').addEventListener('click', () => { S.shown += 6; render(); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-save]'); if(!b) return;
      saved.toggle(b.dataset.save); render();
    });
    document.addEventListener('aurum:languagechange', render);
  }

  AurumAPI.get('/blog/posts').then(posts => { S.posts = posts; bind(); render(); })
    .catch(err => { console.error('Blog failed to load', err); AurumUI.toast(t('form_err_generic'), 'error'); });
})();
