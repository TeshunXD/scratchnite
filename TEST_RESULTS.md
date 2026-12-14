# Test results — Next 02

- Node syntax validation: game.js and Worker module passed.
- Six isolated inventory checks: empty inventory, pickup/equip, finite partial reload, one-round consumption, cache loot/reserve and drop passed.
- Real Chromium via Xvfb + SwiftShader: lobby title, loading to spawn island, leave match, second match single arena, no page errors passed.
- Accelerated browser simulation with stub renderer: 16 warmup contestants, shared bus, free-look, map marker, staggered deployment, all 16 landing, marker persistence and storm timer passed.
- Injected failure at 70% setup: initial test found HUD pointer interception; fixed pointer-events and repeated real WebGL2 test. Failure notice dismisses, lobby restores, retry reaches arena, no uncaught page errors.
- No claim of physical controller, full-render deployment or live Cloudflare verification. SwiftShader is software rendering, not a performance benchmark.
