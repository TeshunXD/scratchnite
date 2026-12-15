# Operation CONNECTION — Pages integration

Replacement implementation based on Next 11, after the original uncommitted Work session was inaccessible.

## What changed

The existing Webnite Pages application now serves its own account API from the advanced-mode _worker.js. No standalone Worker is needed for accounts, friends or parties. The owner created D1 database webnite-connection and reported binding it to Pages as DB. The production origin is pinned to https://webnite.pages.dev; other origins are rejected unless APP_ORIGIN is explicitly configured for local development.

The first request to the account API initializes the versioned additive schema in one D1 batch. Existing account records are not deleted. Ordinary requests check the schema marker.

The Pages build bundles SimpleWebAuthn into dist/_worker.js and copies the existing game assets to dist; server source, dependencies, tests and migration SQL are not copied as public assets.

## Cloudflare Pages dashboard

Keep the existing Pages project and existing production branch. After QA and promotion, under Settings > Builds & deployments, set:
- Root directory: repository root (blank)
- Build command: npm --prefix connection install --include=dev --no-audit --no-fund && npm --prefix connection run build:pages
- Build output directory: dist
- Production binding: DB = webnite-connection

Use Node 22 or later if the Pages builder's default is older. Under Functions runtime settings enable nodejs_compat if required by the runtime bundle. Do not deploy the legacy standalone Worker configuration. Do not enable the DB binding for untrusted preview branches. Do not add a custom APP_ORIGIN in production.

Verify the deployment's /api/connection/status returns available:true and onlineMatches:false, then perform actual passkey registration and authentication and a two-account friend/party test. Keep the previous production deployment available for rollback.

## Tests

GitHub Actions run 49545863859 passed all six previous SQLite regression tests and JavaScript syntax checks. GitHub Actions run 49548493240 passed all seven tests, bundling, actual local Wrangler Pages/D1 runtime startup, schema initialization, registration-options generation, asset delivery and unauthorized API checks. An additional Chromium virtual-authenticator integration suite has been added; inspect the latest workflow result before release. Browser passkey verification and actual production access must be verified independently.

## Limitations

Account and friend/party services only. Passkey account recovery, spam/abuse hardening, browser and controller UI QA, WebSockets, Durable Object matchmaking, authoritative synchronized online gameplay, cross-device progression and production verification remain unfinished. Polling is not real-time gameplay. The previous standalone Worker configuration is retained solely for reference/local tooling; the Pages path is now preferred.
