/* ==========================================================================
   AURUM — Investment & Portfolio module
   Views: overview · holdings (+ asset drawer) · transactions · watchlist ·
          reports · activity
   Depends only on: the component kit (components/), AurumAPI, AurumUI.
   Data comes from AurumAPI.get('/investment/...'); see
   backend-integration/modules/investment.txt for the contract.
   ========================================================================== */
(function(){
  const K = AurumKit, fmt = AurumUI.fmt, t = (k, v) => AurumUI.t(k, v), esc = K.esc;
  const CLS = { equities:'inv_cls_equities', bonds:'inv_cls_bonds', crypto:'inv_cls_crypto', real_assets:'inv_cls_real', cash:'inv_cls_cash' };
  const RANGES = [ { id:'1m', labelKey:'inv_r_1m' }, { id:'3m', labelKey:'inv_r_3m' }, { id:'6m', labelKey:'inv_r_6m' }, { id:'1y', labelKey:'inv_r_1y' }, { id:'all', labelKey:'inv_r_all' } ];
  const DAYS = { '1m':30, '3m':92, '6m':183, '1y':365, 'all':99999 };
  const money = (v, d) => fmt.currency(v, { minimumFractionDigits:d || 0, maximumFractionDigits:d || 0 });
  const num = (v, d) => fmt.number(v, { maximumFractionDigits: d == null ? 4 : d });
  const pct = v => (v > 0 ? '+' : '') + fmt.number(v, { minimumFractionDigits:2, maximumFractionDigits:2 }) + '%';
  const tone = v => v > 0 ? 'ak-up' : (v < 0 ? 'ak-down' : 'ak-flat');
  const cache = {};
  const get = path => cache[path] || (cache[path] = AurumAPI.get(path).catch(e => { delete cache[path]; throw e; }));

  /* ---------- shared bits ---------- */
  const EV_ICON = { buy:'M12 5v14M5 12l7 7 7-7', sell:'M12 19V5M5 12l7-7 7 7', dividend:'M12 1v22M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6', deposit:'M12 5v14M5 12h14', withdrawal:'M5 12h14', fee:'M12 8v4m0 4h.01M12 22a10 10 0 100-20 10 10 0 000 20z', rebalance:'M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3', alert:'M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9' };
  function eventText(ev){
    const a = Math.abs(ev.amount || 0);
    return t('inv_act_' + ev.kind, { symbol:ev.symbol || '', qty:ev.quantity != null ? num(Math.abs(ev.quantity)) : '', amount:money(a, 2) });
  }
  function eventList(events){
    return `<ul class="ak-list">${events.map(ev => `<li><span class="ak-ico">${K.icon(EV_ICON[ev.kind] || EV_ICON.alert)}</span>
      <span style="flex:1;min-width:0">${esc(eventText(ev))}<br><span class="ak-muted">${esc(fmt.date(ev.ts, { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }))}</span></span></li>`).join('')}</ul>`;
  }
  const asOf = s => new Date(s.as_of + 'T00:00:00Z').getTime();

  /* ---------- 1. overview ---------- */
  async function overview(ctx){
    const el = ctx.el;
    el.innerHTML = K.pageHead('inv_ov_title', 'inv_ov_sub') + '<div id="body"></div>';
    const body = el.querySelector('#body'); K.state.loading(body, 8);
    const [s, alloc, act] = await Promise.all([get('/investment/summary'), get('/investment/allocation'), get('/investment/activity')]);
    body.innerHTML = `
      <div class="ak-grid c4">
        ${K.kpi({ labelKey:'inv_k_value', value:money(s.total_value) })}
        ${K.kpi({ labelKey:'inv_k_day', value:(s.day_change_value >= 0 ? '+' : '') + money(s.day_change_value), delta:s.day_change_pct })}
        ${K.kpi({ labelKey:'inv_k_pl', value:(s.unrealized_pl >= 0 ? '+' : '') + money(s.unrealized_pl), delta:s.unrealized_pl_pct })}
        <div class="ak-card ak-kpi"><span class="ak-kpi-label">${esc(t('inv_k_cash'))}</span><b class="ak-kpi-value">${esc(money(s.cash))}</b><div class="ak-kpi-foot"><span>${esc(t('inv_h_invested', { amount:money(s.invested) }))}</span></div></div>
      </div>
      <div class="ak-grid c21">
        ${K.card({ titleKey:'inv_perf_title', tools:'<div id="rg"></div><label class="ak-muted" style="display:flex;gap:6px;align-items:center;cursor:pointer"><input type="checkbox" id="bm" checked><span>' + esc(t('inv_benchmark')) + '</span></label>', body:'<div class="ak-chart" id="perfBox"><canvas id="perfC"></canvas></div>' })}
        ${K.card({ titleKey:'inv_alloc_title', tools:'<select class="ak-select" id="grp"><option value="class">' + esc(t('inv_group_class')) + '</option><option value="asset">' + esc(t('inv_group_asset')) + '</option></select>', body:'<div class="ak-chart"><canvas id="allocC"></canvas></div>' })}
      </div>
      ${K.card({ titleKey:'inv_recent', tools:'<button type="button" class="ak-btn" id="all">' + esc(t('inv_view_all')) + '</button>', body:eventList(act.slice(0, 5)) })}`;

    /* performance + benchmark */
    let range = '3m', data = null;
    const drawPerf = () => {
      const o = { month:'short', day:'numeric' }, longRange = range === '1y' || range === 'all';
      const series = [{ label:t('inv_portfolio'), data:data.portfolio_pct }];
      if(body.querySelector('#bm').checked) series.push({ label:t('inv_bench_name'), data:data.benchmark_pct, color:'#8892A0', dashed:true, noFill:true });
      K.charts.line(body.querySelector('#perfC'), { labels:data.labels.map(l => fmt.date(l, longRange ? { month:'short', year:'2-digit' } : o)), series, yFormat:v => num(v, 1) + '%' });
    };
    const loadPerf = async () => { data = await get('/investment/performance?range=' + range); drawPerf(); };
    K.range(body.querySelector('#rg'), { options:RANGES, active:range, onChange:id => { range = id; loadPerf(); } });
    body.querySelector('#bm').addEventListener('change', drawPerf);
    await loadPerf();

    /* allocation */
    const drawAlloc = () => {
      const byClass = body.querySelector('#grp').value === 'class', rows = byClass ? alloc.by_class : alloc.by_asset;
      K.charts.doughnut(body.querySelector('#allocC'), { labels:rows.map(r => byClass ? t(CLS[r.class]) : r.symbol), data:rows.map(r => r.percent), valueFormat:v => num(v, 1) + '%' });
    };
    body.querySelector('#grp').addEventListener('change', drawAlloc); drawAlloc();
    body.querySelector('#all').addEventListener('click', () => ctx.go('activity'));
    return () => { K.charts.destroy(body.querySelector('#perfC')); K.charts.destroy(body.querySelector('#allocC')); };
  }

  /* ---------- 2. holdings + asset drawer ---------- */
  async function holdings(ctx){
    ctx.el.innerHTML = K.pageHead('inv_h_title', 'inv_h_sub') + '<div class="ak-card"><div id="tbl"></div></div>';
    const host = ctx.el.querySelector('#tbl');
    const table = new K.DataTable(host, {
      pageSize:8, defaultSort:{ key:'value', dir:'desc' }, exportName:'holdings', searchText:r => r.symbol + ' ' + r.name,
      filters:[{ id:'class', labelKey:'inv_col_class', options:Object.keys(CLS).filter(c => c !== 'cash').map(c => ({ value:c, labelKey:CLS[c] })), match:(r, v) => r.class === v }],
      columns:[
        { key:'symbol', labelKey:'inv_col_asset', sortable:true, render:r => `<span class="ak-sym">${esc(r.symbol)}</span><small>${esc(r.name)}</small>` },
        { key:'class', labelKey:'inv_col_class', sortable:true, render:r => esc(t(CLS[r.class])) },
        { key:'quantity', labelKey:'inv_col_qty', num:true, sortable:true, render:r => num(r.quantity) },
        { key:'avg_cost', labelKey:'inv_col_avg', num:true, sortable:true, render:r => money(r.avg_cost, 2) },
        { key:'price', labelKey:'inv_col_price', num:true, sortable:true, render:r => money(r.price, 2) },
        { key:'value', labelKey:'inv_col_value', num:true, sortable:true, render:r => money(r.value) },
        { key:'pl_pct', labelKey:'inv_col_pl', num:true, sortable:true, render:r => `<span class="${tone(r.pl)}">${esc(pct(r.pl_pct))}</span>` },
        { key:'weight', labelKey:'inv_col_weight', num:true, sortable:true, render:r => num(r.weight, 1) + '%' }
      ],
      onRowClick:r => openAsset(r)
    });
    table.setLoading();
    try{ table.setRows(await get('/investment/holdings')); }catch(e){ table.setError(e, () => holdings(ctx)); }
  }

  async function openAsset(h){
    const [s, tx] = await Promise.all([get('/investment/summary'), get('/investment/transactions')]);
    const body = document.createElement('div');
    const mine = tx.filter(x => x.symbol === h.symbol).slice(0, 5);
    body.innerHTML = `<p class="ak-muted" style="margin-top:-8px">${esc(h.name)} · ${esc(t(CLS[h.class]))}</p>
      <dl class="ak-dl">
        <div><dt>${esc(t('inv_col_qty'))}</dt><dd>${esc(num(h.quantity))}</dd></div><div><dt>${esc(t('inv_col_price'))}</dt><dd>${esc(money(h.price, 2))}</dd></div>
        <div><dt>${esc(t('inv_col_avg'))}</dt><dd>${esc(money(h.avg_cost, 2))}</dd></div><div><dt>${esc(t('inv_col_value'))}</dt><dd>${esc(money(h.value))}</dd></div>
        <div><dt>${esc(t('inv_col_pl'))}</dt><dd class="${tone(h.pl)}">${esc((h.pl > 0 ? '+' : '') + money(h.pl))} (${esc(pct(h.pl_pct))})</dd></div><div><dt>${esc(t('inv_col_weight'))}</dt><dd>${esc(num(h.weight, 1))}%</dd></div>
      </dl>
      <h4 style="margin:18px 0 8px;font-size:.9rem">${esc(t('inv_d_price30'))}</h4><div class="ak-chart" style="min-height:160px"><canvas id="dwC"></canvas></div>
      <h4 style="margin:22px 0 4px;font-size:.9rem">${esc(t('inv_d_recent'))}</h4>
      ${mine.length ? `<ul class="ak-list">${mine.map(x => `<li><span style="flex:1">${esc(t('inv_tx_' + x.type))}<br><span class="ak-muted">${esc(fmt.date(x.date))}</span></span><b class="${tone(x.amount)}" style="font-family:var(--font-mono)">${esc((x.amount > 0 ? '+' : '') + money(x.amount, 2))}</b></li>`).join('')}</ul>` : `<p class="ak-muted">${esc(t('inv_d_none'))}</p>`}`;
    K.drawer.open({ title:h.symbol, body, onClose:() => K.charts.destroy(body.querySelector('#dwC')) });
    const end = asOf(s), labels = h.price_history.map((_, i) => fmt.date(end - (h.price_history.length - 1 - i) * 86400000, { month:'short', day:'numeric' }));
    K.charts.line(body.querySelector('#dwC'), { labels, series:[{ label:h.symbol, data:h.price_history }], yFormat:v => money(v, v < 100 ? 2 : 0) });
  }

  /* ---------- 3. transactions ---------- */
  async function transactions(ctx){
    ctx.el.innerHTML = K.pageHead('inv_t_title', 'inv_t_sub') + `<div class="ak-card"><div class="ak-toolbar"><span class="ak-muted">${esc(t('inv_period'))}</span><div id="rg"></div></div><div id="tbl"></div></div>`;
    const table = new K.DataTable(ctx.el.querySelector('#tbl'), {
      pageSize:10, defaultSort:{ key:'date', dir:'desc' }, exportName:'transactions', searchText:r => (r.symbol || '') + ' ' + (r.name || '') + ' ' + r.type,
      filters:[
        { id:'type', labelKey:'inv_col_type', options:['buy','sell','dividend','deposit','withdrawal','fee'].map(v => ({ value:v, labelKey:'inv_tx_' + v })), match:(r, v) => r.type === v },
        { id:'status', labelKey:'inv_col_status', options:['completed','pending','failed'].map(v => ({ value:v, labelKey:'status_' + v })), match:(r, v) => r.status === v }
      ],
      columns:[
        { key:'date', labelKey:'inv_col_date', sortable:true, render:r => esc(fmt.date(r.date)) },
        { key:'type', labelKey:'inv_col_type', sortable:true, render:r => esc(t('inv_tx_' + r.type)) },
        { key:'symbol', labelKey:'inv_col_asset', sortable:true, value:r => r.symbol || '', render:r => r.symbol ? `<span class="ak-sym">${esc(r.symbol)}</span><small>${esc(r.name)}</small>` : '—' },
        { key:'quantity', labelKey:'inv_col_qty', num:true, value:r => r.quantity == null ? '' : r.quantity, render:r => r.quantity == null ? '—' : esc(num(r.quantity)) },
        { key:'price', labelKey:'inv_col_price', num:true, value:r => r.price == null ? '' : r.price, render:r => r.price == null ? '—' : esc(money(r.price, 2)) },
        { key:'amount', labelKey:'inv_col_amount', num:true, sortable:true, render:r => `<span class="${tone(r.amount)}">${esc((r.amount > 0 ? '+' : '') + money(r.amount, 2))}</span>` },
        { key:'status', labelKey:'inv_col_status', sortable:true, render:r => K.pill(r.status, t('status_' + r.status)) }
      ]
    });
    table.setLoading();
    try{
      const [s, all] = await Promise.all([get('/investment/summary'), get('/investment/transactions')]);
      const apply = id => { const from = asOf(s) - DAYS[id] * 86400000; table.setRows(all.filter(r => id === 'all' || new Date(r.date).getTime() >= from)); };
      K.range(ctx.el.querySelector('#rg'), { options:RANGES, active:'all', onChange:apply }); apply('all');
    }catch(e){ table.setError(e, () => transactions(ctx)); }
  }

  /* ---------- 4. watchlist ---------- */
  async function watchlist(ctx){
    ctx.el.innerHTML = K.pageHead('inv_w_title', 'inv_w_sub') + `<div class="ak-card"><div class="ak-toolbar"><select class="ak-select" id="pick"></select><button type="button" class="ak-btn primary" id="add"></button></div><div id="tbl"></div></div>`;
    const el = ctx.el, pick = el.querySelector('#pick'), add = el.querySelector('#add');
    add.textContent = t('inv_w_add');
    const table = new K.DataTable(el.querySelector('#tbl'), {
      pageSize:20, exportName:null, defaultSort:{ key:'symbol', dir:'asc' }, searchText:r => r.symbol + ' ' + r.name,
      columns:[
        { key:'symbol', labelKey:'inv_col_asset', sortable:true, render:r => `<span class="ak-sym">${esc(r.symbol)}</span><small>${esc(r.name)}</small>` },
        { key:'price', labelKey:'inv_col_price', num:true, sortable:true, render:r => esc(money(r.price, r.price < 10 ? 4 : 2)) },
        { key:'change_24h', labelKey:'wl_change', num:true, sortable:true, render:r => `<span class="${tone(r.change_24h)}">${esc(pct(r.change_24h))}</span>` },
        { key:'_rm', labelKey:'inv_w_remove', num:true, noExport:true, render:r => `<button type="button" class="ak-btn" data-rm="${esc(r.symbol)}">${esc(t('inv_w_remove'))}</button>` }
      ]
    });
    const paint = d => {
      table.setRows(d.items);
      pick.innerHTML = `<option value="">${esc(t('inv_w_choose'))}</option>` + d.available.map(a => `<option value="${esc(a.symbol)}">${esc(a.symbol)} — ${esc(a.name)}</option>`).join('');
    };
    table.setLoading();
    try{ paint(await AurumAPI.get('/investment/watchlist')); }catch(e){ table.setError(e, () => watchlist(ctx)); }
    add.addEventListener('click', async () => { if(!pick.value) return; paint(await AurumAPI.post('/investment/watchlist', { symbol:pick.value, action:'add' })); AurumUI.toast(t('inv_w_changed'), 'success'); });
    el.addEventListener('click', async e => { const b = e.target.closest('[data-rm]'); if(b) paint(await AurumAPI.post('/investment/watchlist', { symbol:b.dataset.rm, action:'remove' })); });
  }

  /* ---------- 5. reports ---------- */
  const RT = { monthly_statement:'inv_rt_monthly', performance:'inv_rt_performance', tax_summary:'inv_rt_tax' };
  function csv(name, head, rows){
    AurumUI.download(name + '-' + new Date().toISOString().slice(0, 10) + '.csv', [head.join(',')].concat(rows.map(r => r.map(AurumUI.csvEscape).join(','))).join('\n'), 'text/csv');
    AurumUI.toast(t('tbl_exported', { n:fmt.number(rows.length) }), 'success');
  }
  async function reports(ctx){
    ctx.el.innerHTML = K.pageHead('inv_rp_title', 'inv_rp_sub') + `
      <div class="ak-grid c3">
        ${['holdings','tx','print'].map(k => `<div class="ak-card"><h3 style="font-size:1rem;margin-bottom:6px">${esc(t('inv_rp_' + k))}</h3><p class="ak-muted" style="margin-bottom:14px">${esc(t('inv_rp_' + k + '_d'))}</p><button type="button" class="ak-btn primary" data-act="${k}">${esc(t(k === 'print' ? 'inv_rp_print_btn' : 'inv_rp_download'))}</button></div>`).join('')}
      </div>
      <div class="ak-card"><div class="ak-card-head"><h3>${esc(t('inv_rp_history'))}</h3></div><div id="tbl"></div></div>`;
    const [hold, tx, rep] = await Promise.all([get('/investment/holdings'), get('/investment/transactions'), get('/investment/reports')]);
    const dl = {
      holdings:() => csv('holdings-statement', ['symbol','name','class','quantity','avg_cost','price','value','pl','pl_pct','weight'], hold.map(h => [h.symbol, h.name, h.class, h.quantity, h.avg_cost, h.price, h.value, h.pl, h.pl_pct, h.weight])),
      tx:() => csv('transactions', ['id','date','type','symbol','quantity','price','amount','status'], tx.map(x => [x.id, x.date, x.type, x.symbol || '', x.quantity == null ? '' : x.quantity, x.price == null ? '' : x.price, x.amount, x.status])),
      print:() => window.print()
    };
    ctx.el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', dl[b.dataset.act]));
    const table = new K.DataTable(ctx.el.querySelector('#tbl'), {
      pageSize:6, exportName:null, defaultSort:{ key:'generated_at', dir:'desc' },
      columns:[
        { key:'type', labelKey:'inv_col_report', sortable:true, render:r => esc(t(RT[r.type])) },
        { key:'period', labelKey:'inv_col_period', sortable:true, render:r => esc(r.period) },
        { key:'generated_at', labelKey:'inv_col_date', sortable:true, render:r => esc(fmt.date(r.generated_at)) },
        { key:'status', labelKey:'inv_col_status', render:r => K.pill(r.status, t('inv_s_' + r.status), r.status === 'ready' ? 'success' : 'warning') },
        { key:'_dl', labelKey:'inv_rp_download', num:true, noExport:true, render:r => r.status === 'ready' ? `<button type="button" class="ak-btn" data-dl="${esc(r.id)}">${esc(t('inv_rp_download'))}</button>` : '—' }
      ]
    });
    table.setRows(rep);
    ctx.el.querySelector('#tbl').addEventListener('click', e => {
      const b = e.target.closest('[data-dl]'); if(!b) return;
      const r = rep.find(x => x.id === b.dataset.dl), rows = tx.filter(x => x.date.startsWith(r.period.length === 7 ? r.period : r.period.slice(0, 4)));
      if(r.type === 'monthly_statement' || r.type === 'tax_summary'){
        rows.length ? csv('report-' + r.period, ['date','type','symbol','amount','status'], rows.map(x => [x.date, x.type, x.symbol || '', x.amount, x.status])) : AurumUI.toast(t('tbl_empty'), 'error');
      } else { get('/investment/performance?range=3m').then(p => csv('performance-' + r.period, ['date','portfolio_pct','benchmark_pct'], p.labels.map((l, i) => [l, p.portfolio_pct[i], p.benchmark_pct[i]]))); }
    });
  }

  /* ---------- 6. activity ---------- */
  async function activity(ctx){
    const kinds = ['buy','sell','dividend','deposit','withdrawal','fee','rebalance','alert'];
    ctx.el.innerHTML = K.pageHead('inv_a_title', 'inv_a_sub') + `<div class="ak-card"><div class="ak-toolbar"><select class="ak-select" id="kind"><option value="">${esc(t('inv_a_filter'))}: ${esc(t('ak_all'))}</option>${kinds.map(k => `<option value="${k}">${esc(t(k === 'rebalance' ? 'inv_ev_rebalance' : (k === 'alert' ? 'inv_ev_alert' : 'inv_tx_' + k)))}</option>`).join('')}</select></div><div id="list"></div></div>`;
    const list = ctx.el.querySelector('#list'); K.state.loading(list);
    const events = await get('/investment/activity');
    const paint = () => { const k = ctx.el.querySelector('#kind').value, rows = events.filter(e => !k || e.kind === k); rows.length ? (list.innerHTML = eventList(rows)) : K.state.empty(list, { titleKey:'tbl_empty' }); };
    ctx.el.querySelector('#kind').addEventListener('change', paint); paint();
  }

  /* ---------- boot ---------- */
  AurumKit.shell({
    titleKey:'inv_title', defaultView:'overview',
    nav:[
      { id:'overview',     labelKey:'inv_nav_overview',     icon:'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z' },
      { id:'holdings',     labelKey:'inv_nav_holdings',     icon:'M3 3v18h18M7 15l4-6 3 4 5-8' },
      { id:'transactions', labelKey:'inv_nav_transactions', icon:'M17 1l4 4-4 4M3 11V9a4 4 0 014-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 01-4 4H3' },
      { id:'watchlist',    labelKey:'inv_nav_watchlist',    icon:'M2 12s4-8 10-8 10 8 10 8-4 8-10 8-10-8-10-8zM12 9a3 3 0 100 6 3 3 0 000-6z' },
      { id:'reports',      labelKey:'inv_nav_reports',      icon:'M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8zM14 2v6h6M8 13h8M8 17h8' },
      { id:'activity',     labelKey:'inv_nav_activity',     icon:'M22 12h-4l-3 9L9 3l-3 9H2' }
    ],
    views:{ overview, holdings, transactions, watchlist, reports, activity }
  });
})();
