# Backend integration
AURUM has no backend, database, authentication server, payments or live financial data.

Which screens use mock data, static content or the wallet is listed in the [integration overview](../../backend-integration/01-overview-and-integration-guide.txt). The `baseUrl` switch covers every `AurumAPI` call, including the Investment module.

## Connect
Set `api.baseUrl` in `assets/js/agency.config.js`. `AurumAPI.get/post/del` then use `fetch` with `Content-Type`, `Accept-Language` and, if `localStorage.aurum_token` exists, `Authorization: Bearer`. The JSON body is returned as is; 204 gives `null`; other failures throw an Error with `status`. There is **no timeout, retry or response validation**.

Contracts: [endpoints](../../backend-integration/02-suggested-api-endpoints.txt), [models](../../backend-integration/models/), [investment](../../backend-integration/modules/investment.txt). They are suggestions, not running services.

## Example
```js
const view = async ({ el }) => {
  AurumKit.state.loading(el);
  try {
    const data = await AurumAPI.get('/investment/holdings');
    // validate the shape before rendering
  } catch (e) {
    AurumKit.state.error(el, { onRetry: () => view({ el }) });
  }
};
```

## You must build
- **Authentication and sessions:** `login.html` is UI only. Prefer HttpOnly, Secure, SameSite cookies with CSRF protection, adding `credentials` to `fetch`. A token in localStorage is exposed to XSS.
- **Users, portfolios, transactions:** storage and per-user authorization on every request. Never trust client totals. Use decimal types for money and ISO 8601 times.
- **Wallet ownership:** server-issued single-use nonce, wallet signature, server verification.
- **Updates:** poll or add your own socket layer.
- **Server:** validate against schemas, rate limit, restrict CORS, use HTTPS, set a Content-Security-Policy. Keep secrets out of frontend files.
