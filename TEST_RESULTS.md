## Operation Ascension · Next 11

Passed python tests/live.py after rollout. Both routes and five assets matched the checkout. Chromium rendered the waiting island from the unmodified responses fetched via curl. WEBNITE_CAPTURE produced 90 stepped frames.
Passed node --check game.js, node tests/backup.cjs and node tests/stairs.cjs. Python tests/ai.py --seconds 90 had all 90 bots acquire gear with zero recorded stationary unarmed stalls. The --natural --seconds 300 --seeds 7 --sizes 4 runs both resolved and all 30 bots acquired gear.
Chromium SwiftShader passed python tests/render.py including replay, controller simulation, controlled victory and return to lobby. WEBNITE_MOTION=1 passed acceleration, braking, crouch, airborne momentum, buffered jump and camera retraction/extension. First sampled waiting-island main pass reported 165 calls vs 186 on Next 10. Shadow pass costs are additional. No hardware FPS claim.

## Operation Ascension · Next 10

Passed node tests/backup.cjs (mocked visibility, collection, drop and switch) and node tests/stairs.cjs (including aligned vertical goal).
python tests/ai.py --seconds 90 passed all six Solo observer runs. All 90 landed and acquired gear. No recorded stalls. Nine of eleven depletion events recovered, versus one of four in the prior sample. Outcomes change with route and encounter order.
python tests/ai.py --natural --seconds 300 --sizes 4 --seeds 7 resolved both modes at 166s in fourth place. All 30 acquired gear.
python tests/render.py passed sampled WebGL2 SwiftShader frames, results, simulated controller, replay, forced victory and lobby return.

## Operation Ascension · Next 09

Passed node tests/stairs.cjs for mirrored stairs, return, lower level and recovery.
Passed python tests/ai.py --seconds 90 across seeds 7, 31 and 97 in both Solo modes with observer health restored. All 90 bots landed and acquired gear. Zero tracked eight-second unarmed stalls. Four depleted, one rearmed.
python tests/ai.py --natural --seconds 300 --seeds 7 --sizes 4 resolved at 176s and 172s in Build and Zero Build with placements 3 and 4. All 15 bots armed in each.
Passed python tests/render.py with Chromium SwiftShader WebGL2 at 640x360. Sampled frames between fixed tick batches. Observed defeat, replay, simulated gamepad map isolation, building toggle, jump, forced victory and lobby return. Warmup sample 186 draw calls. No hardware performance claim.

## Operation Ascension · Next 08

Run with Python Playwright and CHROME pointing to Chromium. No physical controller test.
- python tests/ai.py ran seeds 7, 31 and 97 in both modes with player health restored. Next 07 and 08 each saw 15/15 bots land and obtain gear in every run. Next 08 recorded 198–239 shots and 95–107 hits per run. Zero eight-second unarmed stalls. Build seed 7 had one depleted survivor at 65s. In a 90s rerun neither depleted bot recovered before elimination.
- python tests/ai.py --natural --seconds 300 --seeds 7 --sizes 4 resolved at 107s and 123s, placements 2 and 3. Each run observed a depleted bot rearm. Simulation skips rendering.
- python tests/render.py runs an instrumented Worker shell with real WebGL2 SwiftShader at 640×360. Fixed ticks run in batches between captured frames. Observer camera samples armed bots before spectator mode. Saw warmup, bus, drop, land, active bots, spectator and results without page errors. Sampled 34–281 draw calls and 410762–531040 triangles. A 60s batch took 896ms of simulation wall time. GPU performance and 1080p remain unmeasured. An earlier scope error found by tests was fixed before promotion. Controlled victory, replay, live browser and controller regressions remain pending.

---

# Next 07 AI regression

- Node syntax check: passed.
- Initial old-build longer simulation: multiple bots stuck near roof/offshore geometry without weapons; observed combat between other bots.
- Fixed-build longer simulation: all 15 regular bots acquired weapons in sampled run, actual combat/eliminations observed.
- Seeded comparison, 65 seconds simulation, renderer stubbed and player HP/shield restored in test harness only: seeds 7, 31, 97. All 15 bots landed each run. Old build ever armed 6, 11, 10; new build 14, 15, 15. Surviving unarmed old 7, 4, 3; new 0, 0, 0. No captured page errors. This is a small regression sample, not a guarantee across all matches.
- Existing accelerated deployment/practice/map test: 16 contestants landed, 14 bots armed at sampled endpoint, practice and controller map regression assertions passed.
- Finite AI ammo: exactly three rounds from 1 loaded + 2 reserve, reload timing passed.
- Actual WebGL2 Chromium with Xvfb/SwiftShader: lobby, warmup, map interaction, exit, second match, no captured page errors passed.
- Published JS/Worker hashes match locally tested files. Full visual active match and live Cloudflare deployment not verified.
