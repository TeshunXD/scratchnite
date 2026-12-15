(async()=>{
const B=BABYLON, canvas=document.querySelector('#view'), engine=new B.Engine(canvas,true,{preserveDrawingBuffer:true,stencil:true});
const scene=new B.Scene(engine);scene.useRightHandedSystem=true;scene.clearColor=new B.Color4(.55,.76,.92,1);
const v=(x,y,z)=>new B.Vector3(x,y,z);const camera=new B.FreeCamera('camera',v(0,4,8),scene);camera.fov=Math.PI/3;camera.minZ=.1;camera.maxZ=160;
const ambient=new B.HemisphericLight('sky',v(0,1,0),scene);ambient.intensity=.75;ambient.groundColor=new B.Color3(.4,.45,.52);
const sun=new B.DirectionalLight('sun',v(-.6,-1,-.4),scene);sun.position=v(30,40,20);sun.intensity=1.1;
const mats=new Map();function mat(c){if(!mats.has(c)){const m=new B.StandardMaterial(c,scene);m.diffuseColor=B.Color3.FromHexString(c);m.specularColor=new B.Color3(.03,.03,.03);mats.set(c,m)}return mats.get(c)}
function mesh(o){let m;const [x,y,z]=o.s;if(o.kind==='sphere'){m=B.MeshBuilder.CreateSphere('sphere',{diameter:1,segments:12},scene);m.scaling=v(x,y,z)}else if(o.kind==='cylinder'){m=B.MeshBuilder.CreateCylinder('trunk',{height:y,diameter:x,tessellation:12},scene)}else m=B.MeshBuilder.CreateBox('box',{width:x,height:y,depth:z},scene);m.position=v(...o.p);m.material=mat(o.c);return m}
const data=await fetch('scene.json').then(r=>r.json());data.forEach(mesh);
const player=new B.TransformNode('player',scene);
function part(p,s,c,kind='box'){const m=mesh({p,s,c,kind});m.parent=player;return m}
part([0,1.2,0],[.6,.7,.38],'#334f85');part([0,1.82,0],[.45,.46,.43],'#d8a37c','sphere');part([0,1.5,.27],[.45,.5,.2],'#39404c');
const legs=[part([-.18,.48,0],[.22,.68,.24],'#353b4e'),part([.18,.48,0],[.22,.68,.24],'#353b4e')];
const arms=[part([-.43,1.2,0],[.19,.61,.2],'#d8a37c'),part([.43,1.2,0],[.19,.61,.2],'#d8a37c')];
let t0=performance.now(), keys=new Set(),manual=false,x=0,z=12;
window.addEventListener('keydown',e=>{keys.add(e.code);if(['KeyW','KeyA','KeyS','KeyD'].includes(e.code))manual=true});window.addEventListener('keyup',e=>keys.delete(e.code));
engine.runRenderLoop(()=>{let t=typeof window.demoTime==='number'?window.demoTime:(performance.now()-t0)/1000%10;
if(!manual){x=Math.sin(t*.5)*2;z=12-t*3}else{let d=Math.min(engine.getDeltaTime()/1000,.05)*5;x+=(Number(keys.has('KeyD'))-Number(keys.has('KeyA')))*d;z+=(Number(keys.has('KeyS'))-Number(keys.has('KeyW')))*d}
player.position=v(x,0,z);let swing=Math.sin(t*12)*.65;legs[0].rotation.x=swing;legs[1].rotation.x=-swing;arms[0].rotation.x=-swing;arms[1].rotation.x=swing;
camera.position=v(x+2.5,3.5,z+6);camera.setTarget(v(x,1.35,z-2.2));scene.render();window.demoReady=true;});window.addEventListener('resize',()=>engine.resize());
})().catch(e=>{document.body.textContent=String(e);console.error(e)});