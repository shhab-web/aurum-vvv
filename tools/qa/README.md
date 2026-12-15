# Test scripts
| Command | Checks |
|---|---|
| `npm ci && npm run all` | jsdom behaviour, regression, JSON Schema |
| `node build.js --check` | `assets/dist` matches sources |
| `npm run stats` | JavaScript line counts by category |
| `python3 interact.py` | Chromium interactions (mock wallet) |
| `python3 mobile-nav.py` | Mobile menu and viewport width, with mobile emulation |
| `python3 motion.py` | Entrance effects and counters |
| `python3 browser.py en` / `ar` | Layout and errors at seven widths |

Python scripts need `pip install -r requirements.txt && playwright install chromium`. Node 18 or later.
