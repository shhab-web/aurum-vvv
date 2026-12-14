/* ==========================================================================
   AURUM — White-label engine + "Brand & theme" customizer (window.AurumTheme)

   Production defaults come from assets/js/agency.config.js (brandName,
   theme.primary, theme.secondary). The floating panel lets an agency show a
   client their own brand live — colors, 3D hero, charts and every translated
   string in all 5 languages re-skin instantly — and copy the result straight
   into agency.config.js. Set features.themeCustomizer:false before launch:
   the panel disappears and visitors' saved demo choices are ignored.
   ========================================================================== */
(function(){

  const CFG = window.AURUM_CONFIG || {};
  const demo = !(CFG.features && CFG.features.themeCustomizer === false);
  const DEFAULTS = { primary:'#FFD700', secondary:'#00D4FF' };
  const base = Object.assign({}, DEFAULTS, CFG.theme || {});
  const PRESETS = {
    classic: { primary:'#FFD700', secondary:'#00D4FF' },
    emerald: { primary:'#2EE6A8', secondary:'#5B8CFF' },
    violet:  { primary:'#A78BFA', secondary:'#38BDF8' },
    rose:    { primary:'#FB7185', secondary:'#FBBF24' },
    ocean:   { primary:'#38BDF8', secondary:'#34D399' }
  };

  /* ---------- colour math ---------- */
  const hex2rgb = h => { h = h.replace('#',''); if(h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb2hex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const lighten = (h, k) => { const [r, g, b] = hex2rgb(h); return rgb2hex(r + (255 - r) * k, g + (255 - g) * k, b + (255 - b) * k); };
  const lum = h => { const [r, g, b] = hex2rgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

  /* ---------- storage ---------- */
  const store = {
    get(k){ try{ return JSON.parse(localStorage.getItem(k)); }catch(e){ return null; } },
    set(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} },
    del(k){ try{ localStorage.removeItem(k); }catch(e){} }
  };

  let current = Object.assign({}, base);
  let brand = CFG.brandName || 'AURUM';

  /* ---------- theme ---------- */
  function applyTheme(t, silent){
    current = { primary: t.primary, secondary: t.secondary };
    const root = document.documentElement.style;
    root.setProperty('--gold', t.primary);
    root.setProperty('--gold-light', lighten(t.primary, 0.35));
    root.setProperty('--gold-rgb', hex2rgb(t.primary).join(','));
    root.setProperty('--cyan', t.secondary);
    root.setProperty('--cyan-rgb', hex2rgb(t.secondary).join(','));
    root.setProperty('--on-accent', lum(t.primary) > 0.42 ? '#0A1628' : '#FFFFFF');
    if(!silent) document.dispatchEvent(new CustomEvent('aurum:themechange', { detail: current }));
  }

  /* ---------- brand name (logo, <title>, every translated string) ---------- */
  const origTitle = document.title;
  function applyBrand(){
    AurumUI.setBrand(brand);
    document.querySelectorAll('.logo').forEach(el => { el.textContent = brand; });
    document.title = origTitle.split('AURUM').join(brand);
    if(brand !== 'AURUM'){
      document.querySelectorAll('[data-i18n]').forEach(el => {
        if(el.children.length === 0 && el.textContent.indexOf('AURUM') > -1) el.textContent = el.textContent.split('AURUM').join(brand);
      });
    }
  }
  document.addEventListener('aurum:languagechange', applyBrand);

  function setBrand(name){
    brand = (name || '').trim() || (CFG.brandName || 'AURUM');
    if(demo) store.set('aurum_brand', brand);
    if(typeof applyLanguage === 'function') applyLanguage(currentLang); // restores clean strings, then event re-applies brand
    else applyBrand();
    document.dispatchEvent(new CustomEvent('aurum:brandchange', { detail: brand }));
  }

  /* ---------- panel ---------- */
  let panel = null, fab = null;
  function build(){
    fab = document.createElement('button');
    fab.type = 'button'; fab.className = 'theme-fab';
    fab.setAttribute('data-i18n-aria', 'th_open');
    fab.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.6-.7 1.6-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1a1.6 1.6 0 011.7-1.7H16c3 0 5.5-2.5 5.5-5.5C21.5 6 17.5 2 12 2z"/></svg>';
    document.body.appendChild(fab);

    panel = document.createElement('div');
    panel.className = 'theme-panel'; panel.hidden = true;
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-labelledby', 'thTitle');
    panel.innerHTML =
      '<div class="th-head"><div><b id="thTitle" data-i18n="th_title"></b><small data-i18n="th_sub"></small></div>' +
      '<button type="button" class="th-close" data-i18n-aria="ui_close" data-act="close">×</button></div>' +
      '<label class="th-label" data-i18n="th_brand"></label>' +
      '<input type="text" class="th-input" id="thBrand" maxlength="24" autocomplete="off">' +
      '<label class="th-label" data-i18n="th_presets"></label>' +
      '<div class="th-presets">' + Object.keys(PRESETS).map(k =>
        '<button type="button" class="th-preset" data-preset="' + k + '" style="--a:' + PRESETS[k].primary + ';--b:' + PRESETS[k].secondary + '"><i></i><span data-i18n="th_p_' + k + '"></span></button>').join('') + '</div>' +
      '<div class="th-colors">' +
        '<label><span data-i18n="th_primary"></span><input type="color" id="thPrimary"></label>' +
        '<label><span data-i18n="th_secondary"></span><input type="color" id="thSecondary"></label>' +
      '</div>' +
      '<div class="th-actions"><button type="button" class="th-btn" data-act="copy" data-i18n="th_copy"></button>' +
      '<button type="button" class="th-btn ghost" data-act="reset" data-i18n="ui_reset"></button></div>';
    document.body.appendChild(panel);
    AurumUI.applyI18n(fab); AurumUI.applyI18n(panel);
    sync();

    fab.addEventListener('click', () => panel.hidden ? open() : close());
    panel.addEventListener('click', e => {
      const preset = e.target.closest('[data-preset]');
      if(preset){ const p = PRESETS[preset.dataset.preset]; commit(p); return; }
      const act = e.target.closest('[data-act]'); if(!act) return;
      if(act.dataset.act === 'close') close();
      if(act.dataset.act === 'reset') reset();
      if(act.dataset.act === 'copy') copySettings();
    });
    panel.querySelector('#thPrimary').addEventListener('input', e => commit({ primary: e.target.value, secondary: current.secondary }));
    panel.querySelector('#thSecondary').addEventListener('input', e => commit({ primary: current.primary, secondary: e.target.value }));
    panel.querySelector('#thBrand').addEventListener('input', AurumUI.debounce(e => setBrand(e.target.value), 250));
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && !panel.hidden) close(); });
  }

  function sync(){
    if(!panel) return;
    panel.querySelector('#thPrimary').value = current.primary;
    panel.querySelector('#thSecondary').value = current.secondary;
    panel.querySelector('#thBrand').value = brand === 'AURUM' ? '' : brand;
    panel.querySelector('#thBrand').placeholder = 'AURUM';
  }
  function commit(t){ applyTheme(t); if(demo) store.set('aurum_theme', t); sync(); }
  function open(){ panel.hidden = false; }
  function close(){ panel.hidden = true; }
  function reset(){
    store.del('aurum_theme'); store.del('aurum_brand');
    brand = CFG.brandName || 'AURUM';
    applyTheme(base); sync();
    if(typeof applyLanguage === 'function') applyLanguage(currentLang);
  }
  async function copySettings(){
    const txt = "// paste into assets/js/agency.config.js\n" +
                "brandName: '" + brand.replace(/'/g, "\\'") + "',\n" +
                "theme: { primary: '" + current.primary + "', secondary: '" + current.secondary + "' },";
    AurumUI.toast(AurumUI.t((await AurumUI.copy(txt)) ? 'th_copied' : 'th_copy_fail'), 'success');
  }

  /* ---------- init ---------- */
  function init(){
    const saved = demo ? store.get('aurum_theme') : null;
    const savedBrand = demo ? store.get('aurum_brand') : null;
    applyTheme(saved || base, true);
    if(savedBrand && savedBrand !== brand){
      brand = savedBrand;
      if(typeof applyLanguage === 'function') applyLanguage(currentLang); else applyBrand(); // event re-applies brand on clean strings
    } else applyBrand();
    if(demo) build();
  }
  // apply colours as early as possible; brand needs the DOM
  applyTheme((demo && store.get('aurum_theme')) || base, true);
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();

  window.AurumTheme = { open: () => { if(panel) open(); }, close, apply: commit, reset, setBrand, get: () => ({ brand, theme: current }) };
})();
