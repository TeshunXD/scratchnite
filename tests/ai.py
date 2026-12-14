"""Seeded AI checks. Run python tests/ai.py with Playwright and CHROME set.
The observer restores player vitality each tick. Natural runs use an idle player.
Neither measures render performance. The instrumented bundle exists only in memory.
"""
import argparse
import json
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DRIVER = """
const bots = be.filter(b => b !== oe && !b.boss);
const samples = bots.map(b => ({
    origin: b.p.clone(), stationary:0, stalled:false, landed:false,
    rearmed:false, empty:false, armed:false, lastAmmo:0, version:0, shots:0
}));
const tickStart=performance.now();
let frame = 0;
for (; frame < config.seconds * 60 && !ne; frame++) {
    if (config.observer) {
        oe.hp = 100;
        oe.shield = 50;
    }
    lt(1 / 60);
    bots.forEach((bot, index) => {
        const sample = samples[index];
        if (!Number.isFinite(bot.p.x + bot.p.z + bot.p.y + bot.hp)) throw Error("Invalid bot state");
        if (bot.deploy !== "land") return;
        sample.landed = true;
        if (sample.armed && !bot.weapon && bot.hp>0) sample.empty=true;
        if (bot.weapon) {
            if (sample.empty) sample.rearmed=true;
            sample.armed = true;
            const ammo = bot.mag + bot.reserve;
            if (sample.version === bot.loadoutVersion && sample.lastAmmo > ammo)
                sample.shots += sample.lastAmmo - ammo;
            sample.version = bot.loadoutVersion;
            sample.lastAmmo = ammo;
        }
        // A stall requires eight continuous seconds alive, unarmed and within one metre.
        if (bot.hp <= 0 || bot.weapon || sample.origin.distanceTo(bot.p) > 1) {
            sample.stationary = 0;
            sample.origin.copy(bot.p);
        } else if (++sample.stationary >= 480) sample.stalled = true;
    });
}
const live = bots.filter(b => b.hp > 0);
window.stats = {
    tickMs: Math.round((performance.now()-tickStart)*1000/frame)/1000,
    seconds: Math.round(frame / 60), bots:bots.length,
    landed:samples.filter(b => b.landed).length,
    armed:samples.filter(b => b.armed).length,
    stalled:samples.filter(b => b.stalled).length,
    depleted:samples.filter(b=>b.empty).length,rearmed:samples.filter(b=>b.rearmed).length,
    alive:live.length, unarmed:live.filter(b => !b.weapon).length,
    shots:samples.reduce((sum,b) => sum+b.shots, 0),
    hits:window.hits, resolved:ne, place:window.result?.place
};
} catch(error) {throw error;}
}
window.simulate = async options => {
    window.config = options;
    window.hits = 0;
    let seed = options.seed;
    Math.random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
    await td({
        renderer:{},icons:{},root:document.body,color:2351103,
        settings:{volume:0,deadzone:.15,sensitivity:1},
        mode:{build:options.build,size:options.size},tracked:{},sound:()=>{},
        finish:result=>window.result=result
    });
    return window.stats;
};
})();
"""


def instrument():
    code = (ROOT / "game.js").read_text()
    prefix, marker, _ = code.partition('await progress(90,')
    if not marker:
        raise RuntimeError("Match setup marker missing")
    damage = "let pe = Math.min(O.hp + O.shield, _e);"
    if prefix.count(damage) != 1:
        raise RuntimeError("Damage hook changed")
    return prefix.replace(damage, "if (ue && ue !== oe && !ue.boss) window.hits++; " + damage) + DRIVER


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--seeds", type=int, nargs="+", default=[7, 31, 97])
    parser.add_argument("--seconds", type=int, default=65)
    parser.add_argument("--sizes", type=int, nargs="+", default=[1], choices=range(1, 5))
    parser.add_argument("--natural", action="store_true")
    args = parser.parse_args()
    source = instrument()
    navigation = ROOT / "src/navigation.js"
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROME", "/tmp/chromium"))
        for size in args.sizes:
            for build in (True, False):
                for seed in args.seeds:
                    page = browser.new_page()
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.add_script_tag(path=ROOT / "src/spatial.js")
                    if navigation.exists():
                        page.add_script_tag(path=navigation)
                    page.add_script_tag(content=source)
                    config = dict(seed=seed, size=size, build=build, observer=not args.natural)
                    result = page.evaluate("opts => simulate(opts)", dict(config, seconds=args.seconds))
                    print(json.dumps({**config, **result}), flush=True)
                    page.close()
                    if errors:
                        raise RuntimeError(errors)
                    if args.seconds >= 65 and config["observer"]:
                        assert result["landed"] == result["bots"], "Deployment failed"
                        assert result["armed"] and result["shots"] and result["hits"], "No combat"
                    if args.seconds >= 300:
                        assert result["resolved"] and result["place"], "No result"
        browser.close()


if __name__ == "__main__":
    main()
