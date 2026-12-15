## Operation Ascension · Next 11

Next 11 gameplay 44867e37f0705dde347cc8fe7692154b80a990d9, parent ffbf5c27f1e9a3bf6f37351f02e5b384e3263ca5. Both branches advanced. Modified game.js, _worker.js and tests/render.py. Added tests/live.py in the documentation checkpoint. Revert the gameplay commit to roll back. Worker serves / and /play with next-11 query strings.

## Operation Ascension · Next 10

Gameplay 8065bf6cc3c7998cd7373ecbac64f2c012628d04 on ascension/next-10, parent 91f5b647191f6fd8c572bc9fe1300870e3a01b00. Both branches advanced. Changed _worker.js, game.js, src/navigation.js, tests/ai.py, tests/stairs.cjs and tests/backup.cjs. Revert the gameplay commit for rollback.

## Operation Ascension · Next 09

Gameplay commit 11f1316a6173e5be3b98b210f5501a6bd62e9647 on ascension/next-09, based on efe38c54eee2ecbc4416cfe237b6db44c02ae934. Fast-forwarded both mainlines. Changed game.js, _worker.js, src/{navigation,spatial,diagnostics}.js and tests/{stairs.cjs,ai.py,render.py}. Roll back by reverting the gameplay commit, keeping history.

## Operation Ascension · Next 08

Gameplay commit 1499d73493f63ac97da93918e512879b1ed0f644, based on 123f189. Changed game.js, game.css, _worker.js, src/navigation.js, tests/ai.py and tests/render.py. Release branch ascension/next-08. Both mainlines fast-forwarded. For rollback revert the gameplay commit via a new commit and verify the next-07 asset references.

---

# Webnite — Next 07 AI hotfix

User reported broken AI after Next 06. Reproduced bots stuck on roofs/structures and pursuing unreachable loot. Added open-ground landing and floor loot location selection, adjusted glider descent/steering, target progress tracking with temporary blocked-loot rejection, roaming fallback, and guards against attacking/dealing damage to already eliminated contestants. No change to player ammo, map, controls, or save keys. Tested game.js blob 012d19feaea3603f91d68de1db13ba95c01959e4. Cache next-07.
