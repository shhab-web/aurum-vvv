/* ==========================================================================
   AURUM — Dashboard (dashboard.html)
   Everything here reads from window.AurumAPI (assets/js/api.js). With the
   default config that is a built-in mock; set AURUM_CONFIG.api.baseUrl and the
   very same calls hit your real backend — no code in this file changes.
   Response shapes: backend-integration/models/*.json
   ========================================================================== */
(function(){

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const { t, fmt, pick } = AurumUI;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const rgba = (hex, a) => { const h = hex.replace('#',''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));

  const state = { stats:null, perf:null, alloc:null, health:null, watch:[], notifs:[], tx:[],
                  range:'30d', q:'', type:'', status:'', sort:{ key:'date', dir:'desc' }, page:1, per:8, wlPaused:false };
  const charts = { perf:null, alloc:null, sparks:[] };

  /* ---------- Chart.js helpers: glass tooltip + point glow ---------- */
  function glassTooltip(context){
    const { chart, tooltip } = context;
    let el = document.getElementById('chartjs-glass-tooltip');
    if(!el){ el = document.createElement('div'); el.id = 'chartjs-glass-tooltip'; el.className = 'chart-tooltip'; document.body.appendChild(el); }
    if(tooltip.opacity === 0){ el.style.opacity = '0'; return; }
    if(tooltip.body){
      const title = (tooltip.title && tooltip.title[0]) || '';
      el.innerHTML = (title ? `<div class="ct-title">${esc(title)}</div>` : '') + `<div class="ct-body">${tooltip.body.map(b => esc(b.lines.join(' '))).join('<br>')}</div>`;
    }
    const rect = chart.canvas.getBoundingClientRect();
    el.style.opacity = '1';
    el.style.left = (rect.left + window.scrollX + tooltip.caretX) + 'px';
    el.style.top = (rect.top + window.scrollY + tooltip.caretY) + 'px';
  }
  const pointGlow = {
    id:'pointGlow',
    afterDatasetsDraw(chart){
      const { ctx } = chart;
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if(meta.type !== 'line') return;
        meta.data.forEach(pt => {
          ctx.save(); ctx.shadowColor = ds.borderColor; ctx.shadowBlur = 14;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2); ctx.fillStyle = ds.borderColor; ctx.fill(); ctx.restore();
        });
      });
    }
  };
  const axis = () => ({ grid:{ color:'rgba(255,255,255,0.06)' }, ticks:{ color:'#8892A0', font:{ family:'JetBrains Mono', size:10 } } });

  /* ---------- stat cards + sparklines ---------- */
  function changeText(key, s){
    if(s.change_percent != null) return (s.change_percent >= 0 ? '+' : '') + fmt.number(s.change_percent, { maximumFractionDigits:1 }) + '%';
    if(s.change_absolute != null) return (s.change_absolute >= 0 ? '+' : '') + fmt.number(s.change_absolute);
    return '—';
  }
  function renderStats(animate){
    const stats = state.stats; if(!stats) return;
    Object.keys(stats).forEach(key => {
      const s = stats[key];
      const val = $(`[data-stat-value="${key}"]`); const chg = $(`[data-stat-change="${key}"]`);
      if(val){
        const o = { value:s.value, prefix:s.prefix || '', decimals:s.decimals || 0 };
        animate ? AurumCounters.run(val, o) : (val.textContent = o.prefix + fmt.number(o.value, { minimumFractionDigits:o.decimals, maximumFractionDigits:o.decimals }));
      }
      if(chg){ chg.textContent = changeText(key, s); chg.className = 'ds-change ' + (s.trend === 'down' ? 'down' : (s.trend === 'up' ? 'up' : '')); }
    });
  }
  function buildSparks(){
    charts.sparks.forEach(c => c.destroy()); charts.sparks = [];
    $$('[data-stat-spark]').forEach(canvas => {
      const s = state.stats[canvas.dataset.statSpark]; if(!s) return;
      const color = s.trend === 'up' ? '#00FF88' : (s.trend === 'down' ? '#FF4757' : '#8892A0');
      const grad = canvas.getContext('2d').createLinearGradient(0, 0, 0, 28);
      grad.addColorStop(0, color + '33'); grad.addColorStop(1, color + '00');
      charts.sparks.push(new Chart(canvas, {
        type:'line',
        data:{ labels:s.sparkline.map((_, i) => i), datasets:[{ data:s.sparkline, borderColor:color, backgroundColor:grad, fill:true, tension:0.35, pointRadius:0, borderWidth:1.75 }] },
        options:{ responsive:true, maintainAspectRatio:false, plugins:{ legend:{ display:false }, tooltip:{ enabled:false } }, scales:{ x:{ display:false }, y:{ display:false } }, animation:{ duration:900, easing:'easeOutQuart' }, elements:{ point:{ radius:0 } } }
      }));
    });
  }

  /* ---------- performance chart (range switcher) ---------- */
  function perfLabels(){
    const o = state.range === '1y' ? { month:'short' } : { month:'short', day:'numeric' };
    return state.perf.labels.map(l => fmt.date(l, o));
  }
  function drawPerf(){
    const data = state.perf, canvas = $('#perfChart');
    if(charts.perf) charts.perf.destroy();
    const line = css('--cyan') || '#00D4FF';
    const grad = canvas.getContext('2d').createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, rgba(line, 0.32)); grad.addColorStop(1, rgba(line, 0));
    const n = data.values.length;
    charts.perf = new Chart(canvas, {
      type:'line', plugins:[pointGlow],
      data:{ labels:perfLabels(), datasets:[{ label:'Portfolio', data:data.values, borderColor:line, backgroundColor:grad, fill:true, tension:0.4,
              pointRadius:0, pointHoverRadius:5, pointBackgroundColor:line, pointBorderColor:'#0A1628', pointBorderWidth:2, borderWidth:2.5 }] },
      options:{
        responsive:true, interaction:{ mode:'index', intersect:false },
        plugins:{ legend:{ display:false }, tooltip:{ enabled:false, external:glassTooltip, callbacks:{ label:c => fmt.currency(c.parsed.y, { maximumFractionDigits:0 }) } } },
        scales:{ x:axis(), y:Object.assign(axis(), { ticks:Object.assign(axis().ticks, { callback:v => '$' + fmt.number(v / 1000) + 'k' }) }) },
        animation:{ x:{ type:'number', easing:'linear', duration:900, from:NaN, delay(ctx){ if(ctx.type === 'data' && ctx.mode === 'default' && !ctx.dropped){ ctx.dropped = true; return ctx.dataIndex * (900 / n); } return 0; } }, y:{ duration:400 } }
      }
    });
    $('#perfPanel').classList.remove('loading');
  }
  async function loadPerf(){
    $('#perfPanel').classList.add('loading');
    state.perf = await AurumAPI.get('/dashboard/chart/performance?range=' + state.range);
    drawPerf();
  }

  /* ---------- allocation doughnut ---------- */
  const allocLabel = sym => sym === 'Other' ? t('alloc_other') : sym;
  function drawAlloc(){
    const canvas = $('#allocChart'); if(charts.alloc) charts.alloc.destroy();
    const colors = [css('--gold'), css('--cyan'), '#00FF88', '#8892A0', css('--gold-light')];
    charts.alloc = new Chart(canvas, {
      type:'doughnut',
      data:{ labels:state.alloc.assets.map(a => allocLabel(a.symbol)), datasets:[{ data:state.alloc.assets.map(a => a.percent), backgroundColor:colors, borderColor:'#0A1628', borderWidth:3 }] },
      options:{ responsive:true, cutout:'68%', plugins:{ legend:{ position:'bottom', labels:{ color:'#8892A0', font:{ family:'Inter', size:11 }, padding:14, boxWidth:10 } },
                tooltip:{ enabled:false, external:glassTooltip, callbacks:{ label:c => c.label + ': ' + fmt.number(c.parsed) + '%' } } } }
    });
    $('#allocPanel').classList.remove('loading');
  }

  /* ---------- watchlist (live) ---------- */
  const sparkSvg = (arr, up) => {
    const min = Math.min(...arr), max = Math.max(...arr), w = 70, h = 22;
    const pts = arr.map((v, i) => `${(i / (arr.length - 1) * w).toFixed(1)},${(h - 2 - ((v - min) / ((max - min) || 1)) * (h - 4)).toFixed(1)}`).join(' ');
    return `<svg class="wl-spark ${up ? 'up' : 'down'}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  };
  function renderWatch(prev){
    const prevMap = {}; (prev || []).forEach(p => { prevMap[p.symbol] = p.price; });
    $('#wlBody').innerHTML = state.watch.map(a => {
      const up = a.change_24h >= 0;
      const flash = prevMap[a.symbol] != null && prevMap[a.symbol] !== a.price ? (a.price > prevMap[a.symbol] ? 'flash-up' : 'flash-down') : '';
      const name = t('mp_coin_' + a.symbol.toLowerCase(), null, a.name);
      return `<tr><td><span class="wl-sym">${esc(a.symbol)}</span><small>${esc(name)}</small></td>
        <td class="num ${flash}">${fmt.currency(a.price, { minimumFractionDigits:a.price < 10 ? 4 : 2, maximumFractionDigits:a.price < 10 ? 4 : 2 })}</td>
        <td class="num ${up ? 'pos' : 'neg'}">${up ? '+' : ''}${fmt.number(a.change_24h, { minimumFractionDigits:2, maximumFractionDigits:2 })}%</td>
        <td class="spark-col">${sparkSvg(a.sparkline, up)}</td></tr>`;
    }).join('');
  }
  async function tickWatch(){
    if(state.wlPaused || document.hidden) return;
    const prev = state.watch;
    state.watch = await AurumAPI.get('/market/watchlist');
    renderWatch(prev);
  }

  /* ---------- portfolio health ---------- */
  function renderHealth(){
    const h = state.health; if(!h) return;
    const len = 157.08;
    const level = h.risk_level || 'moderate';
    const fg = $('#gaugeFg');
    fg.style.strokeDasharray = `${(h.risk_score / 100) * len} ${len}`;
    fg.style.stroke = level === 'low' ? '#00FF88' : (level === 'high' ? '#FF4757' : css('--gold'));
    $('#riskScore').textContent = fmt.number(h.risk_score);
    $('#riskLevel').textContent = t('ph_level_' + level);
    $('#divScore').textContent = fmt.number(h.diversification_score) + '/100';
    $('#divBar').style.width = h.diversification_score + '%';
    $('#insightList').innerHTML = h.insights.map(i => `<li class="${esc(i.severity)}"><i></i><span>${esc(pick(i.text))}</span></li>`).join('');
  }

  /* ---------- notifications ---------- */
  const NOTIF_ICON = { alert:'M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9', deposit:'M12 5v14M5 12l7 7 7-7', security:'M12 2l8 4v6c0 5-3.5 8.5-8 10-4.5-1.5-8-5-8-10V6l8-4z', report:'M4 4h16v16H4zM8 9h8M8 13h8' };
  function renderNotifs(){
    const unread = state.notifs.filter(n => !n.read).length;
    $('#bellPing').hidden = unread === 0;
    $('#notifList').innerHTML = state.notifs.length ? state.notifs.map(n => `
      <li class="${n.read ? '' : 'unread'}"><span class="np-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${NOTIF_ICON[n.type] || NOTIF_ICON.alert}"/></svg></span>
      <span class="np-text"><span>${esc(pick(n.text))}</span><small>${esc(fmt.relative(new Date(n.created_at).getTime()))}</small></span></li>`).join('')
      : `<li class="np-empty">${esc(t('notif_empty'))}</li>`;
  }
  function initNotifs(){
    const btn = $('#bellBtn'), panel = $('#notifPanel');
    btn.addEventListener('click', e => { e.stopPropagation(); const open = panel.hidden; panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
    document.addEventListener('click', e => { if(!panel.hidden && !panel.contains(e.target) && e.target !== btn){ panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); } });
    $('#notifMark').addEventListener('click', () => { state.notifs.forEach(n => { n.read = true; }); renderNotifs(); });
  }

  /* ---------- transactions table ---------- */
  function filtered(){
    const q = state.q.trim().toLowerCase();
    let rows = state.tx.filter(r =>
      (!state.type || r.type === state.type) && (!state.status || r.status === state.status) &&
      (!q || r.asset.toLowerCase().includes(q) || t('tx_' + r.type).toLowerCase().includes(q) || r.type.includes(q)));
    const dir = state.sort.dir === 'asc' ? 1 : -1;
    rows.sort((a, b) => state.sort.key === 'amount' ? (Math.abs(a.amount_raw) - Math.abs(b.amount_raw)) * dir : a.date.localeCompare(b.date) * dir);
    return rows;
  }
  function renderTable(){
    const rows = filtered(), total = rows.length;
    const pages = Math.max(1, Math.ceil(total / state.per));
    state.page = Math.min(state.page, pages);
    const start = (state.page - 1) * state.per, slice = rows.slice(start, start + state.per);
    $('#txBody').innerHTML = slice.length ? slice.map(r => {
      const abs = Math.abs(r.amount_raw);
      return `<tr><td>${esc(fmt.date(r.date))}</td><td>${esc(t('tx_' + r.type))}</td><td>${esc(r.asset)}</td>
        <td class="num ${r.amount_raw >= 0 ? 'pos' : 'neg'}">${r.amount_raw >= 0 ? '+' : '-'}${esc(fmt.number(abs, { maximumFractionDigits:4 }))} ${esc(r.symbol)}</td>
        <td><span class="tx-pill ${esc(r.status)}">${esc(t('status_' + r.status))}</span></td></tr>`;
    }).join('') : `<tr><td colspan="5" class="tbl-empty">${esc(t('tbl_empty'))}</td></tr>`;
    $('#tblInfo').textContent = total ? t('tbl_showing', { from:fmt.number(start + 1), to:fmt.number(start + slice.length), total:fmt.number(total) }) : '';
    $('#pgPrev').disabled = state.page <= 1; $('#pgNext').disabled = state.page >= pages;
    $$('.th-sort').forEach(b => { b.classList.toggle('sorted', b.dataset.sort === state.sort.key); b.dataset.dir = b.dataset.sort === state.sort.key ? state.sort.dir : ''; });
  }
  function exportCsv(){
    const rows = filtered();
    const head = ['id','date','type','asset','amount','symbol','status'];
    const lines = [head.join(',')].concat(rows.map(r => [r.id, r.date, r.type, r.asset, r.amount_raw, r.symbol, r.status].map(AurumUI.csvEscape).join(',')));
    AurumUI.download('transactions-' + new Date().toISOString().slice(0, 10) + '.csv', lines.join('\n'), 'text/csv');
    AurumUI.toast(t('tbl_exported', { n: fmt.number(rows.length) }), 'success');
  }
  function initTable(){
    const sync = v => { state.q = v; state.page = 1; $('#dSearch').value = v; $('#tblSearch').value = v; renderTable(); };
    const onSearch = AurumUI.debounce(e => sync(e.target.value), 160);
    $('#dSearch').addEventListener('input', onSearch);
    $('#tblSearch').addEventListener('input', onSearch);
    $('#fType').addEventListener('change', e => { state.type = e.target.value; state.page = 1; renderTable(); });
    $('#fStatus').addEventListener('change', e => { state.status = e.target.value; state.page = 1; renderTable(); });
    $$('.th-sort').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.sort;
      state.sort = { key:k, dir: state.sort.key === k && state.sort.dir === 'desc' ? 'asc' : 'desc' };
      renderTable();
    }));
    $('#pgPrev').addEventListener('click', () => { state.page--; renderTable(); });
    $('#pgNext').addEventListener('click', () => { state.page++; renderTable(); });
    $('#exportBtn').addEventListener('click', exportCsv);
  }

  /* ---------- sidebar + misc wiring ---------- */
  function initChrome(){
    $$('.dash-nav-item').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      if(a.dataset.action === 'theme'){ if(window.AurumTheme) AurumTheme.open(); return; }
      $$('.dash-nav-item').forEach(x => x.classList.remove('active')); a.classList.add('active');
      const target = $(a.dataset.target); if(target) target.scrollIntoView({ behavior:'smooth', block:'start' });
    }));
    $$('#rangeTabs [data-range]').forEach(b => b.addEventListener('click', () => {
      $$('#rangeTabs [data-range]').forEach(x => { x.classList.remove('active'); x.removeAttribute('aria-selected'); });
      b.classList.add('active'); b.setAttribute('aria-selected', 'true');
      state.range = b.dataset.range; loadPerf();
    }));
    $('#wlToggle').addEventListener('click', e => {
      state.wlPaused = !state.wlPaused;
      e.currentTarget.setAttribute('data-i18n', state.wlPaused ? 'ui_resume' : 'ui_pause');
      e.currentTarget.textContent = t(state.wlPaused ? 'ui_resume' : 'ui_pause');
      $('.live-pill').classList.toggle('paused', state.wlPaused);
    });
    const cta = $('#walletBtnCta'); if(cta) cta.addEventListener('click', () => $('#walletBtn') && $('#walletBtn').click());
  }

  /* ---------- reactions to language / theme changes ---------- */
  document.addEventListener('aurum:languagechange', () => {
    if(!state.stats) return;
    renderStats(false);
    if(state.perf && charts.perf){ charts.perf.data.labels = perfLabels(); charts.perf.update('none'); }
    if(state.alloc) drawAlloc();
    renderWatch(); renderHealth(); renderNotifs(); renderTable();
  });
  document.addEventListener('aurum:themechange', () => { if(state.perf) drawPerf(); if(state.alloc) drawAlloc(); renderHealth(); });

  /* ---------- boot ---------- */
  async function boot(){
    initChrome(); initNotifs(); initTable(); AurumUI.markLive();
    try{
      const [stats, alloc, health, tx, watch, notifs] = await Promise.all([
        AurumAPI.get('/dashboard/stats'), AurumAPI.get('/dashboard/chart/allocation'), AurumAPI.get('/dashboard/health'),
        AurumAPI.get('/dashboard/transactions'), AurumAPI.get('/market/watchlist'), AurumAPI.get('/notifications')
      ]);
      Object.assign(state, { stats, alloc, health, tx, watch, notifs });
      renderStats(true); buildSparks(); drawAlloc(); renderHealth(); renderWatch(); renderNotifs(); renderTable();
      await loadPerf();
      setInterval(tickWatch, 3000);
    }catch(err){
      console.error('Dashboard failed to load', err);
      AurumUI.toast(t('form_err_generic'), 'error');
    }
  }
  if(typeof Chart === 'undefined'){ console.error('Chart.js failed to load — check assets/vendor/chartjs/chart.umd.min.js'); return; }
  boot();
})();
