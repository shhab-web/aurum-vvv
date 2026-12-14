# Project limitations
- Frontend only. Dashboard figures, feeds and pricing are demo data; connected-wallet reads are actual values.
- Login and subscriptions do nothing. Footer legal links, social icons and "Forgot password?" are placeholders.
- Wallet: injected provider only; reads data and requests network changes; no signing or transactions. Tested with a mock provider only (connection and address display), not with real MetaMask or a live network.
- Planned, not built: Admin, Trading and Web3 dashboard modules.
- Tested in Chromium only; Internet Explorer unsupported.
- Components share globals and need the documented load order.
- `assets/dist` covers `assets/js` and `style.css`; pages load sources.
- A slow view that writes to the page after you navigate away is not cancelled.
- Large PNG fallback image (~970 KB). No accessibility or performance certification.
