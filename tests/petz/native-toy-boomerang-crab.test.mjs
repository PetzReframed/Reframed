import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallKind,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {createNativeToyClassOverrides,isNativeToyClassOverride} from '../../web/petz/native-toy-class-overrides.js';
import {createNativeToyModuleEventSound,isNativeToyModuleEventSoundTable} from '../../web/petz/native-toy-module-event-sound.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeGoalTargetTypes} from '../../web/petz/native-goal-target-types.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

const property=(actor,index)=>actor.execution[`field${(0x3ac4+index*4).toString(16)}`];
function construct(name,kind,size,rolls=[]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),queue=[...rolls],world={...heap.hostServices,nextRandom:()=>queue.shift()??0};
 const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name}.toy`);
 const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(size),kind,module);
 const data=()=>{const b=heap.bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 return{heap,world,actor,s:actor.execution,module,data,queue};
}

test('Red Boomerang and Hermit Crab construct their layouts, tables and fields',()=>{
 const b=construct('Red Boomerang','boom',0x3cd4);
 assert.equal(nativeAdoptionBallKind(b.s.field0),'boom');assert.equal(b.s.field0.rva,0x34c0);assert.equal(b.s.field3430.field0.rva,0x348c);
 assert.equal(nativeAdoptionBallHeadOffset(b.s.field0),0x3cc8);assert.equal(b.s.field3cc8.field0.rva,0x346c);
 for(const o of [0x365c,0x365d,0x365e,0x3660,0x366a])assert.equal(b.data().getUint8(o),1);
 assert.notEqual(b.s.field366c,5);assert.equal(b.data().getUint8(0x3c80),0);
 // Sprite_Crab 4974b0 makes one draw for the first wait.
 const c=construct('Hermit Crab','crab',0x3c8c,[4*2345]);
 assert.equal(nativeAdoptionBallKind(c.s.field0),'crab');assert.equal(c.s.field0.rva,0x249c);assert.equal(nativeAdoptionBallHeadOffset(c.s.field0),0x3c80);
 assert.equal(c.s.field3c68,2345%2000+300);assert.deepEqual([0x3c6c,0x3c6d,0x3c6e,0x3664].map(o=>c.data().getUint8(o)),[0,0,1,1]);
 assert.equal(c.queue.length,0);
});

test('InitToy rows: the boomerang (100012e0) and the crab (10001110)',()=>{
 const expected={'Red Boomerang':['boom',0x3cd4,[[2,34,0],[6,2,0],[7,12,0],[8,40,11],[9,75,11],[10,18,5],[19,55,11],[25,20,11],[26,35,11],[34,90,11]]],
  'Hermit Crab':['crab',0x3c8c,[[2,10,0],[6,0,0],[7,15,0],[8,15,11],[9,15,11],[10,28,5],[26,15,11],[36,75,0]]]};
 for(const [name,[kind,size,rows]] of Object.entries(expected)){
  const {world,actor,s}=construct(name,kind,size,[0]),rolls=[];let next=99;
  world.nextRandom=()=>{next=(next*1103515245+12345)&0x7fff;rolls.push(next);return next;};
  const api=createNativeAdoptionBallInitialization(world);api.invoke(actor,s.field0,0x2e4,0,0);assert.equal(rolls.length,0);
  api.invoke(actor,s.field0,0x2e4,1,0);let draw=0;
  for(const [index,base,divisor] of rows)assert.equal(property(actor,index),divisor?(rolls[draw++]>>2)%divisor+base:base,`${name} ${index}`);
  assert.equal(draw,rolls.length);
 }
 assert.equal(createNativeGoalTargetTypes({}).invoke(construct('Hermit Crab','crab',0x3c8c).actor,construct('Hermit Crab','crab',0x3c8c).s.field0,0x264),1);
});

test('Red Boomerang PlayFoleySound 10001a30 and the crab forwarding 100011e0',()=>{
 assert.equal(isNativeToyModuleEventSoundTable({module:{container:'Toyz/Red Boomerang.toy'}}),true);
 assert.equal(isNativeToyModuleEventSoundTable({module:{container:'Toyz/Hermit Crab.toy'}}),true);
 const run=(event,{rolls=[],type=0}={})=>{
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],frames=[],queue=[...rolls];
  const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x3cd4),'alpo'),table=Object.freeze({module:{container:'Toyz/Red Boomerang.toy'},rva:0x34c0});actor.execution.field0=table;
  const world={...heap.hostServices,global66a820:{field0:{address:0x7100}},getNativeAlpoEventSoundStackBytes:(_a,n)=>{const b=new Uint8Array(n);frames.push(b);events.push(['frame',n]);return b;},
   nextRandom:()=>{events.push(['rand']);return queue.shift()??0;},invokeNativeAlpoEventSoundAreaVirtual:()=>type};
  const invoke=(a,t,slot,...args)=>{if(slot===0x2a4){events.push(['sound',heap.bytes(args[0]).byteOffset-frames.at(-1).byteOffset,args[1]]);return args[0];}if(slot===0x34){args[0].field0=1;args[0].field4=2;return args[0];}events.push(['virtual',slot]);};
  createNativeToyModuleEventSound(world,invoke).handle(actor,table,event,-1);assert.equal(heap.stackDiagnostics().frames,0);return events;};
 assert.deepEqual(run(0,{rolls:[4*3]}),[['frame',0x6c],['rand'],['sound',8,1]]);
 assert.deepEqual(run(1,{type:3,rolls:[4*7]}),[['frame',0x6c],['virtual',0x2ac],['rand'],['sound',0x1c,5]]);
 assert.deepEqual(run(1,{type:2}),[['frame',0x6c],['virtual',0x2ac]]);
 assert.deepEqual(run(5,{rolls:[4]}),[['frame',0x6c],['rand'],['sound',0x58,13]]);
 assert.deepEqual(run(6,{rolls:[0]}),[['frame',0x6c],['rand'],['sound',0x30,6]]);
 assert.deepEqual(run(7,{rolls:[4]}),[['frame',0x6c],['rand'],['sound',0x44,9]]);
});

// Class bodies run for real; leaves are recorded.
function behavior(name,kind,size,{rolls=[],film={field90:0,field98:0},bounds=[100,100,140,120],cursor=[0,0]}={}){
 const f=construct(name,kind,size,kind==='crab'?[0]:[]),{world,actor,s}=f,events=[],queue=[...rolls];
 const api=createNativeToyClassOverrides(world,()=>{});
 const shell={field2ac:{field0:0,field4:0,field8:640,fieldc:480},field2f8:cursor[0],field2fc:cursor[1],field300:cursor[0],field304:cursor[1]};
 const area={field0:NATIVE_AREA_TABLES.root,field114:0};
 Object.assign(world,{getShlGlobals:()=>shell,global66a338:{cursor:true},global66a820:area,
  getNativeToyBoomerangStackBytes:(_a,n)=>new Uint8Array(n),getNativeSpriteCrabStackBytes:(_a,n)=>new Uint8Array(n),
  nextRandom:()=>{events.push(['rand']);return queue.shift()??0;},
  releaseNativeToy4ebb50:(_a,d,r)=>events.push(['release',d,r]),runNativeToyAlpoUpdate:()=>events.push(['alpo']),
  selectNativeToyFilmstrip4351a0:(_f,n)=>events.push(['select',n]),resetNativeToyFilmstrip435b00:(_f,v)=>events.push(['reset',v]),
  notifyNativeToyEvent4cefd0:(e,first,second)=>events.push(['notify',e,first===actor,second]),
  invokeNativeToyClassVirtual:(a,table,slot,...args)=>{
   if([0x164,0x170,0x174,0x2b8,0x218,0x19c,0x198,0x274].includes(slot)&&!(slot===0x198))return api.virtual(a,table,slot,...args);
   if(slot===0x28)return{field0:bounds[0],field4:bounds[1],field8:bounds[2],fieldc:bounds[3]};
   if(slot===0x34){args[0].field0=(bounds[0]+bounds[2])>>1;args[0].field4=(bounds[1]+bounds[3])>>1;return args[0];}
   if(slot===0x38){events.push(['draw',args[1],args[2]]);return args[0];}
   if(slot===0x21c)return null;
   if(slot===0x2c8){events.push(['polar',Number(args[0].toFixed(6)),Number(args[1].toFixed(6))]);return;}
   events.push(['virtual',slot,...args]);}});
 s.field3c24={field114:film};
 return{...f,api,events,shell,area};
}
test('Red Boomerang RunClicksDropped 10001790: a slow release drops, a resting one is thrown',()=>{
 const slow=behavior('Red Boomerang','boom',0x3cd4);slow.data().setFloat64(0x3bd0,10,true);
 assert.equal(isNativeToyClassOverride(slow.s.field0,0x19c),true);slow.api.virtual(slow.actor,slow.s.field0,0x19c,'D','R');
 assert.deepEqual(slow.events,[['release','D','R']]);assert.equal(slow.data().getUint8(0x3669),1);
 // Resting speed 30 and a 100-pixel mouse step: m = trunc((100 - 30)/25) + 1 = 3.
 const f=behavior('Red Boomerang','boom',0x3cd4,{rolls:[4]});f.data().setFloat64(0x3bd0,30,true);f.data().setFloat64(0x3bd8,0.5,true);
 f.shell.field300=60;f.shell.field304=80;f.s.field3c48={holder:true};
 f.api.virtual(f.actor,f.s.field0,0x19c,0,0);
 assert.deepEqual(f.events,[['rand'],['reset',0],['select','UsedB'],['virtual',0x2a8,6,-1],['notify',5,true,f.s.field3c48]]);
 assert.equal(f.s.field3c68,3);assert.equal(f.data().getFloat64(0x3c70,true),0.5);assert.equal(f.data().getFloat64(0x3bd0,true),23);
 assert.equal(f.data().getFloat64(0x3c78,true),9*1*0.01);assert.equal(f.data().getUint8(0x3669),0);
});
test('Red Boomerang Host RunUpdate 100013f0: turning, crossings, landing and the screen wrap',()=>{
 const f=behavior('Red Boomerang','boom',0x3cd4,{film:{field90:1,field98:0}});const d=f.data();
 d.setUint8(0x3669,0);d.setFloat64(0x3bd0,23,true);d.setFloat64(0x3bd8,0.45,true);d.setFloat64(0x3c78,0.1,true);d.setFloat64(0x3c70,0.6,true);f.s.field3c68=2;
 f.api.runUpdate(f.actor,'boom');
 // 0.55 then 0.65 crosses 0.6: the count drops to 1, foley 5 and event 5 with the cursor.
 assert.deepEqual(f.events,[['alpo'],['polar',23,0.55],['virtual',0x2a8,5,-1],['notify',5,true,f.world.global66a338],['virtual',0x1f8]]);
 assert.equal(f.s.field3c68,1);
 f.events.length=0;d.setFloat64(0x3bd8,0.45,true);f.api.runUpdate(f.actor,'boom');
 assert.equal(f.s.field3c68,0);assert.equal(d.getUint8(0x3c80),1);assert.deepEqual(f.events.map(e=>e[0]),['alpo','polar','notify','virtual']);
 // Landed and played out: DroppedA, RestingA, the resting speed and foley 1.
 const g=behavior('Red Boomerang','boom',0x3cd4);g.data().setUint8(0x3669,0);g.data().setUint8(0x3c80,1);g.data().setFloat64(0x3c70,3,true);g.api.runUpdate(g.actor,'boom');
 assert.deepEqual(g.events.filter(e=>e[0]==='select').map(e=>e[1]),['DroppedA','RestingA']);assert.equal(g.data().getFloat64(0x3bd0,true),30);
 // Flying, played out and far past the right edge: UsedB, foley 7, back past the left edge.
 const h=behavior('Red Boomerang','boom',0x3cd4,{bounds:[800,100,840,120]});h.data().setUint8(0x3669,0);h.data().setFloat64(0x3c70,3,true);h.api.runUpdate(h.actor,'boom');
 assert.deepEqual(h.events.slice(2),[['select','UsedB'],['virtual',0x2a8,7,-1],['draw',-20,110],['virtual',0x1f8]]);
 // At rest (+170): only the base update and +1f8.
 const held=behavior('Red Boomerang','boom',0x3cd4);held.data().setUint8(0x3669,1);held.api.runUpdate(held.actor,'boom');assert.deepEqual(held.events,[['alpo'],['virtual',0x1f8]]);
});
test('Red Boomerang SetUsed 10001960 in flight and at rest',()=>{
 const f=behavior('Red Boomerang','boom',0x3cd4);f.data().setUint8(0x3669,0);f.api.virtual(f.actor,f.s.field0,0x274,{});
 assert.deepEqual(f.events,[['reset',0],['select','DroppedA'],['select','RestingA'],['virtual',0x2a8,1,-1]]);assert.equal(f.data().getFloat64(0x3bd0,true),30);
 const g=behavior('Red Boomerang','boom',0x3cd4,{film:{field90:1,field98:0}});g.data().setUint8(0x3669,1);g.api.virtual(g.actor,g.s.field0,0x274,{});
 assert.deepEqual(g.events,[['virtual',0x2a8,1,-1]]);
});
test('Sprite_Crab RunUpdate 497890: resting, walking out, the cursor hides it, the gait and SetUsed',()=>{
 const f=behavior('Hermit Crab','crab',0x3c8c,{rolls:[4*50,1*4]});const d=f.data();f.s.field3c68=0;
 f.api.runUpdate(f.actor,'crab');
 assert.deepEqual(f.events,[['alpo'],['rand'],['rand'],['select','CrabA'],['virtual',0x1f8]]);
 assert.equal(f.s.field3c68,1050);assert.equal(d.getUint8(0x3c6c),1);assert.equal(d.getUint8(0x3667),0);assert.equal(d.getFloat64(0x3c78,true),0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 // Walking with the cursor on the crab: into its shell (300..2299 ticks), HideA, the tick ends.
 const g=behavior('Hermit Crab','crab',0x3c8c,{rolls:[4*7,0],cursor:[110,105]});g.data().setUint8(0x3c6c,1);g.s.field3c68=40;
 g.api.runUpdate(g.actor,'crab');
 assert.deepEqual(g.events,[['alpo'],['rand'],['rand'],['reset',0],['select','HideA'],['virtual',0x1f8]]);
 assert.equal(g.s.field3c68,307);assert.equal(g.data().getUint8(0x3c6c),0);assert.equal(g.data().getFloat64(0x3c78,true),Math.PI);
 // Walking, not slowing, strip still playing: speed 0.5 + 0.2, heading +0.1, a 2% draw to slow.
 const h=behavior('Hermit Crab','crab',0x3c8c,{rolls:[4*4,4*2,4*1],film:{field90:1,field98:0}});const hd=h.data();hd.setUint8(0x3c6c,1);hd.setUint8(0x3c6e,0);h.s.field3c68=40;hd.setFloat64(0x3c70,0.5,true);
 h.api.runUpdate(h.actor,'crab');
 assert.deepEqual(h.events,[['alpo'],['rand'],['rand'],['rand'],['polar',0.7,0.1],['virtual',0x1f8]]);
 assert.equal(h.s.field3c68,39);assert.equal(hd.getUint8(0x3c6e),1);
 // Resting and resting held: the wait counts down; a played-out strip makes it grabbable.
 const r=behavior('Hermit Crab','crab',0x3c8c);r.data().setUint8(0x3c6d,1);r.s.field3c68=5;r.api.runUpdate(r.actor,'crab');
 assert.equal(r.s.field3c68,4);assert.equal(r.data().getUint8(0x3c6d),0);assert.equal(r.data().getUint8(0x3667),1);
 // SetUsed 4975b0 on a walking crab hides it.
 const u=behavior('Hermit Crab','crab',0x3c8c,{rolls:[0,0]});u.data().setUint8(0x3c6c,1);u.api.virtual(u.actor,u.s.field0,0x274,{});
 assert.deepEqual(u.events,[['rand'],['rand'],['reset',0],['select','HideA']]);assert.equal(u.s.field3c68,300);
});
// The walking crab lists the Area's sprites with a Match (5a79b8) built in its own frame. The
// heap gives a table pointer back as the first object stored for that address, so another
// module's Match table may come back: the crab's own Match +0c must still answer. Here the Area
// holds a second crab (not a pet), so the walking crab takes its step.
test('Sprite_Crab RunUpdate 497890: the Area listing answers the Match by its address',()=>{
 const f=behavior('Hermit Crab','crab',0x3c8c,{rolls:[0,4*4,4*2,4*1],film:{field90:1,field98:0}});const d=f.data();
 d.setUint8(0x3c6c,1);d.setUint8(0x3c6e,0);f.s.field3c68=40;d.setFloat64(0x3c70,0.5,true);
 const other=createNativeAdoptionBallConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3c8c),'crab',f.module),early=f.world.allocateNativePetConstruction(4);f.events.length=0;
 f.heap.writePointer(early,0,Object.freeze({address:0x5a79b8}));
 const slots=f.world.allocateNativePetConstruction(4);f.heap.writePointer(slots,0,other);
 Object.assign(f.area,{field114:1,field110:slots,field10c:0,flag109:0});
 f.world.invokeNativeSceneCandidateActorVirtual=(_a,_t,slot)=>slot===0x68?0:assert.fail(`slot ${slot}`);
 f.api.runUpdate(f.actor,'crab');
 assert.deepEqual(f.events,[['alpo'],['rand'],['rand'],['rand'],['polar',0.7,0.1],['virtual',0x1f8]]);
 assert.equal(d.getUint8(0x3c6c),1,'a sprite that is not a pet leaves it walking');
});
// The walking crab's frame slot 0x24 holds the Match (a table pointer) and, later in the same
// tick, the crab's centre point. A crab partly past the left edge has a negative centre; the
// original stores it in the same stack bytes, so the step must not fault.
test('Sprite_Crab RunUpdate 497890: a walking crab past the left edge takes its step',()=>{
 const f=behavior('Hermit Crab','crab',0x3c8c,{rolls:[4*4,4*2,4*1],film:{field90:1,field98:0},bounds:[-50,100,10,120]});const d=f.data();
 d.setUint8(0x3c6c,1);d.setUint8(0x3c6e,0);f.s.field3c68=40;d.setFloat64(0x3c70,0.5,true);
 f.api.runUpdate(f.actor,'crab');
 assert.deepEqual(f.events,[['alpo'],['rand'],['rand'],['rand'],['polar',0.7,0.1],['virtual',0x1f8]]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
 // Wholly off the left edge it heads for the screen centre from its negative draw point.
 const g=behavior('Hermit Crab','crab',0x3c8c,{rolls:[4*4,4*2,4*1],film:{field90:1,field98:0},bounds:[-90,100,-50,120]});const gd=g.data();
 gd.setUint8(0x3c6c,1);gd.setUint8(0x3c6e,0);g.s.field3c68=40;gd.setFloat64(0x3c70,0.5,true);
 g.api.runUpdate(g.actor,'crab');
 assert.deepEqual(g.events.slice(-2),[['polar',0.7,Number(Math.atan2(240-110,320+70).toFixed(6))],['virtual',0x1f8]]);
});
