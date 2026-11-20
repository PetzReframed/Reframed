// Outdoor-scene speed pass (2026-11-01). The Back Yard, Beach, Snow Scene,
// South Seas and the Adoption Center hold the 320 weather particles, so every
// per-sprite path of an update runs about four times as often as in the
// Family Room. Each changed module is compared with its copy from before the
// pass (tests/*-outdoor-reference.js) on twin heaps built from the same seed:
// results, failures, callback logs and every allocation's bytes (pointer
// tokens included) must match.
//  - scene order (4c1ce0): pureOrder stops after a pass without a swap and
//    checks a frozen table's descriptors once;
//  - AfterDraw region retirement (48d000): reused plain records and one
//    DataView per byte array;
//  - AdvanceToNextBallState: the comparison's DWORD eligibility serves the
//    copy, which moves the bytes at once;
//  - world actor drawing (48f780): reused state, dirty and region records;
//  - pet history phase: the rectangle with prototype getters;
//  - Alpo physics: rectangle entries and the +27c speed view across instances;
//  - scene order: pointer slots read and written through the heap's slots,
//    and a disabled Host's temporary vector stored without record projections;
//  - Alpo input (4a7070) and the weather particle update: projections made
//    only on the paths that use them;
//  - the weather Host kind without lookup rows.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,nativePlainHeapRecord,tryCopyNativeHeapRecordDwords,tryEqualNativeHeapRecordDwords} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {createNativeWorldSceneOrder as NEW_ORDER} from '../../web/petz/native-world-scene-order.js';
import {createNativeWorldSceneOrder as OLD_ORDER} from './native-world-scene-order-outdoor-reference.js';
import {createNativePetDrawing as NEW_DRAWING} from '../../web/petz/native-pet-drawing.js';
import {createNativePetDrawing as OLD_DRAWING} from './native-pet-drawing-outdoor-reference.js';
import {createNativeFrameReference as NEW_FRAMES} from '../../web/petz/native-frame-reference.js';
import {createNativeFrameReference as OLD_FRAMES} from './native-frame-reference-outdoor-reference.js';
import {createNativeWorldFrameActorDrawing as NEW_ACTOR_DRAWING} from '../../web/petz/native-world-frame-actor-drawing.js';
import {createNativeWorldFrameActorDrawing as OLD_ACTOR_DRAWING} from './native-world-frame-actor-drawing-outdoor-reference.js';
import {createNativePetUpdatePhases as NEW_PHASES} from '../../web/petz/native-pet-update-phases.js';
import {createNativePetUpdatePhases as OLD_PHASES} from './native-pet-update-phases-outdoor-reference.js';
import {createNativeAlpoPhysics as NEW_PHYSICS} from '../../web/petz/native-alpo-physics.js';
import {createNativeAlpoPhysics as OLD_PHYSICS} from './native-alpo-physics-outdoor-reference.js';
import {nativeWeatherUpdateHostKind,createNativeWeatherUpdate as NEW_WEATHER} from '../../web/petz/native-weather-update.js';
import {createNativeWeatherUpdate as OLD_WEATHER} from './native-weather-update-outdoor-reference.js';
import {createNativeAlpoUpdatePhases as NEW_INPUT} from '../../web/petz/native-alpo-update-phases.js';
import {createNativeAlpoUpdatePhases as OLD_INPUT} from './native-alpo-update-phases-outdoor-reference.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {NATIVE_WEATHER_SPRITE_TABLES} from '../../web/petz/native-weather-sprite-construction.js';

function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const fnv=b=>{let h=0x811c9dc5;for(let i=0;i<b.length;i++)h=Math.imul(h^b[i],16777619);return (h>>>0).toString(16)+':'+b.length;};
const outcome=fn=>{try{return {value:fn()};}catch(error){return {error:String(error?.message??error)};}};
const key=o=>`field${o.toString(16)}`;
// A heap whose allocations are all kept for the final byte comparison; with
// shared=true they are carved from one buffer, as a browser heap may be.
function heap(seed,shared=false){
 const random=rng(seed),allocations=[];let buffer=shared?new ArrayBuffer(1<<22):null,offset=0;
 const allocateBytes=n=>{let b;if(shared){b=new Uint8Array(buffer,offset,n);offset+=(n+7)&~7;}else b=new Uint8Array(n);for(let i=0;i<n;i++)b[i]=(random()*256)|0;allocations.push(b);return b;};
 const memory=createNativeRuntimeMemory({allocateBytes}),world={...memory.hostServices};
 const allocate=n=>{const v=world.allocateNativePetConstruction(n);memory.bytes(v).fill(0);return v;};
 const stack=n=>{const b=new Uint8Array(n).fill(0x9c);allocations.push(b);return b;};
 return {memory,world,allocate,stack,random,dump:()=>allocations.map(fnv)};
}

// ---- scene order ----
// A frozen table with an accessor keeps the live comparisons; its address reads are counted.
let getterReads=0;const PET_TABLE=Object.freeze({address:0x5b7e28}),GETTER_TABLE=Object.freeze({get address(){getterReads++;return 0x5b7e28;}});
function sortRun(create,seed,knownArea=false){
 const h=heap(seed),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1));
 world.getNativeWorldSceneOrderScratch=n=>h.stack(n);
 const scenes=[];
 function scene(actors){const raw=allocate(0x224),v=createNativeHeapRecordViews(memory,raw);v.pointers.add(0);v.pointers.add(0x110);const s=v.record(0,0x224);s.field0=NATIVE_AREA_TABLES.root;s.flag8=1;s.field114=actors.length;s.field118=actors.length;s.field110=allocate(actors.length*4);actors.forEach((a,i)=>{memory.writePointer(s.field110,i*4,a);if(a)a.execution.field3b64=s;});scenes.push(s);return s;}
 const n=int(0,40),sorted=random()<0.4,table=random()<0.15?GETTER_TABLE:PET_TABLE;let bottom=int(-50,50);
 const actors=Array.from({length:n},()=>{const a=createNativeActorStorage(memory,allocate(0x4be4),'pet'),s=a.execution;s.field0=table;
  bottom=sorted?bottom+int(0,30):int(-60,200);const left=int(-40,600);s.field140=left;s.field144=bottom-int(0,60);s.field148=left+int(0,80);s.field14c=bottom;
  s.field3b6c=random()<0.1?[-2147483648,2147483647,-30000][int(0,2)]:sorted?0:int(-20,20);s.flag3b78=random()<0.2?1:0;s.field3c10=random()<(knownArea?0.3:0.05)?[0,3][int(0,1)]:[1,2][int(0,1)];if(knownArea)s.field3c0c=int(-40,20);return a;});
 for(const a of actors)if(random()<0.05){a.execution.field3b88=actors[int(0,n-1)];a.execution.field3b8c=int(0,3);}
 const room=scene(actors);world.global66a820=room;
 // A child Host with its own children, sorted recursively.
 if(n>3&&random()<0.5){const kids=actors.slice(0,2).map(()=>{const a=createNativeActorStorage(memory,allocate(0x4be4),'pet'),s=a.execution;s.field0=PET_TABLE;s.field140=int(0,50);s.field144=0;s.field148=60;s.field14c=int(1,90);s.field3c10=1;return a;});const host=actors[n-1].execution.field3430;host.flag8=1;host.flag109=0;host.field114=2;host.field118=2;host.field110=allocate(8);kids.forEach((k,i)=>memory.writePointer(host.field110,i*4,k));}
 world.invokeNativeWorldSceneOrderVirtual=undefined;delete world.invokeNativeWorldSceneOrderVirtual;
 let groundCalls=0;if(!knownArea&&actors.some(a=>[0,3].includes(a.execution.field3c10))){room.field0=Object.freeze({address:0x234567});world.invokeNativeWorldSceneOrderVirtual=(_s,_t,slot,l,r)=>{groundCalls++;return ((l*7+r)&31)-8;};}
 const order=create(world),log=[];
 for(let pass=0;pass<3;pass++){const force=[0,1,true,false][int(0,3)];log.push(outcome(()=>{order.sort(room,force);return memory.pointerWords(room.field110).slice(0,room.field114).map(a=>actors.indexOf(a));}));
  if(n)actors[int(0,n-1)].execution.field14c+=int(-30,30);}
 log.push(actors.map(a=>[a.execution.field3b74,a.execution.flag3b78]),groundCalls,memory.stackDiagnostics(),memory.diagnostics(),getterReads);getterReads=0;
 return {log,bytes:h.dump()};
}
test('scene order: the pure bubble schedule and table check equal the former ones',()=>{
 for(let seed=1;seed<=160;seed++)assert.deepStrictEqual(sortRun(NEW_ORDER,seed),sortRun(OLD_ORDER,seed),'seed '+seed);
});
// Fast weather pass: sprites in the air or landing (modes 0/3) in an Area whose
// +c0 the port answers (here the base Area: horizon 0, offset -+3c0c when positive)
// take the pure schedule with the ground offset read once per row.
test('scene order: airborne sprites in a known Area keep the former order',()=>{
 for(let seed=1;seed<=160;seed++)assert.deepStrictEqual(sortRun(NEW_ORDER,seed,true),sortRun(OLD_ORDER,seed,true),'seed '+seed);
});

// ---- AfterDraw region retirement ----
function afterDrawRun(create,seed,shared){
 const h=heap(seed,shared),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1));
 const actors=Array.from({length:3},()=>{const raw=allocate(0x1d0),v=createNativeHeapRecordViews(memory,raw);for(const o of [0x160,0x16c,0x18c,0x190,0x194,0x1a0,0x1c0,0x1c4])v.pointers.add(o);return {raw,s:v.record(0,0x1c8)};});
 function fill({s}){const rects=int(0,6),areas=int(0,6);s.field160=allocate(Math.max(1,rects)*16);s.field164=rects;s.field16c=allocate(Math.max(1,areas)*4);s.field170=areas;
  const r=memory.bytes(s.field160),a=memory.bytes(s.field16c);for(let i=0;i<r.length;i++)r[i]=int(0,255);for(let i=0;i<a.length;i++)a[i]=int(0,255);
  for(const o of [0x140,0x144,0x148,0x14c,0x178,0x17c,0x180,0x184,0x188])s[key(o)]=int(-1000,1000);s.flag137=1;s.flag13c=1;}
 for(const a of actors){fill(a);const cap=int(0,4);a.s.field194=allocate(Math.max(1,cap)*16);a.s.field198=int(0,cap);a.s.field19c=cap;a.s.field1a0=allocate(Math.max(1,cap)*4);a.s.field1a4=int(0,cap);a.s.field1a8=cap;a.s.field18c=null;a.s.field190=null;}
 const drawing=create(world),log=[];
 for(let step=0;step<12;step++){const a=actors[int(0,2)];
  if(random()<0.3)fill(a);
  // Breakers for a reused record: an own field, or a pointer stored into a scalar slot of the cached projection.
  if(random()<0.1){const rec=nativePlainHeapRecord(memory,a.raw,0,0x1c8,[0x160,0x16c,0x18c,0x190,0x194,0x1a0,0x1c0,0x1c4]);Object.defineProperty(rec,'field150',{configurable:true,enumerable:true,writable:true,value:7});}
  if(random()<0.1){const rec=nativePlainHeapRecord(memory,a.raw,0x194,12,[0]);rec.field4=null;rec.field4=int(0,3);}
  log.push(outcome(()=>drawing.afterDrawRegions(a.raw)),memory.diagnostics());
 }
 return {log,bytes:h.dump()};
}
test('AfterDraw region retirement equals the former projections',()=>{
 for(let seed=1;seed<=200;seed++)for(const shared of [false,true])assert.deepStrictEqual(afterDrawRun(NEW_DRAWING,seed,shared),afterDrawRun(OLD_DRAWING,seed,shared),`seed ${seed} shared ${shared}`);
});

// ---- AdvanceToNextBallState ----
function advanceRun(create,seed,mode){
 const h=heap(seed,mode==='shared'),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1));
 const raw=allocate(0x3400),v=createNativeHeapRecordViews(memory,raw),execution=v.record(0,0x3400),actor={execution};
 for(const o of [0x3168,0x329c])v.pointers.add(o);
 const list=()=>{const l=createNativeHeapRecordViews(memory,allocate(0x1c)).record(0,0x1c);l.field0=null;l.field4=0;l.field8=0;l.fieldc={field0:{},field4:null,field8:null,fieldc:null};l.fieldc.field4=l.fieldc;l.fieldc.field8=l.fieldc;return l;};
 execution.field3168=list();execution.field329c=list();
 const d=new DataView(raw.buffer,raw.byteOffset,raw.length);for(let i=0;i<0x134;i+=4)if(i!==0xe4){const x=random()<0.5?(random()*2**32)|0:int(-3,3);d.setInt32(0x3084+i,x,true);d.setInt32(0x31b8+i,random()<0.2?(random()*2**32)|0:x,true);}
 let reads=0;
 if(mode==='decorated'){const o=[0x3084,0x31b8][int(0,1)]+4*int(0,56);Object.defineProperty(execution,key(o),{configurable:true,get(){reads++;return 5;},set(){}});}
 if(mode==='pointer')v.pointers.add([0x3084,0x31b8][int(0,1)]+4*int(0,56));
 const frames=create(actor,world),log=[];
 for(let step=0;step<6;step++){
  if(random()<0.5){const i=int(0,75);d.setInt32(0x31b8+4*(i<57?i:i+1),int(-9,9),true);}
  if(mode==='suffix'&&random()<0.5)d.setInt32(0x31b8+232+4*int(0,18),int(-9,9),true);
  log.push(outcome(()=>{frames.advanceToNextBallState(random()<0.5);return execution.flag2d48;}));
 }
 log.push(reads,memory.stackDiagnostics(),memory.diagnostics());
 return {log,bytes:h.dump()};
}
test('AdvanceToNextBallState equals the former comparison and copy',()=>{
 const flags={};
 for(const mode of ['plain','shared','decorated','pointer','suffix'])for(let seed=1;seed<=80;seed++){
  const a=advanceRun((x,w)=>NEW_FRAMES(x,w),seed,mode),b=advanceRun((x,w)=>OLD_FRAMES(x,w),seed,mode);
  assert.deepStrictEqual(a,b,`${mode} ${seed}`);for(const o of a.log.slice(0,6))flags[`${mode}:${o.value}`]=(flags[`${mode}:${o.value}`]??0)+1;
 }
 assert.ok(flags['plain:0']>20&&flags['plain:1']>20&&flags['shared:0']>20,JSON.stringify(flags));
});
test('DWORD copy moves the same bytes as the former DWORD loop',()=>{
 const reference=(dst,doff,src,soff,count)=>{for(let i=0;i<count;i++)dst[key(doff+i*4)]=src[key(soff+i*4)];};
 for(let seed=1;seed<=300;seed++)for(const shared of [false,true]){
  const runs=[];for(const fast of [true,false]){const h=heap(seed,shared),{memory,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1));
   const a=allocate(256),b=random()<0.5?a:allocate(256),ra=createNativeHeapRecordViews(memory,a).record(0,256),rb=b===a?ra:createNativeHeapRecordViews(memory,b).record(0,256);
   for(const r of [ra,rb])for(let i=0;i<256;i+=4)r[key(i)]=(random()*2**32)|0;
   const count=int(1,20),so=4*int(0,63-count),dof=4*int(0,63-count);
   const result=fast?outcome(()=>tryCopyNativeHeapRecordDwords(rb,dof,ra,so,count)):null;
   if(!fast||result.value===false)reference(rb,dof,ra,so,count);
   runs.push({bytes:h.dump(),equal:tryEqualNativeHeapRecordDwords(rb,dof,ra,so,count)});}
  assert.deepStrictEqual(runs[0].bytes,runs[1].bytes,`seed ${seed} shared ${shared}`);
 }
});

// ---- world actor drawing ----
function actorDrawRun(create,seed){
 const h=heap(seed),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1)),log=[];
 world.getNativeFrameActorDrawingStackBytes=n=>h.stack(n);
 world.invokeNativeFramePublicationVirtual=(receiver,table,slot,...args)=>{log.push([slot,table?.address??null,...args.map(x=>x&&typeof x==='object'&&'field0' in x?[x.field0,x.field4,x.field8,x.fieldc]:x===null?null:typeof x)]);if(slot===0x50)receiver.execution.flag137=0;};
 const actors=Array.from({length:4},()=>createNativeActorStorage(memory,allocate(0x3c84),'alpo'));
 for(const a of actors){const s=a.execution;s.field0=Object.freeze({address:0x5bcc40+int(0,3)});}
 const region=()=>{const raw=allocate(0x34),v=createNativeHeapRecordViews(memory,raw);for(const o of [0,0xc,0x2c])v.pointers.add(o);const r=v.record(0,0x34);const n=int(0,5);r.field0=allocate(Math.max(1,n)*16);r.field4=n;r.field2c=null;
  const b=createNativeHeapRecordViews(memory,r.field0).record(0,Math.max(1,n)*16);for(let i=0;i<n;i++){const l=int(-50,600),t=int(-50,400);b[key(i*16)]=l;b[key(i*16+4)]=t;b[key(i*16+8)]=l+int(-5,200);b[key(i*16+12)]=t+int(-5,200);}return r;};
 const regions=[region(),region()],drawing=create(world),destination={};
 for(let step=0;step<16;step++){const a=actors[int(0,3)],s=a.execution;
  if(random()<0.6){const l=int(-60,600),t=int(-60,400),e=random()<0.25;s.field140=e?0:l;s.field144=e?0:t;s.field148=e?0:l+int(0,120);s.field14c=e?0:t+int(0,120);}
  if(random()<0.4){const l=int(-60,600),t=int(-60,400),e=random()<0.4;s.field17c=e?0:l;s.field180=e?0:t;s.field184=e?0:l+int(0,60);s.field188=e?0:t+int(0,60);}
  s.flag13c=random()<0.2?1:0;s.field138=random()<0.2?1:0;
  if(random()<0.15)regions[int(0,1)].field4=int(0,3);
  if(random()<0.08){const rec=nativePlainHeapRecord(memory,a,0x17c,16);Object.defineProperty(rec,'field180',{configurable:true,enumerable:true,writable:true,value:3});}
  log.push(outcome(()=>drawing.draw(null,a,destination,regions[int(0,1)])));
 }
 log.push(memory.stackDiagnostics(),memory.diagnostics());
 return {log,bytes:h.dump()};
}
test('world actor drawing equals the former projections',()=>{
 for(let seed=1;seed<=200;seed++)assert.deepStrictEqual(actorDrawRun(NEW_ACTOR_DRAWING,seed),actorDrawRun(OLD_ACTOR_DRAWING,seed),'seed '+seed);
});

// ---- pet history phase ----
function historyRun(create,seed){
 const h=heap(seed),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1)),log=[];
 world.allocatePetUpdateRectHistory=(_actor,n)=>allocate(n);world.freePetUpdateRectHistory=(_actor,p)=>world.freeNativePetConstruction(p);
 const actor=createNativeActorStorage(memory,allocate(0x3c84),'alpo'),s=actor.execution;
 const cap=int(0,9);s.field3ba0=allocate(Math.max(1,cap)*16);s.field3ba4=int(0,cap);s.field3ba8=cap;
 if(random()<0.1){let n=0;Object.defineProperty(s,'field148',{configurable:true,get(){n++;return n%3?7:1.5;},set(){}});}
 const phases=create(actor,world,(receiver,slot)=>log.push(['phase',slot,receiver===s.field3430]));
 for(let step=0;step<10;step++){for(const o of [0x140,0x144,0x14c])s[key(o)]=int(-500,500);if(!Object.getOwnPropertyDescriptor(s,'field148'))s.field148=int(-500,500);
  log.push(outcome(()=>{phases.runHistoryPhase();return [s.field3ba4,s.field3ba8,s.flag3666,s.flag3690,s.flag3b9c];}));}
 return {log,bytes:h.dump()};
}
test('pet history phase equals the former rectangle',()=>{
 for(let seed=1;seed<=200;seed++)assert.deepStrictEqual(historyRun(NEW_PHASES,seed),historyRun(OLD_PHASES,seed),'seed '+seed);
});

// ---- Alpo physics rectangles and speed ----
function physicsRun(create,seed){
 const h=heap(seed,seed%2===1),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1)),log=[];
 const actors=Array.from({length:5},(_,i)=>{const a=createNativeActorStorage(memory,allocate(0x3c84),'alpo');a.execution.field0=i%2?NATIVE_WEATHER_PARTICLE_TABLES.rain.root:NATIVE_WEATHER_PARTICLE_TABLES.snow.root;return a;});
 for(let step=0;step<30;step++){const physics=create(world);
  for(let k=int(1,6);k>0;k--){const a=actors[int(0,4)],s=a.execution,slot=[0x28,0x30,0x27c][int(0,2)];
   if(random()<0.3){for(const o of [0x140,0x144,0x148,0x14c])s[key(o)]=int(-900,900);const b=memory.bytes(a);new DataView(b.buffer,b.byteOffset,b.length).setFloat64(0x3bd0,random()*8-2,true);}
   const r=outcome(()=>{const v=physics.invoke(a,s.field0,slot);return typeof v==='number'?v:[v.field0,v.field4,v.field8,v.fieldc];});log.push(r);
   if(slot!==0x27c&&random()<0.15){const v=physics.invoke(a,s.field0,0x28);if(random()<0.5)v.field8=int(-9,9);else{v.field4=null;v.field4=int(0,9);}}
  }}
 return {log,bytes:h.dump()};
}
test('Alpo physics rectangles and speed equal the former per-instance entries',()=>{
 for(let seed=1;seed<=150;seed++)assert.deepStrictEqual(physicsRun(NEW_PHYSICS,seed),physicsRun(OLD_PHYSICS,seed),'seed '+seed);
});

test('weather Host kind equals the former lookup rows',()=>{
 const former=t=>['rain','snow'].map(k=>[NATIVE_WEATHER_PARTICLE_TABLES[k].host,'particle']).concat(['rain','snow'].map(k=>[NATIVE_WEATHER_SPRITE_TABLES[k].host,'maker'])).find(([table])=>table===t)?.[1]??null;
 const tables=[...['rain','snow','base'].flatMap(k=>Object.values(NATIVE_WEATHER_PARTICLE_TABLES[k]??{})),...['rain','snow'].flatMap(k=>Object.values(NATIVE_WEATHER_SPRITE_TABLES[k])),{address:NATIVE_WEATHER_PARTICLE_TABLES.rain.host.address},null,undefined,0,{}];
 let found=0;for(const t of tables){assert.equal(nativeWeatherUpdateHostKind(t),former(t));if(former(t))found++;}
 assert.equal(found,4);
});

// ---- Alpo input phase ----
function inputRun(create,seed){
 const h=heap(seed),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1)),events=[];
 const actor=createNativeActorStorage(memory,allocate(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b5510};s.field3c38=null;s.field3c58=null;s.flag3667=0;
 for(const offset of [0x3c3c,0x3c4c])constructNativeSpriteReference(s[`field${offset.toString(16)}`]);
 const head={};head.field4=head;head.field8=head;world.resolveReferenceLinkHead=()=>head;
 const kind=int(0,5),cursor={field130:{field4:0}},rectRaw=allocate(16),rect=createNativeHeapRecordViews(memory,rectRaw).record(0,16);
 Object.assign(rect,{field0:int(0,20),field4:int(0,20),field8:int(20,60),fieldc:int(20,60)});
 const mouse={field2f8:int(0,70),field2fc:int(0,70),flag2d0:int(0,1),flag2d1:0,flag2da:int(0,1),flag2db:0,field300:int(0,9),field304:int(0,9),field514:0};
 world.getShlGlobals=()=>mouse;world.global66a088={fieldc:null};world.global66a098={fieldc:null};world.global66a338=kind===3?cursor:{};world.global663238={};world.global66a820=null;
 world.setNativeAlpoInputCursor=(_m,id)=>events.push(['cursor',id]);world.resetNativeAlpoInputCursor=()=>events.push(['reset']);
 if(kind===1){const target={field130:{field4:0}};s.field3c58=target;}
 if(kind>=2)s.flag3667=1;
 if(kind===3){s.field3c38=cursor;s.field3b64={field114:0,field10c:3};}
 if(kind===5&&random()<0.5){let n=0;const allocateNative=world.allocateNativePetConstruction;world.allocateNativePetConstruction=size=>++n===1?null:allocateNative(size);world.getRawMemoryErrorState=()=>({});world.reportRawMemoryDiagnostic=(...a)=>events.push(['diag',...a]);}
 const b=memory.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length);
 world.invokeNativeAlpoInputVirtual=(owner,table,slot,...args)=>{events.push([slot,args.map(x=>x&&typeof x==='object'?('field0' in x?[x.field0,x.field4,x.field8,x.fieldc]:'object'):x)]);
  if(kind===4&&slot===0x1d0&&random()<0.5)throw Object.assign(Error('child'),random()<0.5?{nativeCode:9}:{});
  if(slot===0x21c)return kind===3?cursor:null;
  if(slot===0x28||slot===0x228)return rect;
  if(slot===0x298){d.setFloat64(0x3bd0,random()*40,true);return;}
  if(slot===0x1d0||slot===0x1d4)return int(0,1);
  if(slot===0x18c)return 0;if(slot===0x180)return 2;
 };
 world.enumerateNativeAlpoInputDropTargets=(scene,vector,predicate,flags)=>{events.push(['drop',flags,predicate.fieldc,vector.field4]);};
 const api=create(actor,world,(host,slot)=>{events.push(['base',slot,host===s.field3430]);});
 const result=outcome(()=>api.runInputPhase());
 return {result,events,stack:memory.stackDiagnostics(),diag:memory.diagnostics(),bytes:h.dump()};
}
test('Alpo input phase equals the former projections',()=>{
 for(let seed=1;seed<=300;seed++)assert.deepStrictEqual(inputRun(NEW_INPUT,seed),inputRun(OLD_INPUT,seed),'seed '+seed);
});

// ---- weather particle update ----
function particleRun(create,seed){
 const h=heap(seed),{memory,world,allocate,random}=h,int=(a,b)=>a+Math.floor(random()*(b-a+1)),events=[];
 const raw0=allocate(0x3c84),actor=createNativeActorStorage(memory,raw0,'alpo'),s=actor.execution;s.field0=NATIVE_WEATHER_PARTICLE_TABLES.rain.root;
 // The particle tail +3c60..+3c77 as Rain/Snow construction (4f03c0) exposes it.
 const tail=createNativeHeapRecordViews(memory,raw0).record(0x3c60,24);
 for(let o=0x3c60;o<0x3c78;o+=4){const k=key(o-0x3c60);Object.defineProperty(s,key(o),{configurable:true,get:()=>tail[k],set:x=>{tail[k]=x;}});}
 for(const o of [0x3c74,0x3c75]){const k=`flag${(o-0x3c60).toString(16)}`;Object.defineProperty(s,`flag${o.toString(16)}`,{configurable:true,get:()=>tail[k],set:x=>{tail[k]=x;}});}
 world.runNativeWeatherAlpoUpdate=a=>{events.push(['base',a===actor]);if(random()<0.1)throw Object.assign(Error('base'),{nativeCode:3});};
 world.nextRandom=()=>int(0,32767);world.invokeUnknownNativeWeatherUpdateVirtual=(a,t,slot,...args)=>{events.push(['virtual',slot,args.map(x=>x&&typeof x==='object'?[x.field0,x.field4]:x)]);};
 const update=create(world,()=>{});const log=[];
 for(let step=0;step<4;step++){
  const raw=memory.bytes(actor),d=new DataView(raw.buffer,raw.byteOffset,raw.length);
  // Inactive particles (+3c75 clear) return after the base update; falling ones are checked up to their first virtual.
  s.flag3c75=random()<0.3?1:0;s.field3c70=int(0,40);s.field3c68=int(0,40);s.field3c60=int(1,4);s.field3c6c=int(-5,5);
  log.push(outcome(()=>update.runParticle(actor)),memory.stackDiagnostics(),memory.diagnostics());
 }
 return {log,events,bytes:h.dump()};
}
test('weather particle update equals the former projection order',()=>{
 for(let seed=1;seed<=200;seed++)assert.deepStrictEqual(particleRun(NEW_WEATHER,seed),particleRun(OLD_WEATHER,seed),'seed '+seed);
});
