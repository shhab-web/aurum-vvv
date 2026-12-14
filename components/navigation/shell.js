/* ==========================================================================
   AurumKit.shell — the dashboard frame (top bar, sidebar, hash routing,
   mock-data notice, footer risk line). A module page is just:

       <div id="app"></div>
       ...scripts...
       AurumKit.shell({
         titleKey:'inv_title',
         nav:[ { id:'overview', labelKey:'inv_nav_overview', icon:'M3 3h7v9H3z…' }, … ],
         views:{ overview: ctx => { ctx.el.innerHTML = …; return cleanupFn; }, … },
         defaultView:'overview'
       });

   A view receives { el, go(id) } and may return a cleanup function. Errors thrown
   (or rejected) inside a view are caught and shown as an error state with Retry.
   ========================================================================== */
(function(){
  const K = AurumKit, t = k => AurumUI.t(k);

  K.shell = function(cfg){
    const root = document.getElementById('app');
    const base = cfg.base || '../../';
    const mock = AurumAPI.isMock();
    root.className = 'ak-app';
    root.innerHTML = `
      <header class="ak-top">
        <a class="ak-brand" href="${base}index.html">AURUM</a>
        <span class="ak-title" data-i18n="${K.esc(cfg.titleKey)}"></span>
        <span class="ak-spacer"></span>
        ${mock ? `<span class="ak-badge" data-i18n="ui_demo"></span>` : ''}
        <a class="ak-link" href="${cfg.hubPath || '../index.html'}" data-i18n="ak_modules"></a>
        <a class="ak-link" href="${base}index.html" data-i18n="ak_back_site"></a>
        <div class="lang-switch" id="langSwitch">
          <button class="lang-btn" id="langBtn" aria-haspopup="true" aria-expanded="false"><span id="langLabel">EN</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg></button>
          <div class="lang-menu" role="menu">
            <button data-lang="en">English <span class="lang-code">EN</span></button>
            <button data-lang="ar">العربية <span class="lang-code">AR</span></button>
            <button data-lang="zh">中文 <span class="lang-code">ZH</span></button>
            <button data-lang="hi">हिन्दी <span class="lang-code">HI</span></button>
            <button data-lang="fr">Français <span class="lang-code">FR</span></button>
          </div>
        </div>
      </header>
      <div class="ak-body ${cfg.nav.length < 2 ? 'ak-solo' : ''}">
        <nav class="ak-side" aria-label="modules">${cfg.nav.map(n =>
          `<a class="ak-nav" href="#${K.esc(n.id)}" data-view="${K.esc(n.id)}">${K.icon(n.icon)}<span data-i18n="${K.esc(n.labelKey)}"></span></a>`).join('')}</nav>
        <main class="ak-main" id="akMain"></main>
      </div>
      <footer class="ak-foot">
        <p data-i18n="risk_notice"></p>
        ${mock ? `<p><b data-i18n="ui_demo"></b> — <span data-i18n="ak_mock_note"></span></p>` : ''}
      </footer>`;
    AurumUI.applyI18n(root);

    const main = document.getElementById('akMain');
    let cleanup = null, current = null, seq = 0;

    function viewId(){ const h = location.hash.replace('#', ''); return cfg.views[h] ? h : cfg.defaultView; }
    async function render(){
      if(typeof cleanup === 'function'){ try{ cleanup(); }catch(e){} cleanup = null; }
      const mine = ++seq;
      current = viewId();
      root.querySelectorAll('.ak-nav').forEach(a => a.classList.toggle('active', a.dataset.view === current));
      K.drawer && K.drawer.close();
      main.innerHTML = '';
      try{
        const done = await cfg.views[current]({ el:main, go:id => { location.hash = id; } });
        if(mine !== seq){ if(typeof done === 'function') done(); return; }   // a newer view took over
        cleanup = done;
      }
      catch(err){ console.error('View failed:', current, err); K.state.error(main, { onRetry:render }); }
      AurumUI.applyI18n(main);
      AurumUI.markLive && AurumUI.markLive(main);
    }
    window.addEventListener('hashchange', render);
    // re-render the current view so every number/date/label follows the new language
    document.addEventListener('aurum:languagechange', () => { if(current) render(); });
    document.addEventListener('aurum:themechange', () => { if(current) render(); });
    render();
    return { render, go:id => { location.hash = id; } };
  };
})();
