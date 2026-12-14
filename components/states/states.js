/* Loading / empty / error views — every data view in every module uses these. */
(function(){
  const K = AurumKit, t = (k, v) => AurumUI.t(k, v);
  K.state = {
    loading(el, rows){ el.innerHTML = `<div class="ak-skel" role="status" aria-label="${K.esc(t('ak_loading'))}">${'<i></i>'.repeat(rows || 5)}</div>`; },
    empty(el, o){
      o = o || {};
      el.innerHTML = `<div class="ak-state">${K.icon(K.ICONS.inbox)}<b>${K.esc(t(o.titleKey || 'ak_empty_title'))}</b>${o.textKey ? `<span>${K.esc(t(o.textKey))}</span>` : ''}</div>`;
    },
    error(el, o){
      o = o || {};
      el.innerHTML = `<div class="ak-state error">${K.icon(K.ICONS.alert)}<b>${K.esc(t('ak_error_title'))}</b><span>${K.esc(t('ak_error_text'))}</span>${o.onRetry ? `<button type="button" class="ak-btn" data-retry>${K.esc(t('ak_retry'))}</button>` : ''}</div>`;
      const b = el.querySelector('[data-retry]'); if(b) b.addEventListener('click', o.onRetry);
    }
  };
})();
