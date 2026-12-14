# Developer guide
AURUM is a frontend-only fintech site and dashboard system in HTML, CSS and JavaScript (classic scripts, no framework, no required build). Dashboard, market, network, blog and pricing content is demo data. A connected wallet is different: its address, chain, balance, block and mainnet token balances are actual values read through the wallet.

## Run locally
`python3 -m http.server 8000` in the project root, then open `http://localhost:8000/`.

## Architecture and folders
| Path | Contents |
|---|---|
| `*.html` | Demo site pages, `dashboard.html`, `blockchain.html` |
| `assets/css/style.css` | Tokens and page styles |
| `assets/js/` | Shared services and page scripts |
| `assets/dist/` | Generated minified copies; pages load the **sources** |
| `assets/vendor/` | Chart.js, ethers, three.js |
| `components/` | `ak-` UI kit, see the extraction guide |
| `dashboards/` | Module hub and `investment/` |
| `data/` | Mock data |
| `backend-integration/` | Contracts, schemas, examples |
| `tools/qa/` | Tests and build |


### Dependencies
Investment module: `components/`, `data/investment.mock.js`, `assets/js/{i18n,agency.config,ui,api,compliance,theme}.js`, `style.css`, Chart.js. Site pages add Three.js and ethers as their script tags show.

### Web3
- Needs an injected EIP-1193 wallet (for example MetaMask) in a browser that provides one. No WalletConnect. Mobile browsers need a wallet's in-app browser.
- Connect requests accounts; an earlier permission is restored silently. Account and chain changes are followed.
- Reads address, network, native balance and latest block; token balances only on Ethereum mainnet. Can ask the wallet to switch or add a network.
- It does not sign messages, send transactions or authenticate anyone. With a wallet connected, the wallet panel shows actual values; without one it shows demo values. Network statistics, gas and activity feeds are always mock data unless you connect an API. Ownership verification (server nonce + signature) is backend work, described in backend-integration/.

## Script and style loading
Each page lists its own tags; order matters because files share globals. Typical: vendor libraries, `i18n.js`, `agency.config.js`, `ui.js`, `api.js`, shared scripts, page script. `style.css` first, then `components.css` on module pages. Copy an existing page when adding one.

## Troubleshooting
| Symptom | Check |
|---|---|
| `X is not defined` | A script tag is missing or out of order |
| Raw English in another language | Key missing from that dictionary |
| Module shows the error card | Browser console, then the mock route or API response |
| Real API returns CORS errors | Server must allow your origin and the Authorization header |
| Edits to `assets/dist` have no effect | Pages load `assets/js`, not `dist` |

Component APIs: [extraction guide](MODULAR-SYSTEM-EXTRACTION-GUIDE.md).

## Editing
- **Pages:** edit the HTML. Text with `data-i18n` is replaced from translations, so change both.
- **CSS:** tokens are the `:root` variables in `style.css` (`--gold`, `--cyan`, `--font-mono`, etc.). Kit styles are in `components/components.css`.
- **Brand and colors:** `assets/js/agency.config.js` (`brandName`, `theme`). Fonts: the font `<link>` in each page plus the font variables. Logo: the `.logo` / `.ak-brand` markup.
- **Theme customizer:** floating palette button, for demos. Set `features.themeCustomizer:false` in production.
- **Translations:** site strings in `assets/js/i18n.js`, kit in `components/i18n.js`, modules in their own `i18n.js` via `AurumI18n.extend`. Add every key in `en, ar, zh, hi, fr`.
- **RTL:** Arabic sets `dir="rtl"`. Prefer logical properties (`margin-inline-start`); add `html[dir="rtl"]` overrides only when needed.
- **Tables, charts, cards, drawer, nav:** APIs are in the extraction guide. Site navigation is repeated in each HTML page.

## Modules
- **Views:** in `investment.js`, a view is `ctx => { render into ctx.el; return cleanup }`. Add it to `views` and `nav` in the `AurumKit.shell` call and add its label key. Remove it from both to delete it. Destroy charts in `cleanup`.
- **New module:** create `dashboards/<name>/` with `index.html`, `i18n.js` and a script; add `data/<name>.mock.js`; set its entry in `components/modules.js` to `available` only when it works.
- **Extracting investment:** it is not standalone. Keep the relative layout of `dashboards/investment/`, `dashboards/index.html` (or change `hubPath`), `components/`, `data/investment.mock.js`, `assets/css/style.css`, Chart.js and `assets/js/{i18n,agency.config,ui,api,compliance,theme}.js`. Script order is in its `index.html`. It links back to the site's `index.html`.

## Data, auth, states
- Set `api.baseUrl` in the config. The same `AurumAPI.get/post` calls then use `fetch`. Response shapes must match the mocks and schemas.
- `api.js` sends `Authorization: Bearer <localStorage aurum_token>` when present. **No login flow sets it**: your team implements sign-in, sessions and authorization. Prefer HttpOnly cookies in production (adjust the `fetch` call).
- Kit views: `AurumKit.state.loading/empty/error(el, {onRetry})`; tables: `setLoading()`, `setRows()`, `setError(err, retry)`.

## Testing and build
```
cd tools/qa && npm ci
npm run all        # jsdom smoke, regression, schema checks
npm run build      # regenerate assets/dist
python3 interact.py
python3 motion.py   # animation checks
python3 browser.py en  # also: ar. needs: pip install playwright && playwright install chromium
```

## Configuration and page features
- `assets/js/agency.config.js`: brand name, theme colours, API base URL, feature switches.
- `assets/js/compliance.js`: cookie and consent interface. It is not legal compliance by itself.
- `assets/js/three-hero.js`: WebGL hero visuals (Three.js).
- `assets/js/blockchain.js` and `main.js`: wallet connection and on-chain reads.
- `assets/js/main.js`: navigation, counters and entrance effects (Web Animations API).
