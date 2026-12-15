# Operation CONNECTION — recovery build 01

The uncommitted Work session source could not be recovered. This is a replacement implementation on a feature branch, based on Next 11, commit 7734339353f36e66d7c54fd2e0c42a78183ff0e5. Do not confuse it with the original locally tested implementation.

## Included

- Same-origin passkey registration and authentication using SimpleWebAuthn; five-minute one-use challenges, origin/RP checks, user verification, expiring hashed session tokens, HttpOnly/Secure cookies, origin checks for mutations and basic rate limiting.
- D1-backed unique usernames, incoming/outgoing friend requests, acceptance/removal, approximate online presence, persistent parties, leader invitations, capacities 2/3/4, readiness and member departure. Leader departure disbands the party.
- Account controls mounted in the existing social drawer. Offline simulated crew and the Next 11 gameplay remain available. There is no online game launch button; readiness does not imply matchmaking.

## Not complete / do not merge yet

Dependency installation and real browser passkey ceremonies, live D1, controller navigation and UI regression tests, spam/abuse hardening (including Turnstile), account recovery and additional passkeys, real-time Durable Object parties, WebSocket match rooms, authoritative simulation, synchronized team gameplay, cross-device progression and production deployment. Polling is a temporary transport, not realtime gameplay. Passkey loss currently has no recovery path. Production activation requires further QA.

## Setup (free Cloudflare account; no paid upgrade)

1. Install Node 22+ and run npm install in connection/. Generate and commit the dependency lockfile after verifying dependencies; run npm test.
2. Authenticate Wrangler locally. Create a D1 database with npx wrangler d1 create webnite-connection.
3. Copy wrangler.example.jsonc to wrangler.jsonc, insert the actual D1 UUID (not a token), and use npx wrangler d1 migrations apply webnite-connection --local. For local end-to-end testing use an explicit local APP_ORIGIN matching the Pages origin and RP ID. Production uses https://webnite.pages.dev.
4. Start the backend with npx wrangler dev. In the repository root, run Wrangler Pages dev with a CONNECTION service binding to webnite-connection (see Cloudflare Pages bindings documentation). Test registration and login with virtual authenticators, and independent browser contexts for friends and parties.
5. After QA and explicit release decision: apply the migration remotely, deploy the backend Worker, then create a Pages production service binding named CONNECTION targeting webnite-connection. Keep backend workers_dev and preview_urls false. Preview origin must not use the production passkey RP. Do not commit API credentials.
6. Promote the feature branch only after QA; confirm /api/connection/status, registration and friend/party workflows on the actual site. Without the service binding the Pages Worker intentionally returns 503 and the drawer displays the offline fallback.

## Verification

The Node regression suite uses actual SQLite via Node 22 node:sqlite with a D1 adapter. It seeds sessions for authorization/party tests; it does not simulate successful passkey verification. Run with npm test. This is not a substitute for Wrangler/D1/browser tests. Container network access prevented npm dependency installation. No successful passkey ceremony, online match, or production deployment is claimed for this rebuild.
