/* KPI card + generic card builders (return HTML strings). */
(function(){
  const K = AurumKit, t = (k, v) => AurumUI.t(k, v);
  /* K.kpi({ labelKey, value:'$1,200', delta:2.4 (percent, optional), hintKey }) */
  K.kpi = o => {
    let foot = '';
    if(o.delta != null){
      const cls = o.delta > 0 ? 'ak-up' : (o.delta < 0 ? 'ak-down' : 'ak-flat');
      foot += `<span class="ak-delta ${cls}">${o.delta > 0 ? '+' : ''}${AurumUI.fmt.number(o.delta, { maximumFractionDigits:2 })}%</span>`;
    }
    if(o.hintKey) foot += `<span>${K.esc(t(o.hintKey))}</span>`;
    return `<div class="ak-card ak-kpi"><span class="ak-kpi-label">${K.esc(t(o.labelKey))}</span><b class="ak-kpi-value">${K.esc(o.value)}</b>${foot ? `<div class="ak-kpi-foot">${foot}</div>` : ''}</div>`;
  };
  /* K.card({ titleKey, tools:'<html>', body:'<html>', id:'x' }) */
  K.card = o => `<section class="ak-card" ${o.id ? `id="${K.esc(o.id)}"` : ''}><div class="ak-card-head"><h3>${K.esc(t(o.titleKey))}</h3>${o.tools ? `<div class="ak-tools">${o.tools}</div>` : ''}</div>${o.body || ''}</section>`;
  K.pageHead = (titleKey, subKey) => `<h1 class="ak-h1">${K.esc(t(titleKey))}</h1>${subKey ? `<p class="ak-sub">${K.esc(t(subKey))}</p>` : ''}`;
})();
