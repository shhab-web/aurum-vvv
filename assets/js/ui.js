/* ==========================================================================
   AURUM — Shared UI utilities (window.AurumUI)
   toast · copy · t() with {variables} · locale-aware formatting · CSV download
   Depends on i18n.js (translations / currentLang). No other dependency.
   ========================================================================== */
(function(){

  const T = ()=> (typeof translations !== 'undefined' ? translations : {});
  const lang = ()=> (typeof currentLang !== 'undefined' ? currentLang : 'en');

  /* Translate a key, with {var} replacement. Falls back to English, then to
     the supplied fallback, then to the key itself. */
  function t(key, vars, fallback){
    const dict = T();
    let s = (dict[lang()] && dict[lang()][key]) ?? (dict.en && dict.en[key]) ?? fallback ?? key;
    if(vars) Object.keys(vars).forEach(k=>{ s = s.split('{'+k+'}').join(vars[k]); });
    return brandify(s);
  }

  /* White-label: every dynamic string passes through here so the brand name
     configured in agency.config.js (or typed in the theme panel) is applied
     to JS-rendered content too, not just static markup. */
  let brand = 'AURUM';
  function brandify(s){ return (brand !== 'AURUM' && typeof s === 'string') ? s.split('AURUM').join(brand) : s; }
  function setBrand(b){ brand = (b && b.trim()) || 'AURUM'; }
  function getBrand(){ return brand; }

  /* pick the current language out of a {en,ar,zh,hi,fr} object from the API */
  function pick(obj){
    if(obj == null) return '';
    if(typeof obj === 'string') return brandify(obj);
    return brandify(obj[lang()] || obj.en || '');
  }

  /* Locale for Intl APIs. Arabic would otherwise render Arabic-Indic digits,
     which clash with the monospace numeric style — force Latin digits. */
  function locale(){
    const l = lang();
    return l === 'ar' ? 'ar-u-nu-latn' : (l === 'hi' ? 'hi-u-nu-latn' : l);
  }

  const fmt = {
    number(v, opts){ return new Intl.NumberFormat(locale(), opts).format(v); },
    currency(v, opts){ return new Intl.NumberFormat(locale(), Object.assign({ style:'currency', currency:'USD' }, opts)).format(v); },
    date(iso, opts){ return new Intl.DateTimeFormat(locale(), Object.assign({ year:'numeric', month:'short', day:'numeric' }, opts)).format(new Date(iso)); },
    relative(ts){
      const diff = Math.round((ts - Date.now()) / 1000);
      const rtf = new Intl.RelativeTimeFormat(locale(), { numeric:'auto', style:'short' });
      const abs = Math.abs(diff);
      if(abs < 60) return rtf.format(diff, 'second');
      if(abs < 3600) return rtf.format(Math.round(diff/60), 'minute');
      if(abs < 86400) return rtf.format(Math.round(diff/3600), 'hour');
      return rtf.format(Math.round(diff/86400), 'day');
    }
  };

  function shortAddr(a){ return a ? a.slice(0,6) + '…' + a.slice(-4) : ''; }
  function debounce(fn, ms){ let h; return (...a)=>{ clearTimeout(h); h = setTimeout(()=>fn(...a), ms||200); }; }

  /* Apply data-i18n to a subtree (for nodes created after the initial pass) */
  function applyI18n(root){
    const dict = T()[lang()] || {};
    (root || document).querySelectorAll('[data-i18n]').forEach(el=>{
      const v = dict[el.getAttribute('data-i18n')] ?? (T().en||{})[el.getAttribute('data-i18n')];
      if(v !== undefined) el.textContent = v;
    });
    (root || document).querySelectorAll('[data-i18n-placeholder]').forEach(el=>{
      const v = dict[el.getAttribute('data-i18n-placeholder')] ?? (T().en||{})[el.getAttribute('data-i18n-placeholder')];
      if(v !== undefined) el.setAttribute('placeholder', v);
    });
    (root || document).querySelectorAll('[data-i18n-aria]').forEach(el=>{
      const v = dict[el.getAttribute('data-i18n-aria')] ?? (T().en||{})[el.getAttribute('data-i18n-aria')];
      if(v !== undefined) el.setAttribute('aria-label', v);
    });
  }

  /* ---------- toast ---------- */
  function toast(message, type, ms){
    let box = document.getElementById('aurumToasts');
    if(!box){
      box = document.createElement('div');
      box.id = 'aurumToasts'; box.className = 'aurum-toasts';
      box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
      document.body.appendChild(box);
    }
    const el = document.createElement('div');
    el.className = 'aurum-toast ' + (type || 'info');
    el.textContent = message;
    box.appendChild(el);
    requestAnimationFrame(()=> el.classList.add('show'));
    setTimeout(()=>{ el.classList.remove('show'); setTimeout(()=> el.remove(), 300); }, ms || 3200);
  }

  async function copy(text){
    try{ await navigator.clipboard.writeText(text); return true; }
    catch(e){
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false; try{ ok = document.execCommand('copy'); }catch(_){}
      ta.remove(); return ok;
    }
  }

  function download(filename, text, mime){
    const blob = new Blob(['\ufeff' + text], { type: (mime || 'text/plain') + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=> URL.revokeObjectURL(url), 500);
  }


  /* Honest status labels: while the built-in mock API answers, "Live" pills are
     relabelled "Simulated data" — never imply real-time data that isn't real. */
  function markLive(root){
    const mock = window.AurumAPI ? AurumAPI.isMock() : true;
    if(!mock) return;
    (root || document).querySelectorAll('.live-pill').forEach(p => {
      p.classList.add('sim');
      const label = p.querySelector('[data-i18n]');
      if(label){ label.setAttribute('data-i18n', 'ui_simulated'); label.textContent = t('ui_simulated'); }
    });
  }

  function csvEscape(v){ const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }

  window.AurumUI = { markLive, t, pick, brandify, setBrand, getBrand, locale, fmt, shortAddr, debounce, applyI18n, toast, copy, download, csvEscape };
})();
