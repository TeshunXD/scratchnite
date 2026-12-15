## Operation Ascension · Next 11

Ya builds indexed contoured gear and a weighted suit with separate bot detail. Local velocity drives a two-segment leg solve. movePlayer handles buffered jumps, post-edge grace and momentum. chaseCamera expands collision boxes around the lens and damps extension. A 1024-square shadow map tracks the camera on a grid at quality 0.9 and up. The instanced launch deck and its temporary collision boxes leave on departure.

## Operation Ascension · Next 10

Each regular bot can carry one actual world pickup as a spare. It leaves the loot list on collection and returns on elimination if unused. Switching consumes the spare and refreshes the AI loadout. The navigation planner now handles zero horizontal velocity for vertical goals.

## Operation Ascension · Next 09

Worker loads navigation, spatial index and diagnostics before game.js. Navigation separates overlapping elevations and tracks stair transitions. Static collider queries use spatial buckets. Characters use GPU skinning with weighted joints. The optional diagnostics panel reports local device data.

## Operation Ascension · Next 08

Worker loads src/navigation.js before game.js. A match-scoped collider index supports bounded A* with direct-path checks, per-tick search budget, waypoint smoothing and progress recovery. Simulation owns movement. Spectating keeps the round alive, locks placement on elimination and offers Enter or gamepad south to finish, arrows or bumpers to switch. Final ring contracts to zero to prevent indefinite draws.

---

# Architecture

Cloudflare Pages `_worker.js` serves the HTML shell for `/` and `/play` and delegates asset routes to `env.ASSETS`. `game.js` bundles Three.js, UI, procedural articulated characters, fixed 60 Hz simulation, collision, combat and AI. `game.css` styles the interface. The existing shared character builder now exposes the visible weapon muzzle in world coordinates, and includes a distinct freefall pose. Damage still uses the established collision ray; visual muzzle origins do not change hit rules. Map inputs are isolated during close. Setup milestone loading and local save migration retained. No backend or paid infrastructure.
