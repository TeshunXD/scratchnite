// node tests/stairs.cjs — dependency-free simulation of the game's step limit.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/navigation.js'), 'utf8'), context);

class Point {
    constructor(x,y,z) { this.set(x,y,z); }
    set(x,y,z) { Object.assign(this,{x,y,z}); return this; }
    copy(p) { return this.set(p.x,p.y,p.z); }
    clone() { return new Point(this.x,this.y,this.z); }
    length() { return Math.hypot(this.x,this.y,this.z); }
    multiplyScalar(s) { return this.set(this.x*s,this.y*s,this.z*s); }
    normalize() { return this.multiplyScalar(1/(this.length() || 1)); }
}

function climb(sign, stalled) {
    // Start beneath the target. Reaching it requires leaving its footprint
    // and climbing sixteen .25 m risers with the map's .43 m tread depth.
    const boxes = [{x:sign*7,y:3.8,z:0,w:4.6,h:.4,d:10}];
    for (let i=0; i<16; i++) {
        const h=(i+1)*.25;
        boxes.push({x:sign*(-2+i*.43),y:h/2,z:3,w:.43,h,d:2.5});
    }
    const navigate=context.createBotNavigation(boxes,()=>0);
    const p=new Point(sign*7,0,0);
    const bot={p,v:new Point(0,0,0),on:true};
    const goals=[new Point(sign*7,4.55,0),new Point(sign*7,.55,0)];
    const levels=new Set();
    for(let tick=0;tick<900 && goals.length;tick++){
        const goal=goals[0];
        const v=new Point(goal.x-p.x,0,goal.z-p.z);
        // Directly beneath the goal the horizontal vector really is zero.
        navigate(bot,goal,v.normalize().multiplyScalar(5),tick/60);
        if(stalled && tick<66) continue;
        const x=p.x+v.x/60, z=p.z+v.z/60;
        let floor=0, blocked=false;
        for(const b of boxes){
            if(Math.abs(b.x-x)>=b.w/2+.31 || Math.abs(b.z-z)>=b.d/2+.31) continue;
            const top=b.y+b.h/2;
            if(top<=p.y+.42) floor=Math.max(floor,top);
            else if(b.y-b.h/2<p.y+1.85) blocked=true;
        }
        if(!blocked)p.set(x,floor,z);
        levels.add(p.y);
        if(Math.hypot(goal.x-p.x,goal.z-p.z)<1 && Math.abs(goal.y-p.y)<.8)goals.shift();
    }
    assert.equal(goals.length,0,'Missed floor at '+JSON.stringify(p));
    assert.equal(levels.size,17,'Every stair height must be traversed');
    if(stalled)assert.equal(bot.v.y,6);
}
// A same-level stop must not trigger the stair recovery.
const stopped = {p:new Point(0,0,0),v:new Point(0,0,0),on:true};
const idle = new Point(0,0,0);
assert.equal(context.createBotNavigation([],()=>0)(stopped,new Point(0,.55,0),idle,0),false);
assert.equal(idle.length(),0);
climb(1,false);
climb(-1,true);
console.log('Stair ascent, return below deck and stalled-start recovery passed.');
