/* Side drawer for detail views (asset details, transaction details, user profile…) */
(function(){
  const K = AurumKit, t = (k) => AurumUI.t(k);
  let ov, dr, onClose;
  function ensure(){
    if(ov) return;
    ov = document.createElement('div'); ov.className = 'ak-ov';
    dr = document.createElement('aside'); dr.className = 'ak-drawer'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-modal', 'true');
    document.body.append(ov, dr);
    ov.addEventListener('click', close);
    document.addEventListener('keydown', e => { if(e.key === 'Escape') close(); });
  }
  function open(o){
    ensure(); onClose = o.onClose;
    dr.innerHTML = `<div class="ak-drawer-head"><h3>${K.esc(o.title)}</h3><button type="button" class="ak-x" aria-label="${K.esc(t('ui_close'))}">×</button></div><div class="ak-drawer-body"></div>`;
    dr.querySelector('.ak-x').addEventListener('click', close);
    const body = dr.querySelector('.ak-drawer-body');
    typeof o.body === 'string' ? (body.innerHTML = o.body) : body.appendChild(o.body);
    ov.classList.add('open'); dr.classList.add('open');
    return body;
  }
  function close(){ if(!dr) return; ov.classList.remove('open'); dr.classList.remove('open'); if(onClose){ const f = onClose; onClose = null; f(); } }
  K.drawer = { open, close };
})();
