/* Date-range tabs. K.range(el, { options:[{id,labelKey}], active:'30d', onChange(id) }) */
(function(){
  const K = AurumKit, t = (k) => AurumUI.t(k);
  K.range = (el, o) => {
    let active = o.active || o.options[0].id;
    const paint = () => {
      el.className = 'ak-range'; el.setAttribute('role', 'tablist');
      el.innerHTML = o.options.map(x => `<button type="button" role="tab" data-id="${K.esc(x.id)}" class="${x.id === active ? 'active' : ''}" aria-selected="${x.id === active}">${K.esc(t(x.labelKey))}</button>`).join('');
    };
    paint();
    el.addEventListener('click', e => { const b = e.target.closest('[data-id]'); if(!b || b.dataset.id === active) return; active = b.dataset.id; paint(); o.onChange(active); });
    return { get: () => active, refresh: paint };
  };
})();
