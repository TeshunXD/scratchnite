// Exercise the shipped inventory functions with deterministic proximity and occlusion.
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(__dirname+'/../game.js','utf8');
function section(start,end){
    const a=source.indexOf('function '+start+'(');
    const b=source.indexOf('function '+end+'(',a);
    assert(a>=0 && b>a);
    return source.slice(a,b);
}
const vector={clone(){return this},add(){return this},sub(){return this},
    length(){return 1},normalize(){return this},distanceToSquared(){return 1}};
const spare={name:'Spark',clip:34,ammo:8,reserve:9,tier:1};
const Gn=[{item:spare,mesh:{position:vector}}], dropped=[];
let blocked=true, equipped, removed=0;
const bot={weapon:'Pulse',mag:3,reserve:22,p:vector,cool:0,loadoutVersion:1,
    model:{userData:{equip(name){equipped=name}}}};
const api=Function('Gn','li','Gt','l','J','oe','Ja',
    'let x=0,ot=0;'+section('equipBotLoot','X')+section('dropCombatLoot','vn')+
    'return {carryNearbyLoot,botAcquire,dropCombatLoot,time(t){x=ot=t}}')(
    Gn,()=>({hit:blocked}),()=>vector,{remove(){removed++}},item=>dropped.push(item),{},[{name:'Pulse'}]);
api.carryNearbyLoot(bot);
assert.equal(Gn.length,1);
api.time(21);
api.carryNearbyLoot(bot);
assert.equal(Gn.length,1);
blocked=false;
api.time(22);
api.carryNearbyLoot(bot);
assert.equal(Gn.length,0);
assert.equal(removed,1);
assert.equal(bot.backup,spare);
assert.equal(bot.weapon,'Pulse');
api.dropCombatLoot({...bot});
assert.equal(dropped.length,2);
assert.equal(dropped[0],spare);
bot.mag=bot.reserve=0;
assert(api.botAcquire(bot,1/60));
assert.equal(bot.backup,null);
assert.deepEqual([equipped,bot.mag,bot.reserve,bot.loadoutVersion],['Spark',8,9,2]);
console.log('Occlusion, collection, drop and finite backup swap passed');
