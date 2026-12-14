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

    // Loot floats above its floor. Storm goals can carry an arbitrary Y,
    // so only choose a raised surface if it actually supports the destination.
    function floorAt(goal) {
        let floor = Math.max(-.74, ground(goal.x, goal.z));
        const nearby = buckets.get(key(Math.floor(goal.x/4), Math.floor(goal.z/4)));
        if (nearby) for (const b of nearby) {
            if (b.gone || Math.abs(b.x-goal.x) > b.w/2 || Math.abs(b.z-goal.z) > b.d/2) continue;
            const top = b.y + b.h/2;
            if (top <= goal.y + .42 && top >= goal.y - 1.4) floor = Math.max(floor, top);
        }
        return floor;
    }

    function height(x, z, previous, checkEdges = true) {
        if (Math.abs(x) > 156 || Math.abs(z) > 156) return NaN;
        let y = Math.max(-.74, ground(x, z));
        if (checkEdges && (ground(x+.36,z)>y+.85 || ground(x-.36,z)>y+.85 ||
            ground(x,z+.36)>y+.85 || ground(x,z-.36)>y+.85 ||
            ground(x+.29,z+.29)>y+.85 || ground(x-.29,z-.29)>y+.85 ||
            ground(x+.29,z-.29)>y+.85 || ground(x-.29,z+.29)>y+.85)) return NaN;
        const nearby = buckets.get(key(Math.floor(x / 4), Math.floor(z / 4)));
        let ceiling = Infinity;
        if (nearby) for (const b of nearby) {
            if (b.gone || Math.abs(b.x - x) >= b.w / 2 + .31 || Math.abs(b.z - z) >= b.d / 2 + .31) continue;
            const top = b.y + b.h / 2;
            if (top <= previous + .42) y = Math.max(y, top);
            else ceiling = Math.min(ceiling, b.y - b.h / 2);
        }
        if (ceiling < Math.max(y, previous) + 1.85 || y > previous + .85) return NaN;
        return y;
    }

    function clear(from, to, max) {
        const span = distance(from, to);
        if (!span) return Math.abs(from.y-to.y) < .7;
        const length = Math.min(span, max);
        const samples = Math.ceil(length / .26);
        let y = from.y;
        for (let i = 1; i <= samples; i++) {
            const f = length / span * i / samples;
            y = height(from.x + (to.x - from.x) * f, from.z + (to.z - from.z) * f, y);
            if (!Number.isFinite(y)) return false;
        }
        return span > max || Math.abs(y - to.y) < .65;
    }

    // Weighted A* on a local one-metre grid. Use the best reachable frontier
    // when a distant destination would exceed this frame's search allowance.
    function search(start, goal, avoid) {
        const changingLevel = Math.abs(start.y - goal.y) > 1.4 && distance(start,goal) < 23;
        const heuristic = (x,y,z) => Math.hypot(goal.x-x, goal.z-z) + Math.abs(goal.y-y)*2;
        const startNode = {x:start.x, y:start.y, z:start.z, cost:0, h:heuristic(start.x,start.y,start.z), cell:0};
        const open = [startNode], costs = new Map();
        let best = startNode;
        const limit = changingLevel ? 510 : 220;
        for (let count = 0; count < limit && open.length; count++) {
            let min = 0;
            for (let j = 1; j < open.length; j++) if (open[j].priority < open[min].priority) min = j;
            const node = open[min];
            open[min] = open[open.length - 1];
            open.pop();
            if (node.parent && node.cost !== costs.get(node.id)) continue;
            if (node.h < best.h) best = node;
            if (node.h < 1) break;
            if (node.cost >= 32) continue;
            for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
                if (!dx && !dz) continue;
                const cell = node.cell + key(dx, dz);
                if (costs.get(cell * 4096 + Math.round(node.y*4)) <= node.cost &&
                    Math.abs(node.y - ground(node.x,node.z)) < .1 && !changingLevel) continue;
                const step = dx && dz ? Math.SQRT2 : 1;
                const x = node.x + dx, z = node.z + dz;
                // Sample more finely than the map's .43 m treads. Distinct
                // floors can occupy the same XZ cell and need separate costs.
                let y = node.y;
                const samples = changingLevel || Math.abs(y - ground(node.x,node.z)) > .2 ? 4 : 2;
                for (let i=1; i<=samples; i++) {
                    const next = height(node.x+dx*i/samples,node.z+dz*i/samples,y,i===samples);
                    if (!Number.isFinite(next)) { y=NaN; break; }
                    y=next;
                }
                if (!Number.isFinite(y)) continue;
                const id = cell * 4096 + Math.round(y*4);
                const drop = Math.max(0, node.y-y-1);
                const penalty = avoid && Math.hypot(avoid.x-x, avoid.z-z)<1 ? 6 : 0;
                const cost = node.cost + penalty + step + Math.abs(y-node.y)*.36 + drop + (y<0 ? .3 : 0);
                if (cost >= (costs.get(id) ?? Infinity)) continue;
                const h = heuristic(x,y,z);
                costs.set(id, cost);
                open.push({x, y, z, id, cell, cost, h, parent:node, priority:cost + h * 1.15});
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
        const p = bot.p;
        let speed = velocity.length();
        if (speed < .1) {
            // Vertically aligned floors have no initial horizontal heading.
            // Only restart travel when a distinct walkable level is present.
            if (distance(p, goal) > .1 || Math.abs(goal.y - p.y) < 1.4) return false;
            index(time);
            if (Math.abs(floorAt(goal) - p.y) < 1.4) return false;
            speed = 5;
        }
        let route = routes.get(bot);
        if (!route || distance(goal, route.goal) > 2 || Math.abs(goal.y-route.goal.y) > 1.4 || time - route.last > .8) {
            route = {goal:{x:goal.x,y:goal.y,z:goal.z}, mark:p.clone(), since:time, next:0, path:[]};
            routes.set(bot, route);
        }
        route.last = time;
        if (distance(p, route.mark) > .7) {
            route.mark.copy(p);
            route.since = time;
        } else if (time - route.since > .85) {
            // A failed approach should not immediately choose the same edge.
            route.avoid = route.path.at(-1);
            route.next = 0;
            route.since = time;
            route.path.length = 0;
            if (bot.on) bot.v.y = 6;
        }
        if (time >= route.next) {
            index(time);
            const destination = {x:goal.x, z:goal.z, y:floorAt(goal)};
            if (!route.avoid && clear(p, destination, 11)) {
                route.path = [];
                route.blocked = false;
                route.next = time + .2;
            } else {
                if (budgetAt !== time) { budgetAt = time; searches = 0; }
                if (searches >= 2) return false;
                searches++;
                route.path = search(p, destination, route.avoid);
                route.avoid = null;
                route.next = time + .86;
                route.blocked = !route.path.length;
            }
        }
        const path = route.path;
        while (path.length && distance(p, path[path.length - 1]) < .3 && Math.abs(p.y-path[path.length-1].y)<.65) path.pop();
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
