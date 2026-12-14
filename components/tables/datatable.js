/* ==========================================================================
   AurumKit.DataTable — search · filters · sorting · pagination · CSV export ·
   loading / empty / error states · row click. One component for every table
   in every module.

   const table = new AurumKit.DataTable(el, {
     columns:[
       { key:'asset',  labelKey:'inv_col_asset', sortable:true, render:r => '<b>'+AurumKit.esc(r.name)+'</b>' },
       { key:'value',  labelKey:'inv_col_value', num:true,  sortable:true, value:r => r.value, render:r => AurumUI.fmt.currency(r.value) }
     ],
     rows:[], pageSize:8, defaultSort:{ key:'value', dir:'desc' },
     filters:[ { id:'class', labelKey:'inv_col_class', options:[{ value:'crypto', labelKey:'inv_cls_crypto' }], match:(r,v) => r.class === v } ],
     searchText:r => r.name + ' ' + r.symbol,      // optional; default = every column value
     exportName:'holdings', onRowClick:r => {...}
   });
   table.setRows(data) / table.setLoading() / table.setError(err, retryFn)
   ========================================================================== */
(function(){
  const K = AurumKit, t = (k, v) => AurumUI.t(k, v);

  class DataTable {
    constructor(el, cfg){
      this.el = el;
      this.cfg = Object.assign({ pageSize:10, columns:[], rows:[], filters:[], exportName:'export', onRowClick:null, defaultSort:null }, cfg);
      this.rows = this.cfg.rows;
      this.s = { q:'', page:1, sort:this.cfg.defaultSort, f:{} };
      this.status = 'ready'; this.retry = null;
      this.build(); this.render();
      this._lang = () => { if(document.body.contains(this.el)) this.render(); else document.removeEventListener('aurum:languagechange', this._lang); };
      // drop listeners of tables that are no longer in the page
      DataTable._live = (DataTable._live || []).filter(d => document.body.contains(d.el) || (document.removeEventListener('aurum:languagechange', d._lang), false));
      DataTable._live.push(this);
      document.addEventListener('aurum:languagechange', this._lang);
    }

    build(){
      const c = this.cfg;
      this.el.innerHTML = `
        <div class="ak-toolbar">
          <input type="search" class="ak-input" data-q placeholder="">
          ${c.filters.map(f => `<select class="ak-select" data-f="${K.esc(f.id)}"></select>`).join('')}
          <span class="ak-spacer"></span>
          ${c.exportName ? `<button type="button" class="ak-btn" data-export>${K.icon(K.ICONS.download)}<span></span></button>` : ''}
        </div>
        <div data-body></div>
        <div class="ak-tfoot"><span data-info></span><div class="ak-pager"><button type="button" class="ak-btn" data-prev></button><button type="button" class="ak-btn" data-next></button></div></div>`;
      const q = this.el.querySelector('[data-q]');
      q.addEventListener('input', AurumUI.debounce(e => { this.s.q = e.target.value; this.s.page = 1; this.renderBody(); }, 140));
      this.el.querySelectorAll('[data-f]').forEach(sel => sel.addEventListener('change', e => { this.s.f[sel.dataset.f] = e.target.value; this.s.page = 1; this.renderBody(); }));
      this.el.querySelector('[data-prev]').addEventListener('click', () => { this.s.page--; this.renderBody(); });
      this.el.querySelector('[data-next]').addEventListener('click', () => { this.s.page++; this.renderBody(); });
      const ex = this.el.querySelector('[data-export]'); if(ex) ex.addEventListener('click', () => this.exportCsv());
    }

    setRows(rows){ this.rows = rows; this.status = 'ready'; this.s.page = 1; this.renderBody(); }
    setLoading(){ this.status = 'loading'; this.renderBody(); }
    setError(err, retry){ this.status = 'error'; this.retry = retry || null; if(err) console.error(err); this.renderBody(); }

    /* labels that depend on the language (placeholders, filter options, buttons) */
    render(){
      this.el.querySelector('[data-q]').placeholder = t('ak_search');
      this.cfg.filters.forEach(f => {
        const sel = this.el.querySelector(`[data-f="${f.id}"]`), cur = this.s.f[f.id] || '';
        sel.setAttribute('aria-label', t(f.labelKey));
        sel.innerHTML = `<option value="">${K.esc(t(f.labelKey))}: ${K.esc(t('ak_all'))}</option>` +
          f.options.map(o => `<option value="${K.esc(o.value)}">${K.esc(o.labelKey ? t(o.labelKey) : o.label)}</option>`).join('');
        sel.value = cur;
      });
      const ex = this.el.querySelector('[data-export] span'); if(ex) ex.textContent = t('tbl_export');
      this.el.querySelector('[data-prev]').textContent = t('tbl_prev');
      this.el.querySelector('[data-next]').textContent = t('tbl_next');
      this.renderBody();
    }

    visible(){
      const c = this.cfg, q = this.s.q.trim().toLowerCase();
      let rows = this.rows.filter(r => {
        for(const f of c.filters){ const v = this.s.f[f.id]; if(v && !f.match(r, v)) return false; }
        if(!q) return true;
        const hay = c.searchText ? c.searchText(r) : c.columns.map(col => (col.value ? col.value(r) : r[col.key])).join(' ');
        return String(hay).toLowerCase().includes(q);
      });
      const so = this.s.sort;
      if(so){
        const col = c.columns.find(x => x.key === so.key), val = r => col && col.value ? col.value(r) : r[so.key], d = so.dir === 'asc' ? 1 : -1;
        rows = rows.slice().sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * d; });
      }
      return rows;
    }

    renderBody(){
      const body = this.el.querySelector('[data-body]'), info = this.el.querySelector('[data-info]');
      const prev = this.el.querySelector('[data-prev]'), next = this.el.querySelector('[data-next]'), c = this.cfg;
      const pager = (on) => { this.el.querySelector('.ak-tfoot').style.display = on ? '' : 'none'; };
      if(this.status === 'loading'){ K.state.loading(body); pager(false); return; }
      if(this.status === 'error'){ K.state.error(body, { onRetry:this.retry }); pager(false); return; }
      const rows = this.visible(), total = rows.length, pages = Math.max(1, Math.ceil(total / c.pageSize));
      this.s.page = Math.min(this.s.page, pages);
      if(!total){ K.state.empty(body, { titleKey:this.rows.length ? 'tbl_empty' : 'ak_empty_title' }); pager(false); return; }
      pager(true);
      const start = (this.s.page - 1) * c.pageSize, slice = rows.slice(start, start + c.pageSize);
      const so = this.s.sort;
      body.innerHTML = `<div class="ak-tablewrap"><table class="ak-table"><thead><tr>${c.columns.map(col =>
        `<th class="${col.num ? 'num' : ''}">${col.sortable ? `<button type="button" class="ak-sortbtn ${so && so.key === col.key ? so.dir : ''}" data-sort="${K.esc(col.key)}">${K.esc(t(col.labelKey))}</button>` : K.esc(t(col.labelKey))}</th>`).join('')}</tr></thead>
        <tbody>${slice.map((r, i) => `<tr data-i="${start + i}" class="${c.onRowClick ? 'clickable' : ''}">${c.columns.map(col =>
          `<td class="${col.num ? 'num' : ''}">${col.render ? col.render(r) : K.esc(r[col.key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      body.querySelectorAll('[data-sort]').forEach(b => b.addEventListener('click', () => {
        const k = b.dataset.sort; this.s.sort = { key:k, dir:(this.s.sort && this.s.sort.key === k && this.s.sort.dir === 'desc') ? 'asc' : 'desc' }; this.renderBody();
      }));
      if(c.onRowClick) body.querySelectorAll('tbody tr').forEach(tr => tr.addEventListener('click', () => c.onRowClick(rows[+tr.dataset.i])));
      info.textContent = t('tbl_showing', { from:AurumUI.fmt.number(start + 1), to:AurumUI.fmt.number(start + slice.length), total:AurumUI.fmt.number(total) });
      prev.disabled = this.s.page <= 1; next.disabled = this.s.page >= pages;
    }

    exportCsv(){
      const rows = this.visible(), cols = this.cfg.columns.filter(c => !c.noExport);
      const head = cols.map(c => c.csvHeader || c.key).join(',');
      const lines = rows.map(r => cols.map(c => AurumUI.csvEscape(c.csv ? c.csv(r) : (c.value ? c.value(r) : r[c.key]))).join(','));
      AurumUI.download(this.cfg.exportName + '-' + new Date().toISOString().slice(0, 10) + '.csv', [head].concat(lines).join('\n'), 'text/csv');
      AurumUI.toast(t('tbl_exported', { n:AurumUI.fmt.number(rows.length) }), 'success');
    }
  }
  K.DataTable = DataTable;
})();
