// The terrain and staging colliders form a fixed prefix. Edited pieces are
// appended and spliced in the tail, so never cache references to that tail.
function indexWebniteWorld(boxes) {
    const fixed = boxes.length;
    const cells = new Map();
    const key = (x,z) => x * 1024 + z;
    for (const b of boxes) {
        const dx = b.w / 2 + 1, dz = b.d / 2 + 1;
        for (let x = Math.floor((b.x-dx)/8); x <= (b.x+dx)/8; x++) {
            for (let z = Math.floor((b.z-dz)/8); z <= (b.z+dz)/8; z++) {
                const id = key(x,z);
                if (!cells.has(id)) cells.set(id,[]);
                cells.get(id).push(b);
            }
        }
    }
    const empty = [];
    return function nearby(pos) {
        const bucket = cells.get(key(Math.floor(pos.x/8),Math.floor(pos.z/8))) || empty;
        const close = b => !b.gone && Math.abs(pos.x-b.x)<b.w/2+1 && Math.abs(pos.z-b.z)<b.d/2+1;
        const hits = bucket.filter(close);
        for (let i=fixed;i<boxes.length;i++) if (close(boxes[i])) hits.push(boxes[i]);
        return hits;
    };
}
