# `href="#"` links
## Client-configurable placeholders (set a destination before launch)
| Link | Where |
|---|---|
| Privacy Policy, Terms of Service (footer) | footer of each site page that has them |
| X / Twitter, LinkedIn, GitHub | contact.html |
| Forgot password? | login.html (needs your auth system) |


## Working controls, not destinations
"More" menu trigger, mobile "Connect Wallet", dashboard theme item, and the login/sign-up tab switches. Their behaviour is in JavaScript.

## Implemented
Pricing plan buttons go to `login.html#register`. That screen is UI only and creates no account or subscription.
