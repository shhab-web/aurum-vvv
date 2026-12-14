/* ==========================================================================
   AURUM — Article page (blog-post.html?id=p3)
   - Header (title, category, author, date, reading time) is rendered from
     AurumAPI.get('/blog/posts') so it follows the visitor's language
   - Table of contents is built automatically from the <h2> headings
   - Reading-progress bar, share links, related articles
   - schema.org Article JSON-LD is injected for SEO
   The demo body text lives in i18n.js (art_*). In production your CMS supplies
   the body via GET /blog/posts/:slug — replace #articleBody's content with it.
   ========================================================================== */
(function(){

  if(!document.getElementById('articleBody')) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const { t, fmt, pick } = AurumUI;
  const esc = AurumBlog.esc;
  const id = new URLSearchParams(location.search).get('id') || 'p0';
  let posts = [], post = null;

  function buildToc(){
    const heads = Array.from(document.querySelectorAll('#articleBody h2'));
    $('#tocList').innerHTML = heads.map((h, i) => {
      h.id = 'sec-' + (i + 1);
      return `<li><a href="#${h.id}">${esc(h.textContent)}</a></li>`;
    }).join('');
  }

  function jsonLd(){
    let el = $('#ldArticle');
    if(!el){ el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'ldArticle'; document.head.appendChild(el); }
    el.textContent = JSON.stringify({
      '@context':'https://schema.org', '@type':'Article',
      headline: pick(post.title), description: pick(post.excerpt), datePublished: post.published_at,
      inLanguage: (typeof currentLang !== 'undefined' ? currentLang : 'en'),
      author:{ '@type':'Person', name: post.author.name },
      publisher:{ '@type':'Organization', name: AurumUI.getBrand() }
    });
  }

  function renderRelated(){
    const same = posts.filter(p => p.id !== post.id && p.category === post.category);
    const rest = posts.filter(p => p.id !== post.id && p.category !== post.category);
    $('#relatedGrid').innerHTML = same.concat(rest).slice(0, 3).map(AurumBlog.cardHtml).join('');
  }

  function render(){
    if(!post) return;
    const title = pick(post.title), v = AurumBlog.visual(post.category);
    $('#artCat').textContent = pick(post.category_label);
    $('#artTitle').textContent = title;
    $('#crumbTitle').textContent = title;
    $('#artExcerpt').textContent = pick(post.excerpt);
    $('#artAvatar').textContent = post.author.initials;
    $('#artAuthor').textContent = t('art_by', { name: post.author.name });
    $('#artRole').textContent = pick(post.author.role);
    $('#artDate').textContent = fmt.date(post.published_at);
    $('#artRead').textContent = t('blog_min_read', { n: fmt.number(post.read_minutes) });
    $('#artSave').innerHTML = AurumBlog.saveBtn(post.id);
    $('#artCover').style.cssText = `--bf-a:${v.a};--bf-b:${v.b}`;
    $('#artCover').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="${v.icon}"/></svg>`;

    document.title = title + ' — ' + AurumUI.getBrand();
    const meta = document.querySelector('meta[name="description"]'); if(meta) meta.setAttribute('content', pick(post.excerpt));

    const url = location.href.split('#')[0];
    $('#shX').href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(title) + '&url=' + encodeURIComponent(url);
    $('#shLi').href = 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url);

    buildToc(); renderRelated(); jsonLd();
  }

  function progress(){
    const bar = $('#readProgress'), body = $('#articleBody');
    const update = () => {
      const r = body.getBoundingClientRect(), h = r.height - window.innerHeight * 0.6;
      const pct = Math.max(0, Math.min(1, (-r.top + window.innerHeight * 0.2) / (h > 0 ? h : 1)));
      bar.style.transform = 'scaleX(' + pct + ')';
    };
    window.addEventListener('scroll', update, { passive:true }); window.addEventListener('resize', update); update();
  }

  AurumAPI.get('/blog/posts').then(list => {
    posts = list; post = list.find(p => p.id === id) || list[0];
    render(); progress();
    $('#shCopy').addEventListener('click', async () => { if(await AurumUI.copy(location.href)) AurumUI.toast(t('art_link_copied'), 'success'); });
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-save]'); if(!b) return;
      AurumBlog.saved.toggle(b.dataset.save);
      $('#artSave').innerHTML = AurumBlog.saveBtn(post.id); renderRelated();
    });
    document.addEventListener('aurum:languagechange', render);
  }).catch(err => { console.error('Article failed to load', err); AurumUI.toast(t('form_err_generic'), 'error'); });
})();
