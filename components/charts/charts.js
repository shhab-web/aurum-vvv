/* Chart wrappers (Chart.js). One place for the glass tooltip, glow, colours and
   destroy-before-redraw logic, so a module only passes data:
       K.charts.line(canvas, { labels, series:[{ label, data, color?, dashed? }], yFormat })
       K.charts.bar(canvas, { labels, series:[{ label, data, color? }], yFormat, stacked })
       K.charts.doughnut(canvas, { labels, data, valueFormat })                         */
(function(){
  const K = AurumKit;
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const rgba = (hex, a) => { const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  const palette = () => [css('--gold'), css('--cyan'), '#00FF88', '#A78BFA', '#FB7185', '#8892A0', css('--gold-light')];
  const live = new WeakMap();

  function tooltip(ctx){
    const { chart, tooltip: tt } = ctx;
    let el = document.getElementById('ak-tooltip');
    if(!el){ el = document.createElement('div'); el.id = 'ak-tooltip'; el.className = 'chart-tooltip'; document.body.appendChild(el); }
    if(tt.opacity === 0){ el.style.opacity = '0'; return; }
    if(tt.body){
      const title = (tt.title && tt.title[0]) || '';
      el.innerHTML = (title ? `<div class="ct-title">${K.esc(title)}</div>` : '') + `<div class="ct-body">${tt.body.map(b => K.esc(b.lines.join(' '))).join('<br>')}</div>`;
    }
    const r = chart.canvas.getBoundingClientRect();
    el.style.opacity = '1'; el.style.left = (r.left + window.scrollX + tt.caretX) + 'px'; el.style.top = (r.top + window.scrollY + tt.caretY) + 'px';
  }
  const grid = () => ({ grid:{ color:'rgba(255,255,255,0.06)' }, ticks:{ color:'#8892A0', font:{ family:'JetBrains Mono', size:10 } } });

  function make(canvas, config){
    if(typeof Chart === 'undefined') throw new Error('Chart.js is not loaded');
    const old = live.get(canvas); if(old) old.destroy();
    const c = new Chart(canvas, config); live.set(canvas, c); return c;
  }

  K.charts = {
    palette,
    destroy(canvas){ const c = live.get(canvas); if(c){ c.destroy(); live.delete(canvas); } },

    line(canvas, o){
      const p = palette(), ctx2d = canvas.getContext('2d');
      const datasets = o.series.map((s, i) => {
        const color = s.color || p[i % p.length];
        const g = ctx2d.createLinearGradient(0, 0, 0, canvas.height || 260);
        g.addColorStop(0, rgba(color, i === 0 ? 0.28 : 0.1)); g.addColorStop(1, rgba(color, 0));
        return { label:s.label, data:s.data, borderColor:color, backgroundColor:g, fill:i === 0 && !s.noFill, tension:0.35, pointRadius:0, pointHoverRadius:4,
                 borderWidth:i === 0 ? 2.4 : 1.8, borderDash:s.dashed ? [6, 5] : [] };
      });
      const yf = o.yFormat || (v => v);
      return make(canvas, { type:'line', data:{ labels:o.labels, datasets }, options:{
        responsive:true, interaction:{ mode:'index', intersect:false },
        plugins:{ legend:{ display:o.series.length > 1, labels:{ color:'#8892A0', font:{ family:'Inter', size:11 }, boxWidth:10 } },
                  tooltip:{ enabled:false, external:tooltip, callbacks:{ label:c => (c.dataset.label ? c.dataset.label + ': ' : '') + yf(c.parsed.y) } } },
        scales:{ x:grid(), y:Object.assign(grid(), { ticks:Object.assign(grid().ticks, { callback:v => yf(v) }) }) },
        animation:{ duration:600 } } });
    },

    bar(canvas, o){
      const p = palette(), yf = o.yFormat || (v => v);
      const datasets = o.series.map((s, i) => ({ label:s.label, data:s.data, backgroundColor:rgba(s.color || p[i % p.length], 0.85), borderRadius:5, maxBarThickness:34 }));
      return make(canvas, { type:'bar', data:{ labels:o.labels, datasets }, options:{
        responsive:true, interaction:{ mode:'index', intersect:false },
        plugins:{ legend:{ display:o.series.length > 1, labels:{ color:'#8892A0', font:{ family:'Inter', size:11 }, boxWidth:10 } },
                  tooltip:{ enabled:false, external:tooltip, callbacks:{ label:c => (c.dataset.label ? c.dataset.label + ': ' : '') + yf(c.parsed.y) } } },
        scales:{ x:Object.assign(grid(), { stacked:!!o.stacked }), y:Object.assign(grid(), { stacked:!!o.stacked, ticks:Object.assign(grid().ticks, { callback:v => yf(v) }) }) },
        animation:{ duration:600 } } });
    },

    doughnut(canvas, o){
      const p = palette(), vf = o.valueFormat || (v => v + '%');
      return make(canvas, { type:'doughnut', data:{ labels:o.labels, datasets:[{ data:o.data, backgroundColor:o.colors || p, borderColor:'#0A1628', borderWidth:3 }] }, options:{
        responsive:true, cutout:'66%',
        plugins:{ legend:{ position:'bottom', labels:{ color:'#8892A0', font:{ family:'Inter', size:11 }, padding:12, boxWidth:10 } },
                  tooltip:{ enabled:false, external:tooltip, callbacks:{ label:c => c.label + ': ' + vf(c.parsed) } } },
        animation:{ duration:600 } } });
    }
  };
})();
