/* ==========================================================================
   AURUM — Agency configuration
   The ONE file you edit to set up a new client project.
   Load order matters: this file must load BEFORE ui.js / compliance.js /
   theme.js / api.js (every page already does this).
   ========================================================================== */
window.AURUM_CONFIG = {

  /* White-label: replaces the word "AURUM" everywhere it appears — logo,
     <title>, footer, and inside every translated string in all 5 languages. */
  brandName: 'AURUM',

  /* Default brand colors (hex). The theme customizer can override these
     per-visitor for demos; these are what production visitors see. */
  theme: {
    primary:   '#FFD700',   // buttons, headings accent, highlights   (--gold)
    secondary: '#00D4FF'    // links, glows, chart lines              (--cyan)
  },

  /* Feature switches */
  features: {
    cookieBanner:    true,  // granular consent banner + "Cookie settings" footer link
    riskNotice:      true,  // risk-disclosure line injected into every footer
    themeCustomizer: true   // floating "Brand & theme" panel — SET TO false FOR PRODUCTION
  },

  /* Backend. null => the built-in mock API (assets/js/api.js) answers every
     request with realistic demo data. Set to your API root to go live, e.g.
     'https://api.client.com/api' — endpoints are listed in
     backend-integration/02-suggested-api-endpoints.txt */
  api: {
    baseUrl: null,
    latencyMs: 250          // artificial delay for the mock only
  },

  /* Bump this number after you change your cookie/privacy policy so that every
     returning visitor is asked for consent again. */
  consent: { version: 1 }
};
