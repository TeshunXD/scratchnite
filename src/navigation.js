// Match-scoped routing. The physics controller still owns all displacement.
function createBotNavigation(boxes, ground) {
    const routes = new WeakMap(), buckets = new Map();
    const key = (x, z) => x * 1024 + z;
    const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    let indexed = -1, refresh = 0, budgetAt = -1, searches = 0;

    function index(time) {
        if (indexed === boxes.length && time < refresh) return;
        indexed = boxes.length;
        refresh = time + 1;
        buckets.clear();
        for (const b of boxes) {
            if (b.gone) continue;
            const w = b.w / 2 + .58, d = b.d / 2 + .58;
            for (let x = Math.floor((b.x - w) / 4); x <= (b.x + w) / 4; x++) {
                for (let z = Math.floor((b.z - d) / 4); z <= (b.z + d) / 4; z++) {
                    const id = key(x, z);
                    if (!buckets.has(id)) buckets.set(id, []);
                    buckets.get(id).push(b);
                }
            }
        }
    }

    function height(x, z, previous) {
        if (Math.abs(x) > 156 || Math.abs(z) > 156) return NaN;
        let y = Math.max(-.74, ground(x, z));
        if (ground(x+.36,z)>y+.85 || ground(x-.36,z)>y+.85 ||
            ground(x,z+.36)>y+.85 || ground(x,z-.36)>y+.85 ||
            ground(x+.29,z+.29)>y+.85 || ground(x-.29,z-.29)>y+.85 ||
            ground(x+.29,z-.29)>y+.85 || ground(x-.29,z+.29)>y+.85) return NaN;
        const nearby = buckets.get(key(Math.floor(x / 4), Math.floor(z / 4)));
        if (nearby) for (const b of nearby) {
            if (b.gone || Math.abs(b.x - x) >= b.w / 2 + .57 || Math.abs(b.z - z) >= b.d / 2 + .57) continue;
            const top = b.y + b.h / 2;
            if (top <= previous + .42) y = Math.max(y, top);
            else if (b.y - b.h / 2 < previous + 1.85) return NaN;
        }
        return y > previous + .85 ? NaN : y;
    }

    function clear(from, to, max) {
        const span = distance(from, to);
        if (!span) return true;
        const length = Math.min(span, max);
        const samples = Math.ceil(length / .26);
        let y = from.y;
        for (let i = 1; i <= samples; i++) {
            const f = length / span * i / samples;
            y = height(from.x + (to.x - from.x) * f, from.z + (to.z - from.z) * f, y);
            if (!Number.isFinite(y)) return false;
        }
        return true;
    }

    // Weighted A* on a local one-metre grid. Use the best reachable frontier
    // when a distant destination would exceed this frame's search allowance.
    function search(start, goal) {
        const startNode = {x:start.x, y:start.y, z:start.z, cost:0, h:distance(start, goal), id:0};
        const open = [startNode], costs = new Map([[0, 0]]);
        let best = startNode;
        for (let count = 0; count < 220 && open.length; count++) {
            let min = 0;
            for (let j = 1; j < open.length; j++) if (open[j].priority < open[min].priority) min = j;
            const node = open[min];
            open[min] = open[open.length - 1];
            open.pop();
            if (node.cost !== costs.get(node.id)) continue;
            if (node.h < best.h) best = node;
            if (node.h < 1 || node.cost >= 28) break;
            for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
                const id = node.id + key(dx, dz);
                const step = dx && dz ? Math.SQRT2 : 1;
                const known = costs.get(id) ?? Infinity;
                if (node.cost + step >= known) continue;
                const x = node.x + dx, z = node.z + dz;
                const mid = height(node.x + dx / 2, node.z + dz / 2, node.y);
                if (!Number.isFinite(mid)) continue;
                const y = height(x, z, mid);
                if (!Number.isFinite(y)) continue;
                const cost = node.cost + step + Math.abs(y - node.y) * .36 + (y < 0 ? .3 : 0);
                if (cost >= known) continue;
                const h = Math.hypot(goal.x - x, goal.z - z);
                costs.set(id, cost);
                open.push({x, y, z, id, cost, h, parent:node, priority:cost + h * 1.15});
            }
        }
        const path = [];
        while (best.parent) {
            path.push(best);
            best = best.parent;
        }
        return path;
    }

    return function navigate(bot, goal, velocity, time) {
        const p = bot.p, speed = velocity.length();
        if (speed < .1) return false;
        let route = routes.get(bot);
        if (!route || distance(goal, route.goal) > 2 || time - route.last > .8) {
            route = {goal:{x:goal.x,z:goal.z}, mark:p.clone(), since:time, next:0, path:[]};
            routes.set(bot, route);
        }
        route.last = time;
        if (distance(p, route.mark) > .7) {
            route.mark.copy(p);
            route.since = time;
        } else if (time - route.since > .85) {
            route.next = 0;
            route.since = time;
            route.path.length = 0;
            if (bot.on) bot.v.y = 6;
        }
        if (time >= route.next) {
            index(time);
            if (clear(p, goal, 11)) {
                route.path = [];
                route.blocked = false;
                route.next = time + .2;
            } else {
                if (budgetAt !== time) { budgetAt = time; searches = 0; }
                if (searches >= 2) return false;
                searches++;
                route.path = search(p, goal);
                route.next = time + .86;
                route.blocked = !route.path.length;
            }
        }
        const path = route.path;
        while (path.length && distance(p, path[path.length - 1]) < .26) path.pop();
        if (!path.length) return !route.blocked;
        for (let j = Math.max(0, path.length - 6); time >= (route.smoothAt || 0) && j < path.length - 1; j++) {
            if (clear(p, path[j], Infinity)) {
                path.length = j + 1;
                break;
            }
        }
        if (time >= (route.smoothAt || 0)) route.smoothAt = time + .11;
        const waypoint = path[path.length - 1];
        velocity.set(waypoint.x - p.x, 0, waypoint.z - p.z).normalize().multiplyScalar(speed);
        return true;
    };
}
