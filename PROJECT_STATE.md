## Operation Ascension · Next 08

Gameplay commit 1499d73493f63ac97da93918e512879b1ed0f644, based on 123f189. Changed game.js, game.css, _worker.js, src/navigation.js, tests/ai.py and tests/render.py. Release branch ascension/next-08. Both mainlines fast-forwarded. For rollback revert the gameplay commit via a new commit and verify the next-07 asset references.

---

# Webnite — Next 07 AI hotfix

User reported broken AI after Next 06. Reproduced bots stuck on roofs/structures and pursuing unreachable loot. Added open-ground landing and floor loot location selection, adjusted glider descent/steering, target progress tracking with temporary blocked-loot rejection, roaming fallback, and guards against attacking/dealing damage to already eliminated contestants. No change to player ammo, map, controls, or save keys. Tested game.js blob 012d19feaea3603f91d68de1db13ba95c01959e4. Cache next-07.
