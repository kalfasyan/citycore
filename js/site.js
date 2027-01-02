// Who runs this copy of CityCore: everything a fork changes to make the site its own.
// City facts live in cities/<id>/city.js; this file is about the deployment, not the place.
// See "Running your own copy" in CONTRIBUTING.md.

// The GitHub repository the site is built from: docs links, "report a mistake" fallback, user agent.
const REPO = 'kalfasyan/citycore';

export const SITE = {
  repo: REPO,
  /** Where the map is published. Links to the map from outside it (the MCP server's answers) start here. */
  url: 'https://citycore.dev/',
  /** Base of links into docs/ ("See docs/API.md"). */
  docs: `https://github.com/${REPO}/blob/main/docs/`,
  /** Base of links into cities/ (each city's DATA.md: `${SITE.cities}<id>/DATA.md`). */
  cities: `https://github.com/${REPO}/blob/main/cities/`,
  /** How the site names itself to the services it asks (js/net.js). Library users override it with setUserAgent(). */
  userAgent: `citycore/0.1 (+https://github.com/${REPO})`,
  /** Where "report a mistake" stores reports (js/report.js, docs/supabase.sql). null: reports open a GitHub issue instead.
   *  The publishable key is meant to be public: the database rules only let visitors add reports and read counts and comments. */
  supabase: { url: 'https://zppnrelgdkgloyugsici.supabase.co', anonKey: 'sb_publishable_ugwd6al6ARYq-sXw-bmPPA_0uD5GKzE' },
  /** The satellite picture browser the "Look from space" button opens (js/satellite.js). */
  vresto: 'https://vresto-yannis20.vercel.app/',
  /** Optional features, each kept in its own files so it can be switched off here or removed (see each file's header).
   *  strata3d: the 3D button on the core sample (js/strata3d.js).
   *  chat: "Ask the map", a chat bubble that answers with a model the visitor brings: Mistral with their own
   *        key, or one running on their own computer (js/chat.js, docs/CHAT.md).
   *  past: "Through time", a button that fades between old maps and today's, in cities that list some (js/past.js). */
  features: { strata3d: true, chat: true, past: true },
  /** A donation link in the About dialog. null hides the line. */
  donate: 'https://buymeacoffee.com/kalfasyan',
};

/** The donation line ("Free, no ads, … Buy me a coffee ☕") as HTML, or '' when SITE.donate is null.
 *  `t` and `esc` are passed in so this file stays free of imports. */
export const coffeeHtml = (t, esc) => (SITE.donate
  ? `${esc(t('coffee.line'))} <a href="${esc(SITE.donate)}" target="_blank" rel="noopener">${esc(t('coffee.link'))}</a>`
  : '');
