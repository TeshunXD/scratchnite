# Next 07 AI regression

- Node syntax check: passed.
- Initial old-build longer simulation: multiple bots stuck near roof/offshore geometry without weapons; observed combat between other bots.
- Fixed-build longer simulation: all 15 regular bots acquired weapons in sampled run, actual combat/eliminations observed.
- Seeded comparison, 65 seconds simulation, renderer stubbed and player HP/shield restored in test harness only: seeds 7, 31, 97. All 15 bots landed each run. Old build ever armed 6, 11, 10; new build 14, 15, 15. Surviving unarmed old 7, 4, 3; new 0, 0, 0. No captured page errors. This is a small regression sample, not a guarantee across all matches.
- Existing accelerated deployment/practice/map test: 16 contestants landed, 14 bots armed at sampled endpoint, practice and controller map regression assertions passed.
- Finite AI ammo: exactly three rounds from 1 loaded + 2 reserve, reload timing passed.
- Actual WebGL2 Chromium with Xvfb/SwiftShader: lobby, warmup, map interaction, exit, second match, no captured page errors passed.
- Published JS/Worker hashes match locally tested files. Full visual active match and live Cloudflare deployment not verified.
