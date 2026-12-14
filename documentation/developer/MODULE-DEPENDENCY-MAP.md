# Module dependency map
```
style.css + components.css
i18n.js -> agency.config.js -> ui.js -> api.js
  -> components/i18n.js -> module i18n.js -> data/*.mock.js
  -> core.js -> cards, charts, filters, status, states, tables, drawer -> shell.js (last)
  -> compliance.js, theme.js -> module script
```
| Unit | Source | Needs |
|---|---|---|
| Module hub | `dashboards/index.html`, `dashboards/i18n.js` | `components/modules.js`, base kit |
| Investment | `dashboards/investment/`, `data/investment.mock.js` | whole kit, `api.js`, Chart.js |
| Site pages | root `*.html` | `assets/js` per page tags |
| Home and blockchain visuals | `three-hero.js`, `blockchain.js` | Three.js, ethers.js |

The exact order for a page is its own script tags; `dashboards/investment/index.html` is the reference. Admin, Trading and Web3 dashboard modules are planned and have no code.
