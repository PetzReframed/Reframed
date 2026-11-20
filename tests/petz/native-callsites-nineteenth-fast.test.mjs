// Nineteenth speed pass, call sites: record fields read and written by their
// spelled names instead of computed names (the same properties, in the same
// order), pointer-vector slots read through the heap's pointer slots instead
// of the pointerWords accessor array, and one DataView per predicate byte
// view. Each changed module is run against its copy from before the pass
// (tests/*-nineteenth-reference.js) on twin heaps built from the same seed:
// results, failures, callback logs and every allocation's bytes must match.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimePointerSlots} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFramePointVirtuals as NEW_POINTS} from '../../web/petz/native-frame-point-virtuals.js';
import {createNativeFramePointVirtuals as OLD_POINTS} from './native-frame-point-virtuals-nineteenth-reference.js';
import {createNativeSceneCandidateQuery as NEW_QUERY} from '../../web/petz/native-scene-candidate-query.js';
import {createNativeSceneCandidateQuery as OLD_QUERY} from './native-scene-candidate-query-nineteenth-reference.js';
import {createNativeAlpoPhysics as NEW_PHYSICS} from '../../web/petz/native-alpo-physics.js';
import {createNativeAlpoPhysics as OLD_PHYSICS} from './native-alpo-physics-nineteenth-reference.js';
import {NATIVE_WEATHER_PARTICLE_TABLES} from '../../web/petz/native-weather-particles.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';

function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/2**32;};}
const fnv=b=>{let h=0x811c9dc5;for(let i=0;i<b.length;i++)h=Math.imul(h^b[i],16777619);return (h>>>0).toString(16)+':'+b.length;};
const outcome=fn=>{try{return {value:fn()};}catch(error){return {error:String(error?.message??error)};}};
function heap(seed){
 const random=rng(seed),allocations=[];
 const allocateBytes=n=>{const b=new Uint8Array(n);for(let i=0;i<n;i++)b[i]=(random()*256)|0;allocations.push(b);return b;};
 const memory=createNativeRuntimeMemory({allocateBytes}),world={...memory.hostServices};
 const allocate=n=>{const v=world.allocateNativePetConstruction(n);memory.bytes(v).fill(0);return v;};
 return {memory,world,allocate,random,int:(a,b)=>a+Math.floor(random()*(b-a+1)),dump:()=>allocations.map(fnv)};
}

test('pointer slots read what the pointerWords accessor array reads',()=>{
 let reads=0;
 for(let seed=1;seed<=300;seed++){
  const {memory,allocate,random,int}=heap(seed),objects=[{address:0x401000},Object.freeze({address:0x5b7e28}),{plain:1}];
  const vectors=Array.from({length:4},()=>allocate(4*int(1,12)+(random()<0.2?2:0)));
  for(const v of vectors)for(let i=0;i+4<=v.length;i+=4){const r=random();if(r<0.6)memory.writePointer(v,i,r<0.2?null:random()<0.5?objects[int(0,2)]:vectors[int(0,3)]);}
  if(random()<0.3)memory.hostServices.freeNativePetConstruction(vectors[0]);
  for(const v of vectors){const slots=nativeRuntimePointerSlots(v);
   if(slots===null)continue;
   const words=memory.pointerWords(v);assert.equal(slots.count,words.length);
   for(let i=0;i<slots.count;i++){assert.deepStrictEqual(outcome(()=>slots.read(i*4)),outcome(()=>words[i]),`seed ${seed}`);reads++;}}
 }
 assert.ok(reads>2000,String(reads));
});

// Frame point +28: the live RECT view's edges.
function pointsRun(create,seed){
 const h=heap(seed),{memory,allocate,random,int}=h,log=[];
 const actors=Array.from({length:3},()=>createNativeActorStorage(memory,allocate(0x3c84),'alpo'));
 for(const a of actors)a.execution.field0=NATIVE_MOUSE_SPRITE_TABLES.root;
 const points=create(h.world),freed=new Set();
 for(let step=0;step<20;step++){const a=actors[int(0,2)],got=outcome(()=>points.invoke(a,a.execution.field0,0x28));
  if(got.error){log.push(got);continue;}const rect=got.value;
  log.push(Reflect.ownKeys(rect),Object.entries(Object.getOwnPropertyDescriptors(rect)).map(([k,d])=>[k,d.enumerable,d.configurable,typeof d.get,typeof d.set]));
  const edge=['left','top','right','bottom'][int(0,3)];
  if(random()<0.5)log.push(outcome(()=>{rect[edge]=int(-500,500);return [a.execution.field140,a.execution.field144,a.execution.field148,a.execution.field14c];}));
  else log.push(outcome(()=>[rect.left,rect.top,rect.right,rect.bottom]));
  if(random()<0.1&&!freed.has(a)){freed.add(a);memory.hostServices.freeNativePetConstruction(memory.owner(a));}}
 return {log,bytes:h.dump()};
}
test('frame point +28 rectangles equal the former computed-name accessors',()=>{
 for(let seed=1;seed<=200;seed++)assert.deepStrictEqual(pointsRun(NEW_POINTS,seed),pointsRun(OLD_POINTS,seed),'seed '+seed);
});

// Scene candidate queries (4c0c90 policies) with heap predicate records.
function queryRun(create,seed){
 const h=heap(seed),{memory,world,allocate,random,int}=h,log=[];
 const tables=[NATIVE_WEATHER_PARTICLE_TABLES.rain.root,NATIVE_WEATHER_PARTICLE_TABLES.snow.root,Object.freeze({address:0x5b7e28}),NATIVE_MOUSE_SPRITE_TABLES.root,Object.freeze({address:0x5b5510}),Object.freeze({address:0x123456})];
 const host=(children,flag8=1)=>{const raw=allocate(0x120),v=createNativeHeapRecordViews(memory,raw);v.pointers.add(0x110);const s=v.record(0,0x120);s.flag8=flag8;s.flag109=random()<0.3?1:0;s.field10c=int(0,3);s.field114=children.length;s.field118=children.length;s.field110=allocate(Math.max(1,children.length)*4);children.forEach((c,i)=>memory.writePointer(s.field110,i*4,c));return s;};
 const actor=()=>{const a=createNativeActorStorage(memory,allocate(0x3c84),'alpo'),s=a.execution;s.field0=tables[int(0,tables.length-1)];s.flag1c8=random()<0.2?1:0;s.field3430.flag8=0;return a;};
 const actors=Array.from({length:int(0,14)},()=>random()<0.1?null:actor());
 for(const a of actors)if(a&&random()<0.15){const kids=Array.from({length:int(0,3)},actor),nested=a.execution.field3430;nested.flag8=1;nested.flag109=0;nested.field10c=int(0,3);nested.field114=kids.length;nested.field118=kids.length;nested.field110=allocate(Math.max(1,kids.length)*4);kids.forEach((k,i)=>memory.writePointer(nested.field110,i*4,k));}
 const scene=host(actors);
 world.invokeNativeSceneCandidatePredicate=(filter,table,slot,a,...rest)=>{log.push(['predicate',table?.address??null,slot,rest.length]);return random()<0.5?1:0;};
 world.invokeNativeSceneCandidateActorVirtual=(a,table,slot)=>{log.push(['actor',table?.address,slot]);return int(0,1);};
 world.getRawMemoryErrorState=()=>({});world.reportRawMemoryDiagnostic=(...a)=>log.push(['diag',...a]);
 const filterRaw=allocate(16),fv=createNativeHeapRecordViews(memory,filterRaw);fv.pointers.add(0);const filter=fv.record(0,16);
 const query=create(world),output={field0:allocate(4),field4:0,field8:1};
 for(let step=0;step<4;step++){
  filter.field0=Object.freeze({address:[0x5a76e0,0x5a799c,0x5b1538,0x5b63e4,0x777777][int(0,4)]});filter.fieldc=int(0,3);
  const flags=[0,1,2,4,8,16,17,3][int(0,7)];
  log.push(outcome(()=>[query.query(scene,output,filter,flags),output.field4,memory.pointerWords(output.field0).slice(0,output.field4).map(a=>actors.indexOf(a))]));
  log.push(outcome(()=>query.count(scene,filter,flags)));
 }
 log.push(memory.diagnostics());
 return {log,bytes:h.dump()};
}
test('scene candidate queries equal the former per-call predicate DataView',()=>{
 for(let seed=1;seed<=250;seed++)assert.deepStrictEqual(queryRun(NEW_QUERY,seed),queryRun(OLD_QUERY,seed),'seed '+seed);
});

// Alpo physics +18c GetAdjValue: +3ac4 + 4*index.
function adjectiveRun(create,seed){
 const h=heap(seed),{memory,allocate,random,int}=h;
 const a=createNativeActorStorage(memory,allocate(0x3c84),'alpo'),s=a.execution;s.field0=NATIVE_WEATHER_PARTICLE_TABLES.rain.root;
 const raw=memory.bytes(a);for(let i=0x3ac4;i<0x3bc4;i++)raw[i]=int(0,255);
 if(random()<0.2)Object.defineProperty(s,'field3ac4',{configurable:true,get:()=>'own'});
 const physics=create(h.world),log=[];let valueOf=0;
 for(const index of [0,1,2,5,10,21,22,26,int(0,63),-1,2.5,'3',null,{valueOf(){valueOf++;return 4;}},0x7fffffff])log.push(outcome(()=>physics.invoke(a,s.field0,0x18c,index)));
 log.push(valueOf);
 return {log,bytes:h.dump()};
}
test('Alpo physics adjective reads equal the former computed names',()=>{
 for(let seed=1;seed<=100;seed++)assert.deepStrictEqual(adjectiveRun(NEW_PHYSICS,seed),adjectiveRun(OLD_PHYSICS,seed),'seed '+seed);
});

// AfterDraw region retirement (48d000) with pointers in every pointer slot
// of +160..+1c4, against the copy from before the outdoor pass.
import {createNativePetDrawing as NEW_DRAWING} from '../../web/petz/native-pet-drawing.js';
import {createNativePetDrawing as OLD_DRAWING} from './native-pet-drawing-outdoor-reference.js';
function afterDrawRun(create,seed){
 const h=heap(seed),{memory,world,allocate,random,int}=h,log=[];
 const actors=Array.from({length:3},()=>{const raw=allocate(0x1d0),v=createNativeHeapRecordViews(memory,raw);for(const o of [0x160,0x16c,0x18c,0x190,0x194,0x1a0,0x1c0,0x1c4])v.pointers.add(o);return {raw,s:v.record(0,0x1c8)};});
 const others=[Object.freeze({address:0x5b7e28}),{plain:1},...actors.map(a=>a.raw)];
 for(const {s} of actors){const rects=int(0,4),areas=int(0,4);s.field160=allocate(Math.max(1,rects)*16);s.field164=rects;s.field16c=allocate(Math.max(1,areas)*4);s.field170=areas;
  for(const o of [0x140,0x144,0x148,0x14c,0x178,0x17c,0x180,0x184,0x188])s[`field${o.toString(16)}`]=int(-900,900);
  s.field18c=random()<0.2?null:others[int(0,others.length-1)];s.field190=random()<0.2?null:others[int(0,others.length-1)];
  const cap=int(0,3);s.field194=allocate(Math.max(1,cap)*16);s.field198=int(0,cap);s.field19c=cap;s.field1a0=allocate(Math.max(1,cap)*4);s.field1a4=int(0,cap);s.field1a8=cap;}
 const drawing=create(world);
 for(let step=0;step<10;step++){const a=actors[int(0,2)];if(random()<0.3){a.s.field18c=others[int(0,others.length-1)];a.s.field190=others[int(0,others.length-1)];}
  log.push(outcome(()=>{drawing.afterDrawRegions(a.raw);return [0x1c0,0x1c4,0x1ac,0x1b0,0x1b8,0x150,0x15c].map(o=>{const x=a.s[`field${o.toString(16)}`];return x&&typeof x==='object'?others.indexOf(x):x;});}),memory.diagnostics());}
 return {log,bytes:h.dump()};
}
test('AfterDraw region retirement with pointer regions equals the former loops',()=>{
 for(let seed=1;seed<=150;seed++)assert.deepStrictEqual(afterDrawRun(NEW_DRAWING,seed),afterDrawRun(OLD_DRAWING,seed),'seed '+seed);
});

// BallState copy (4512b0) between the two ScriptSprite BallStates and across
// sprites (as ScriptSprite cloning does), with real attachment rows: the
// reference-list pointer by name, the list counts and capacities.
import {copyNativeBallStateRaw as NEW_COPY} from '../../web/petz/native-frame-reference.js';
import {copyNativeBallStateRaw as OLD_COPY} from './native-frame-reference-outdoor-reference.js';
import {createNativeScriptSpriteConstruction} from '../../web/petz/native-script-sprite-construction.js';
import {createNativeScriptAttachmentCore} from '../../web/petz/native-script-attachment-core.js';
function ballCopyRun(copy,seed){
 const random=rng(seed),int=(a,b)=>a+Math.floor(random()*(b-a+1)),allocations=[];
 const heapMemory=createNativeRuntimeMemory({allocateBytes:n=>{const b=new Uint8Array(n).fill(0xa5);allocations.push(b);return b;}}),world={...heapMemory.hostServices};
 const make=()=>{const actor=createNativeActorStorage(heapMemory,world.allocateNativePetConstruction(0x343c),'script');createNativeScriptSpriteConstruction(actor,world).construct(1);return actor;};
 const sprites=[make(),make(),make()],core=createNativeScriptAttachmentCore(world),log=[];
 for(let step=0;step<8;step++){
  const a=sprites[int(0,2)],b=sprites[int(0,2)];
  if(random()<0.5)log.push(outcome(()=>{core.ballAttach(a,b,int(0,1),int(0,9));return null;}));
  const pairs=[[0x3084,0x31b8,a,a],[0x31b8,0x31b8,a,b],[0x3084,0x3084,a,b],[0x31b8,0x3084,a,a]],[d,s,x,y]=pairs[int(0,3)];
  for(let i=0;i<0x134;i+=4)if(i!==0xe4&&random()<0.1)y.execution[`field${(s+i).toString(16)}`]=int(-5,5);
  log.push(outcome(()=>{copy(x.execution,d,y.execution,s,world);const list=x.execution[`field${(d+0xe4).toString(16)}`];return [list.field4,list.field8,sprites.indexOf(list.fieldc?.fieldc)];}),heapMemory.diagnostics());
 }
 return {log,bytes:allocations.map(fnv)};
}
test('BallState copies between ScriptSprite BallStates equal the former computed names',()=>{
 for(let seed=1;seed<=80;seed++)assert.deepStrictEqual(ballCopyRun(NEW_COPY,seed),ballCopyRun(OLD_COPY,seed),'seed '+seed);
});
