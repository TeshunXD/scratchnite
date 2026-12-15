# Operation CONNECTION — prebundled Pages integration

Webnite uses its existing Cloudflare Pages application. The root _worker.js is a self-contained, generated deployment bundle: no npm install or Cloudflare build command is required. The maintained source is connection/pages-worker.mjs, and connection/build-pages.mjs regenerates dist/_worker.js with bundled passkey dependencies. Copy the verified output to root _worker.js for zero-build deployments. Never edit the minified bundle by hand.

## Existing dashboard configuration

Keep Webnite's existing production branch, root directory and root build output. Leave the build command blank if using the committed root bundle. Bind D1 as DB to webnite-connection in the production environment. No separate Worker is needed. The first authorized-origin API request creates the additive database schema; existing accounts are preserved. Preview origins fail closed by default. No secrets are committed. The Worker only serves the game shell, allowed game assets, and the connection API.

## Verification

GitHub Actions run 49548493240 passed seven SQLite tests and the local Pages/D1 startup, initialization and endpoint tests. Run 49549519327 also passed real Chromium virtual-authenticator account registration, logout/login, two independent accounts exchanging friend requests, Duos party invitation/acceptance and readiness, and the actual Webnite lobby social drawer. The exact SHA-256 of the tested deployment bundle is 7069156059a91ae69ef17d50a14e187582fac4a110c373312ceb7084d97313ec.

Verify live /api/connection/status returns available:true and onlineMatches:false. The live site, actual physical passkeys and physical controller navigation have not been verified. Passkey loss has no account recovery yet. Online accounts/friends/parties are an initial release, not a full online battle royale. WebSockets, multiplayer match rooms, authoritative simulation, cross-device progression and expanded abuse prevention remain unfinished.

## Development

Node 22+, npm --prefix connection install --include=dev, npm --prefix connection test, npm --prefix connection run build:pages. Use Wrangler Pages dev with a local D1 binding and APP_ORIGIN=http://localhost:8790 for virtual passkey tests. Production uses https://webnite.pages.dev. Standalone Worker config is retained for reference only. Keep all previous production deployments available for rollback.
