# Language system
## Files
- `assets/js/i18n.js`: `translations` for `en, ar, zh, hi, fr` (each has `dir`), `window.AurumI18n`, `applyLanguage(lang)`.
- `components/i18n.js`, `dashboards/i18n.js`, `dashboards/investment/i18n.js`: add keys with `AurumI18n.extend({en:{},ar:{},zh:{},hi:{},fr:{}})`.
- `assets/js/ui.js`: `AurumUI.t()` and formatting helpers for strings built in JavaScript.

## Behaviour
Dictionaries are plain objects loaded by script tag; nothing is fetched. The language is `localStorage.aurum_lang`, default `en` (the browser language is not detected). `applyLanguage` saves it, sets `<html lang dir>`, replaces `[data-i18n]` text and notifies listeners (`aurum:languagechange`). Only Arabic is RTL. `data-i18n` sets `textContent`, so do not put it on an element with child markup.

## Add a language
1. Add `es:{ dir:"ltr", ... }` to `translations` with every key of `en`.
2. Add `es` to each `extend` call.
3. Add an `es` option to the language menu in every HTML page and in `components/navigation/shell.js`.
4. Check number and date formatting in `ui.js` (`locale`).

## Extract it
Minimum: `assets/js/i18n.js`. Replace its dictionaries with yours, keeping `dir` and the code below the dictionaries. Module strings also need their `i18n.js` file, loaded afterwards. Code using `AurumUI.t` also needs `ui.js` and `agency.config.js`.

```html
<h1 data-i18n="pricing_demo">Fallback text</h1>
<button type="button" onclick="applyLanguage('ar')">العربية</button>
<script src="i18n.js"></script>
<script>applyLanguage(localStorage.getItem('aurum_lang') || 'en');</script>
```
Other parts of the file may look for page elements; they are skipped when absent.

## Test it
Serve the folder, click the button, and confirm the text changes, `<html dir="rtl">` is set and the console is clean. Reload to confirm the choice persists.
