# Modular system extraction guide

Vanilla JS + one stylesheet. Every class is prefixed `ak-` so it cannot collide with a host site's CSS. Colors, fonts and glass tokens come from the design-system variables in `assets/css/style.css` — re-theme there or through `assets/js/agency.config.js`.

**Dependency rule:** a module may use `components/` and `assets/js/{i18n,ui,api,theme,compliance}.js`. A module never imports another module.

Load order on a module page: `i18n.js` → `agency.config.js` → `ui.js` → `api.js` → `components/i18n.js` → module `i18n.js` → module mock data → kit files (`core` first, `shell` last) → `compliance.js`, `theme.js` → the module script. See `dashboards/investment/index.html` for the exact tags.

| Component | File | API |
|---|---|---|
| Shell (top bar, sidebar, hash routing, error boundary, mock notice) | `navigation/shell.js` | `AurumKit.shell({ titleKey, nav, views, defaultView })` — a view is `ctx => { …render into ctx.el…; return cleanup }` |
| Data table | `tables/datatable.js` | `new AurumKit.DataTable(el, { columns, rows, filters, pageSize, defaultSort, exportName, onRowClick })` · `.setRows() .setLoading() .setError(err, retry)` — search, sort, filters, pagination, CSV export and all states included |
| KPI / card / page head | `cards/kpi.js` | `AurumKit.kpi({ labelKey, value, delta, hintKey })` · `AurumKit.card({ titleKey, tools, body })` · `AurumKit.pageHead(titleKey, subKey)` |
| Charts (Chart.js) | `charts/charts.js` | `AurumKit.charts.line / bar / doughnut(canvas, data)` — glass tooltip, theme colours, destroy-before-redraw built in |
| Date-range tabs | `filters/daterange.js` | `AurumKit.range(el, { options, active, onChange })` |
| Status pills | `status/status.js` | `AurumKit.pill(status, label)` — maps any status string to success / warning / danger / info / neutral |
| Loading / empty / error | `states/states.js` | `AurumKit.state.loading / empty / error(el, …)` |
| Drawer | `modals/drawer.js` | `AurumKit.drawer.open({ title, body, onClose })` · `.close()` |

Strings: the kit's own labels are in `components/i18n.js`; every module ships its own `i18n.js` and registers it with `AurumI18n.extend({ en:{…}, ar:{…}, zh:{…}, hi:{…}, fr:{…} })`.

Data: modules call `AurumAPI.get('/path')`. Demo data lives in `data/*.mock.js` and registers itself with `AurumAPI.mock('GET /path', handler)`; it answers only while `api.baseUrl` is null.

## Real dependencies
Components are not standalone. They use the globals `AurumKit`, `AurumI18n`, `AurumUI`, `AurumAPI` and, for charts, `Chart`, plus `components.css` and the tokens in `style.css`. Keep the load order above. The shell catches errors thrown by a view and shows Retry; errors in later event handlers are not caught.

## Extraction recipes
Copy paths unchanged. **Base kit:** `assets/css/style.css`, `components/components.css`, `assets/js/{i18n,agency.config,ui}.js`, `components/{core,i18n}.js`. Then add:

| Module | Add | External | Data shape and setup | Limits |
|---|---|---|---|---|
| Data table | `tables/datatable.js`, `states/states.js` | none | `columns` and `rows` arrays; see `investment.js` for column options | Client-side paging only |
| KPI, card, page head | `cards/kpi.js` | none | `{labelKey, value, delta, hintKey}` | Returns HTML strings |
| Charts | `charts/charts.js` | Chart.js | a canvas plus data, as in `investment.js` | Destroy on view cleanup |
| Date filter | `filters/daterange.js` | none | `{options, active, onChange}` | You filter the data |
| Status pill | `status/status.js` | none | any status string | Keyword mapping |
| Drawer | `modals/drawer.js` | none | `{title, body, onClose}` | `body` is HTML: escape untrusted values with `AurumKit.esc` |
| Loading, empty, error | `states/states.js` | none | element plus `{onRetry}` | |
| Shell and routing | `navigation/shell.js`, `modules.js`, `states/states.js` | none | `{titleKey, nav, views, defaultView}` | Also load `api.js`; links assume this folder layout |
| API layer | `assets/js/api.js`, `agency.config.js` | none | `AurumAPI.get/post/del`, `mock()` | No timeout or retry |
| Theme, consent | `assets/js/theme.js` or `compliance.js`, with base files | none | config-driven | Consent UI is not legal compliance |

Integrating: load base kit, then the additions, then your script; define any new translation keys. To change: hub and home links, brand in `agency.config.js`, demo data.
