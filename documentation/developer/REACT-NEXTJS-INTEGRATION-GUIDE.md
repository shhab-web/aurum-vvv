# Adapting AURUM to React / Next.js
AURUM ships **no React code**. The example below is illustrative and untested.

## Reuse or adapt
| Asset | In React |
|---|---|
| Images, design tokens, `components.css`, JSON schemas and examples, translation strings | Reuse |
| `api.js` (mock/real switch), formatting helpers | Wrap or port; they use `window` globals |
| Shell, DataTable, drawer, filters, page scripts | Rewrite as components |
| Chart.js, ethers, Three.js | Install and manage separately; clean up in effects |
| `localStorage`, `window.ethereum`, canvas/WebGL | Client only |

## Method
1. Open the view in the browser and copy the rendered markup you need; the investment module builds it in JS (`investment.js`, `components/`).
2. Split by responsibility: `KpiGrid`, `HoldingsTable`, `PerformanceChart`, `AssetDrawer`.
3. Render data with JSX and state. Do not let kit code and React both write to the same DOM node.
4. Put subscriptions, timers and charts in `useEffect` and return cleanup. This also prevents duplicate listeners under Strict Mode. Use `onClick` instead of `addEventListener`.
5. CSS: import the `:root` tokens once globally; `ak-` classes can stay global or move to CSS Modules. Scope the page-level element selectors in `style.css` before embedding in another app.
6. Brand: turn `AURUM_CONFIG` into a typed config/context and set `--gold` / `--cyan` from it.
7. i18n: export the dictionaries into your i18n library; set `lang` and `dir` on `<html>`.

## Example (illustrative)
```jsx
'use client';
import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';

export function Performance({ baseUrl, range = '3m' }) {
  const canvas = useRef(null);
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    const abort = new AbortController();
    setState({ status: 'loading' });
    fetch(`${baseUrl}/investment/performance?range=${range}`, { signal: abort.signal })
      .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(json => setState({ status: 'ready', data: json.data ?? json }))
      .catch(e => e.name !== 'AbortError' && setState({ status: 'error' }));
    return () => abort.abort();
  }, [baseUrl, range]);
  useEffect(() => {
    if (state.status !== 'ready') return;
    // Map fields to match models/investment/performance.json
    const chart = new Chart(canvas.current, { type: 'line', data: toChartData(state.data) });
    return () => chart.destroy();
  }, [state]);
  if (state.status === 'error') return <p role="alert">Could not load performance.</p>;
  return <div className="ak-card">{state.status === 'loading' && <p>Loading…</p>}<canvas ref={canvas} /></div>;
}
```
You write `toChartData`; add an empty state for empty series.

## Next.js
Server Components can fetch data and render static shells. Charts, drawers, filters, `localStorage`, `window` and wallet code belong in `'use client'` files. Pass only serializable props across the boundary, keep secrets server-side, and read the language from a cookie if `dir` must be correct on first render.

## Motion
The entrance effects in `assets/js/main.js` use `element.animate()` and `IntersectionObserver`. In React, start them in `useEffect`, and in cleanup call `observer.disconnect()` and `animation.cancel()`.
