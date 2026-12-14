/* ==========================================================================
   AURUM — Compliance kit (window.AurumConsent)

   What this gives an agency out of the box:
   - Granular consent (necessary / analytics / marketing) with Accept and Reject
     given EQUAL visual weight (a common dark-pattern complaint otherwise)
   - A consent record (version, timestamp, choices) + an audit log in
     localStorage, so you can show WHEN and WHAT a visitor agreed to
   - Script gating: any tag written as
         <script type="text/plain" data-consent="analytics" src="..."></script>
     stays inert until that category is granted, then activates itself
   - "Cookie settings" link injected into every footer, so consent can be
     changed as easily as it was given
   - A risk-disclosure line injected into every footer

   IMPORTANT: this is UI + mechanics. Wording and legal sufficiency depend on
   the client's jurisdiction — have their counsel review every string
   (assets/js/i18n.js: cc_* and risk_notice) before launch.
   ========================================================================== */
(function(){

  const CFG = window.AURUM_CONFIG || {};
  const feats = CFG.features || {};
  const VERSION = (CFG.consent && CFG.consent.version) || 1;
  const KEY = 'aurum_consent', LOG = 'aurum_consent_log';
  const listeners = [];
  let modal = null, banner = null;

  /* ---------- storage ---------- */
  function read(){
    try{ const c = JSON.parse(localStorage.getItem(KEY)); return (c && c.version === VERSION) ? c : null; }
    catch(e){ return null; }
  }
  function pushLog(rec, source){
    try{
      const log = JSON.parse(localStorage.getItem(LOG) || '[]');
      log.push(Object.assign({ source }, rec));
      localStorage.setItem(LOG, JSON.stringify(log.slice(-25)));
    }catch(e){}
  }
  function write(choices, source){
    const rec = { version: VERSION, timestamp: new Date().toISOString(), necessary: true,
                  analytics: !!choices.analytics, marketing: !!choices.marketing };
    try{ localStorage.setItem(KEY, JSON.stringify(rec)); }catch(e){}
    pushLog(rec, source);
    activateGated(rec);
    listeners.forEach(fn => { try{ fn(rec); }catch(e){} });
    document.dispatchEvent(new CustomEvent('aurum:consent', { detail: rec }));
    return rec;
  }

  /* ---------- script gating ---------- */
  function activateGated(rec){
    document.querySelectorAll('script[type="text/plain"][data-consent]').forEach(el => {
      if(el.dataset.activated || !rec[el.dataset.consent]) return;
      const s = document.createElement('script');
      Array.from(el.attributes).forEach(a => { if(a.name !== 'type' && a.name !== 'data-consent') s.setAttribute(a.name, a.value); });
      s.text = el.text;
      el.dataset.activated = '1';
      el.parentNode.insertBefore(s, el.nextSibling);
    });
  }

  /* ---------- UI ---------- */
  function build(){
    banner = document.createElement('div');
    banner.className = 'cc-banner'; banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-labelledby', 'ccTitle'); banner.hidden = true;
    banner.innerHTML =
      '<div class="cc-text"><strong id="ccTitle" data-i18n="cc_title"></strong><p data-i18n="cc_text"></p></div>' +
      '<div class="cc-actions">' +
        '<button type="button" class="cc-link" data-act="customize" data-i18n="cc_customize"></button>' +
        /* Reject and Accept are deliberately the same style/size */
        '<button type="button" class="cc-btn" data-act="reject" data-i18n="cc_reject"></button>' +
        '<button type="button" class="cc-btn" data-act="accept" data-i18n="cc_accept"></button>' +
      '</div>';
    document.body.appendChild(banner);

    modal = document.createElement('div');
    modal.className = 'cc-modal'; modal.hidden = true;
    modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'ccSetTitle');
    const row = (id, locked) =>
      '<label class="cc-row"><span class="cc-row-text"><b data-i18n="cc_cat_' + id + '"></b><small data-i18n="cc_cat_' + id + '_d"></small></span>' +
      '<span class="cc-switch"><input type="checkbox" data-cat="' + id + '"' + (locked ? ' checked disabled' : '') + '><i></i></span></label>';
    modal.innerHTML =
      '<div class="cc-panel"><h2 id="ccSetTitle" data-i18n="cc_settings_title"></h2>' +
      row('necessary', true) + row('analytics') + row('marketing') +
      '<div class="cc-actions"><button type="button" class="cc-btn" data-act="save" data-i18n="cc_save"></button>' +
      '<button type="button" class="cc-btn" data-act="accept" data-i18n="cc_accept"></button></div></div>';
    document.body.appendChild(modal);

    AurumUI.applyI18n(banner); AurumUI.applyI18n(modal);

    banner.addEventListener('click', e => {
      const act = e.target.closest('[data-act]'); if(!act) return;
      if(act.dataset.act === 'accept') { write({ analytics:true, marketing:true }, 'banner'); hideBanner(); }
      if(act.dataset.act === 'reject') { write({ analytics:false, marketing:false }, 'banner'); hideBanner(); }
      if(act.dataset.act === 'customize') openSettings();
    });
    modal.addEventListener('click', e => {
      if(e.target === modal) closeSettings();
      const act = e.target.closest('[data-act]'); if(!act) return;
      if(act.dataset.act === 'accept'){ write({ analytics:true, marketing:true }, 'settings'); closeSettings(); hideBanner(); }
      if(act.dataset.act === 'save'){
        write({ analytics: modal.querySelector('[data-cat="analytics"]').checked,
                marketing: modal.querySelector('[data-cat="marketing"]').checked }, 'settings');
        closeSettings(); hideBanner();
      }
    });
    document.addEventListener('keydown', e => { if(e.key === 'Escape' && !modal.hidden) closeSettings(); });
  }

  function showBanner(){ banner.hidden = false; document.documentElement.classList.add('has-cookie-banner'); }
  function hideBanner(){ banner.hidden = true; document.documentElement.classList.remove('has-cookie-banner'); }

  function openSettings(){
    const c = read() || {};
    modal.querySelector('[data-cat="analytics"]').checked = !!c.analytics;
    modal.querySelector('[data-cat="marketing"]').checked = !!c.marketing;
    modal.hidden = false;
    const first = modal.querySelector('input:not([disabled])'); if(first) first.focus();
  }
  function closeSettings(){ modal.hidden = true; }

  function injectFooter(){
    const box = document.querySelector('footer .container'); if(!box) return;
    if(feats.riskNotice !== false && !box.querySelector('.risk-notice')){
      const p = document.createElement('p');
      p.className = 'risk-notice'; p.setAttribute('data-i18n', 'risk_notice');
      const first = box.querySelector('p'); first ? first.after(p) : box.appendChild(p);
    }
    const links = box.querySelector('.foot-links');
    if(feats.cookieBanner !== false && links && !links.querySelector('[data-cc-open]')){
      const a = document.createElement('a');
      a.href = '#'; a.setAttribute('data-cc-open', ''); a.setAttribute('data-i18n', 'cc_link');
      links.appendChild(a);
    }
    AurumUI.applyI18n(box);
  }

  document.addEventListener('click', e => {
    if(e.target.closest('[data-cc-open]')){ e.preventDefault(); if(modal) openSettings(); }
  });

  function init(){
    injectFooter();
    if(feats.cookieBanner === false){ window.AurumConsent = api(); return; }
    build();
    const rec = read();
    if(rec) activateGated(rec); else showBanner();
    window.AurumConsent = api();
  }

  function api(){
    return {
      get: read,
      has: cat => { const c = read(); return !!(c && c[cat]); },
      onChange: fn => listeners.push(fn),
      openSettings: () => modal && openSettings(),
      reset: () => { try{ localStorage.removeItem(KEY); }catch(e){} if(banner) showBanner(); },
      log: () => { try{ return JSON.parse(localStorage.getItem(LOG) || '[]'); }catch(e){ return []; } }
    };
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
