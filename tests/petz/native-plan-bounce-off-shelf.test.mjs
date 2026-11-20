import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePlanBounceOffShelf} from '../../web/petz/native-plan-bounce-off-shelf.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';

// Plan8 bounceOffShelf5543d0..554a52 with hooked owner, manager and sprite virtuals.
function fixture({phase=56,status=1,owner={},randoms=[],goalId=46,rect={field0:100,field4:100,field8:300,fieldc:200}}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],heads=new Map();
 const head=()=>{const h={};h.field4=h;h.field8=h;return h;};
 const caseSprite={execution:{field0:NATIVE_CASE_TABLES.root},field130:{field4:0}},caseHead=head();heads.set(caseSprite,caseHead);
 const actor=heap.bindView({execution:{field0:{address:0x5b88c0},field3d50:{field0:{address:0x5bf1ec}}}},heap.hostServices.allocateNativePetConstruction(4)),empty={name:'empty'};
 const plan={field4:8,field34:status,field38:phase,field40:0,field14:{name:'first'},field24:{name:'second'}},goal={field4:goalId,field14:{name:'goal target'}};
 const name=x=>x===caseSprite?'Case':x===actor?'A':x===empty?'E':x===plan?'P':x;
 const world={...heap.hostServices,global66ab54:caseSprite,global66acf8:empty,global66a810:{name:'oberon'},resolveReferenceLinkHead:t=>heads.get(t),nextRandom:()=>randoms.length?randoms.shift():0,
  invokeNativeBounceOffShelfVirtual:(a,t,slot,...args)=>{events.push(['own',slot,...args.map(name)]);if(slot===0x6b8)events.push(['linked',caseHead.field4!==caseHead]);const value=owner[slot];return typeof value==='function'?value(...args):value??0;},
  invokeNativeBounceOffShelfManagerVirtual:(a,m,t,slot,...args)=>{events.push(['m',slot,...args.map(name)]);return slot===0xc?goal:undefined;},
  invokeNativeBounceOffShelfSpriteVirtual:(target,t,slot,...args)=>{events.push(['sprite',name(target),slot,...args.map(name)]);if(slot===0x2a4)events.push(['handle',heap.bytes(args[0],0,20).length,heap.stackDiagnostics()]);return slot===0x28?rect:undefined;}};
 return{heap,world,actor,plan,goal,events,caseSprite,caseHead,api:createNativePlanBounceOffShelf(world)};
}
const run=f=>f.api.execute(f.actor,f.plan);
test('entry latches +2e8(6)>50 into +6c and jumps to phase56 without the common tail',()=>{
 for(const [level,flag] of [[51,1],[50,0]]){const f=fixture({status:0,owner:{0x2e8:level}});run(f);
  assert.deepEqual(f.events,[['own',0x2e8,6],['m',0x68,'P',56]]);assert.deepEqual([f.plan.field34,f.plan.flag6c],[1,flag]);}
});
test('phase56 fails off the shelf; on it approaches the linked Case temporary, then +3bc',()=>{
 const off=fixture({owner:{0x350:0}});run(off);assert.deepEqual(off.events,[['own',0x350],['m',0x58]]);
 for(const [species,stride] of [[1,46],[0,57]]){const f=fixture({owner:{0x350:1,0x18c:species}});run(f);
  assert.deepEqual(f.events,[['own',0x350],['own',0x740],['own',0x18c,1],['own',0x6b8,'Case'],['linked',true],['own',0x3bc]]);
  const s=f.actor.execution;assert.deepEqual([s.flag3d71,s.field3d78,s.flag3d72,s.field3d80],[0,-1,1,stride]);assert.equal(f.caseHead.field4,f.caseHead);}
});
test('phase57 uses the inset Case rectangle, inclusive left/top, and |heading|>75',()=>{
 const at=(x,y,angle,attempts=0)=>{const f=fixture({phase:57,owner:{0xe8:'ball',0xf8:out=>Object.assign(out,{field0:x,field4:y}),0x374:angle}});f.plan.field40=attempts;run(f);return f.events.filter(e=>e[0]==='m');};
 assert.deepEqual(at(120,120,-76),[['m',0x68,'P',60]]);
 assert.deepEqual(at(120,120,75),[]);
 assert.deepEqual(at(280,120,90),[]);
 assert.deepEqual(at(119,120,90,6),[['m',0x58]]);
 assert.deepEqual(at(279,179,-90),[['m',0x68,'P',60]]);
 const f=fixture({phase:57,owner:{0xe8:'ball',0xf8:out=>Object.assign(out,{field0:0,field4:0})}});run(f);
 assert.deepEqual(f.events.slice(0,3).map(e=>e.slice(0,3)),[['sprite','Case',0x28],['own',0xe8,10],['own',0xf8,f.events[2][2]]]);assert.equal(f.events[2][3],'ball');
});
test('phase60 moves and sounds the Case, aims the head and performs action62',()=>{
 const expected={64:[-25,0],[-30]:[16,18],100:[-15,-19]};
 for(const [angle,draw,aim] of [[64,4*3,90+3],[-30,4*7,-100+7],[100,0,null]]){
  const f=fixture({phase:60,goalId:12,randoms:[4*9,draw],owner:{0x374:angle}});const fudger={field0:0};f.actor.fudgers={'0x1e0':fudger};run(f);
  const [move,sound]=f.events.filter(e=>e[0]==='sprite');
  assert.deepEqual([move[1],move[2],...move.slice(4)],['Case',0x298,...expected[angle]]);
  assert.deepEqual([sound[1],sound[2],...sound.slice(4)],['Case',0x2a4,(9%7)+5,0,100,0,0]);
  // PlaySoundIndex 4a8c90 writes its DxSHandle through the first argument: 20 bytes of the plan's own frame, live for the call.
  assert.deepEqual(f.events.filter(e=>e[0]==='handle'),[['handle',20,{frames:1,bytes:20}]]);assert.throws(()=>f.heap.bytes(sound[3]),/has not been freed/);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
  assert.equal(fudger.field10,aim===null?undefined:aim);
  assert.deepEqual(f.events.filter(e=>e[0]==='own'&&e[1]!==0x374),[['own',0x84,2,5],['own',0xbc],['own',0x6e0,0x3e,0,{name:'first'},{name:'second'},1]]);
 }
});
test('phase60 during Goal46 bounces only a Case-held sprite and retires every vector entry',()=>{
 const f=fixture({phase:60,randoms:[0,4*95,0,0,4*10,4*5,4*1,4*3,4*2,4*0]});const host={name:'case host'},held={execution:{field3b64:host}},loose={execution:{field3b64:null}},freed=[],destroyed=[];
 f.world.castNativeHost=(a,h,type)=>{assert.equal(type,'AlpoSprite');return h===host?f.caseSprite:null;};
 const expectedXY=[35,-47],moves=[];f.world.addNativeBounceOffShelfToCurrent4cdec0=(oberon,sprite,index)=>moves.push([oberon,sprite,index]);
 f.world.invokeNativeBounceOffShelfReferenceVirtual=(ref,t,slot,flags)=>destroyed.push([ref.fieldc,slot,flags]);
 const free=f.world.freeNativePetConstruction;f.world.freeNativePetConstruction=p=>{freed.push(p);return free(p);};
 f.world.invokeNativeBounceOffShelfVirtual=(a,t,slot,...args)=>{f.events.push(['own',slot,...args]);if(slot===0x384){const [,, vector]=args,storage=f.heap.hostServices.allocateNativePetConstruction(48);f.heap.hostServices.freeNativePetConstruction(vector.field0);vector.field0=storage;vector.field4=3;for(const [i,target] of [[0,loose],[1,null],[2,held]]){f.heap.writePointer(storage,i*16,{address:0x1234});if(target)f.heap.writePointer(storage,i*16+12,target);}return 3;}return 0;};
 run(f);
 assert.deepEqual(f.events.filter(e=>e[1]===0x384).map(e=>e.slice(2).map(x=>typeof x==='object'?'vec':x)),[[1,0,'vec',1,0]]);
 const bounced=f.events.filter(e=>e[0]==='sprite'&&e[1]!=='Case');
 assert.deepEqual(moves,[[f.world.global66a810,held,-1]]);
 assert.deepEqual(bounced.map(e=>[e[1],e[2],...(e[2]===0x298?e.slice(4):e.slice(3))]),[[held,0x298,...expectedXY],[held,0x274,'A']]);
 assert.deepEqual(destroyed.map(d=>[d[1],d[2]]),[[8,0],[8,0],[8,0]]);assert.equal(freed.length,1);
 assert.equal(f.caseHead.field4,f.caseHead);
});
test('phase62 rejumps on an 80% draw; otherwise the signed phase%4==2 tail completes',()=>{
 const f=fixture({phase:62,randoms:[4*79]});run(f);assert.deepEqual(f.events,[['m',0x68,'P',56]]);
 const g=fixture({phase:62,randoms:[4*80]});run(g);assert.deepEqual(g.events,[['m',0x50,'P']]);assert.equal(g.plan.field34,5);
});
test('phase64 notifies the goal target with the null sprite, then +54; other plans skip the tail',()=>{
 const f=fixture({phase:64});run(f);assert.deepEqual(f.events,[['m',0xc],['own',0x8a8,{name:'goal target'},'E',1,0],['m',0x54]]);
 const g=fixture({phase:59});run(g);assert.deepEqual(g.events,[['m',0x58]]);
 const h=fixture({phase:59});h.plan.field4=9;run(h);assert.deepEqual(h.events,[]);
});
// A real Gold Hoop resting in the Case is a ball root: its own SetVelocity4a89e0 and SetUsed4a88f0 answer
// the bounce (the Case keeps its own router); before, only Family Room toys did and the hoop reached the unknown hook.
test('phase60 during Goal46 bounces a starter or ball toy held by the Case through its own toy bodies',async()=>{
 const {createNativeAdoptionBallConstruction}=await import('../../web/petz/native-adoption-ball-construction.js'),{NATIVE_TOY_RESOURCE_INVENTORY}=await import('../../web/petz/native-toy-resource-inventory.js'),{constructNativeSpriteReference}=await import('../../web/petz/native-reference-link.js');
 const foley=[],f=fixture({phase:60,randoms:[0,0,0,4*10,4*5,4*1,4*3,4*2,4*0]}),host={name:'case host'},module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Gold Hoop.toy');
 const hoop=createNativeAdoptionBallConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c74),'hoop',module);hoop.execution.field3b64=host;
 const actorHead={};actorHead.field4=actorHead;actorHead.field8=actorHead;f.actor.field130={field4:0};
 const heads=f.world.resolveReferenceLinkHead;Object.assign(f.world,{resolveReferenceLinkHead:t=>t===f.actor?actorHead:heads(t),global66a338:{name:'cursor'},global66a088:constructNativeSpriteReference({}),castNativeHost:(a,h)=>h===host?f.caseSprite:null,addNativeBounceOffShelfToCurrent4cdec0:()=>{},invokeNativeBounceOffShelfReferenceVirtual:()=>{},global66a0c0:0,global669f40:f.world.allocateNativePetConstruction(0x130),getNativeAlpoEventSoundStackBytes:(a,n)=>new Uint8Array(n),loadNativeAlpoGlobalSound:()=>{foley.push(hoop);return 0;}});
 delete f.world.invokeNativeBounceOffShelfSpriteVirtual;f.world.invokeNativeCasePhaseVirtual=(a,t,slot,...args)=>{assert.equal(a,f.caseSprite);f.events.push(['sprite','Case',slot]);return slot===0x28?{field0:0,field4:0,field8:0,fieldc:0}:undefined;};
 f.world.invokeNativeBounceOffShelfVirtual=(a,t,slot,...args)=>{if(slot===0x384){const[,,vector]=args,storage=f.heap.hostServices.allocateNativePetConstruction(16);f.heap.hostServices.freeNativePetConstruction(vector.field0);vector.field0=storage;vector.field4=1;f.heap.writePointer(storage,0,{address:0x1234});f.heap.writePointer(storage,12,hoop);return 1;}return 0;};
 run(f);
 const b=f.heap.bytes(hoop),speed=new DataView(b.buffer,b.byteOffset,b.byteLength).getFloat64(0x3bd0,true);assert.equal(speed,Math.hypot(35,-47));
 assert.equal(hoop.execution.field3c4c.fieldc,f.actor,'SetUsed4a88f0 without a UsedA film records the bouncing pet');assert.equal(foley.length,1,'speed of at least 30 reaches the hoop PlayFoleySound4a8ce0 (global sounds not loaded here)');
});
