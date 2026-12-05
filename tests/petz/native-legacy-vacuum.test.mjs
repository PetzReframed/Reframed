import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeLegacyVacuum,NATIVE_LEGACY_VACUUM as D} from '../../web/petz/native-legacy-vacuum.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeAdoptionBallConstruction} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
function fixture(){const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),scratch=[],calls=[],groups=[],world={...h.hostServices,getNativeLegacyVacuumStackBytes:(_a,n)=>{const b=new Uint8Array(n).fill(0xa5);scratch.push(b);return b;},nextRandom:()=>4,global66a810:{field4:{fieldc:{}}}},a=createNativeActorStorage(h,world.allocateNativePetConstruction(D.size),'alpo'),s=a.execution;let held={};s.field0={module:D};s.field3c24={field114:{field90:0,field98:0},field10:new TextEncoder().encode('GrabbedA\0')};const dispatch=(actor,t,slot,...args)=>{calls.push({actor,t,slot,args});if(world.dispatch)return world.dispatch(actor,t,slot,...args);if(slot===0x21c)return held;if(slot===0x20||slot===0x1c)return 1;if(slot===0x18c)return actor.adjective??31;if(slot===0x28)return actor===a?{field0:0,field4:0,field8:30,fieldc:30}:actor.rect;if(slot===0x34){Object.assign(args[0],{field0:999,field4:999});return actor.point;}};world.selectNativeLegacyVacuumGroup=(film,name)=>groups.push({film,name});world.resetNativeLegacyVacuumFilm=(film,n)=>calls.push({reset:film,n});world.invokeNativeLegacyVacuumChildVirtual=dispatch;const api=createNativeLegacyVacuum(world,dispatch);api.beforePublish(a);api.tail(a);return{h,world,a,s,api,calls,scratch,groups,setHeld:x=>held=x};}
function rows(f,items){f.world.enumerateNativeLegacyVacuumScene=(_scene,out)=>{f.world.freeNativePetConstruction(out.field0);out.field0=f.world.allocateNativePetConstruction(Math.max(1,items.length*4));out.field4=out.field8=items.length;items.forEach((a,i)=>f.h.writePointer(out.field0,i*4,a));};}
const child=(adjective=31,x=20,y=20)=>({execution:{field0:{}},adjective,point:{field0:x,field4:y},rect:{field0:0,field4:0,field8:30,fieldc:30}});
const balance=f=>{assert.equal(f.h.stackDiagnostics().frames,0);assert.equal(f.h.diagnostics().heapAllocations,1);};
test('Vacuum compatible tail projects scalar rectangle/bytes without touching padding or head',()=>{const f=fixture();assert.deepEqual([...f.h.bytes(f.a,0x3c68,24)],[...Array(18).fill(0),...Array(6).fill(165)]);assert.equal(f.s.flag3667,1);f.api.fixRects(f.a);assert.deepEqual([f.s.field3c68,f.s.field3c6c,f.s.field3c70,f.s.field3c74],[5,5,55,55]);const out={};assert.equal(f.api.hold(f.a,out),out);assert.deepEqual(out,{field0:300,field4:300});balance(f);});
test('Vacuum properties retain captured RNG/root and restore only held sound',()=>{const f=fixture(),old=f.s.field0,replaced={};let count=0;f.world.nextRandom=()=>{f.world.nextRandom=()=>assert.fail('captured RNG');f.s.field0=replaced;return++count*4;};f.api.properties(f.a,1);assert.deepEqual(f.calls.filter(c=>c.slot===0x190).map(c=>c.args),[[2,84],[6,0],[7,15],[8,100],[9,100],[10,29],[26,17]]);assert.equal(f.calls[5].t,old);assert.equal(f.calls[6].t,replaced);assert.deepEqual(f.calls.at(-1).args,[23,-1]);f.calls.length=0;f.api.properties(f.a,0);assert.deepEqual(f.calls.map(c=>c.slot),[0x21c,0x2a8]);});
test('Vacuum pickup/add/drop preserve base and stop-all ordering and original arguments',()=>{const f=fixture(),seen=[],parent={};f.world.pickupNativeLegacyVacuumBase=(...a)=>seen.push(['pickup',...a]);f.world.addNativeLegacyVacuumBase=(...a)=>seen.push(['added',...a]);f.world.releaseNativeLegacyVacuumBase=(...a)=>seen.push(['release',...a]);f.world.stopNativeLegacyVacuumSounds=()=>seen.push(['stop']);f.api.grabbed(f.a,'held');assert.equal(f.calls.at(-1).slot,0x2a8);f.api.added(f.a,parent);f.api.dropped(f.a,'drop','rest');assert.deepEqual(seen,[['pickup',f.a,'held'],['added',f.a,parent],['stop'],['stop'],['release',f.a,'drop','rest']]);});
test('Vacuum Foley owns40B, captures pre-random root and preserves looping volume20 motor',()=>{const f=fixture(),old=f.s.field0;f.world.rand2=(lo,hi)=>{assert.deepEqual([lo,hi],[1,4]);f.s.field0={};return 4;};f.api.foley(f.a,1,-1);assert.equal(f.calls.at(-1).t,old);assert.deepEqual(f.calls.at(-1).args.slice(1),[4,0,100,0,0]);f.api.foley(f.a,23,-1);assert.deepEqual(f.calls.at(-1).args.slice(1),[0,1,20,0,0]);assert.deepEqual(f.scratch.map(b=>b.length),[40,40]);balance(f);});
test('Vacuum suction uses returned draw-point, exclusive edges, exact adjective set and live film after reset',()=>{const f=fixture();f.api.fixRects(f.a);const accepted=[31,3,13,15,46,47,51,53,64,74,33,75].map(x=>child(x)),edge=child(31,55,20),other=child(32);rows(f,[f.a,...accepted,edge,other]);const before=f.s.field3c24,after={};f.world.resetNativeLegacyVacuumFilm=(film,n)=>{assert.equal(film,before);assert.equal(n,0);f.s.field3c24=after;};f.api.runAlways(f.a,()=>{});assert.deepEqual(f.calls.filter(c=>c.slot===0x6c).map(c=>c.actor),accepted);assert.deepEqual(f.groups,[{film:after,name:'Cleaning'}]);assert.deepEqual([f.s.flag3c78,f.s.flag3c79],[1,1]);assert.notEqual(new DataView(f.scratch[1].buffer).getUint32(4,true),0);balance(f);});
function constructedBall(f,name,x=20,y=20){
 const owned=new Set(),allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction,kind=name==='Yarn Ball'?'yarn':'star';
 Object.assign(f.world,{nextUnixTime:()=>123,getNativeNullSprite:()=>null});
 f.world.allocateNativePetConstruction=n=>{const raw=allocate(n);owned.add(raw);return raw;};
 f.world.freeNativePetConstruction=raw=>{free(raw);owned.delete(raw);};
 let actor;
 try{
  const module=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>row.container===`Toyz/${name}.toy`);
  actor=createNativeAdoptionBallConstruction(f.world).construct(f.world.allocateNativePetConstruction(kind==='yarn'?0x3cdc:0x3c7c),kind,module);
  createNativeAdoptionBallInitialization(f.world).properties(actor,actor.execution.field0,1,0);
  Object.assign(actor.execution,{field140:x-10,field144:y-10,field148:x+10,field14c:y+10});
 }finally{f.world.allocateNativePetConstruction=allocate;f.world.freeNativePetConstruction=free;}
 return{actor,free(){for(const raw of [...owned].reverse())f.world.freeNativePetConstruction(raw);}};
}
function vacuumWithCanonicalChildren(f){
 const vacuumVirtual=f.world.invokeNativeLegacyVacuumChildVirtual,childVirtual=createNativeToyUpdateVirtuals(f.world);
 delete f.world.invokeNativeLegacyVacuumChildVirtual;
 return createNativeLegacyVacuum(f.world,(actor,...args)=>actor===f.a?vacuumVirtual(actor,...args):childVirtual(actor,...args));
}
test('Vacuum deletes canonical Hair Balls inside its nozzle and keeps neighboring ordinary balls and edge targets',()=>{
 const f=fixture(),balls=[constructedBall(f,'Hair Ball'),constructedBall(f,'Hair Ball',5,5),
  constructedBall(f,'Hair Ball',4,20),constructedBall(f,'Hair Ball',20,4),constructedBall(f,'Hair Ball',55,20),constructedBall(f,'Hair Ball',20,55),
  constructedBall(f,'Tennis Ball'),constructedBall(f,'Rubber Star Ball'),constructedBall(f,'Yarn Ball')];
 try{
  const api=vacuumWithCanonicalChildren(f);api.fixRects(f.a);rows(f,balls.map(ball=>ball.actor));
  assert.deepEqual([2,6,7].map(index=>balls[0].actor.execution['field'+(0x3ac4+index*4).toString(16)]),[1,9,17]);
  assert.ok(balls.every(ball=>ball.actor.execution.field3acc===1),'Hair Ball and ordinary balls share kind 1');
  api.runAlways(f.a,()=>{});
  assert.deepEqual(balls.map(ball=>ball.actor.execution.flag1c8),[1,1,0,0,0,0,0,0,0]);
  assert.deepEqual(f.groups.map(group=>group.name),['Cleaning']);assert.equal(f.calls.filter(call=>call.reset).length,1);
  assert.equal(f.calls.filter(call=>call.actor&&call.actor!==f.a).length,0,'children use their canonical virtual routes');
 }finally{for(const ball of balls)ball.free();balance(f);}
});
test('Vacuum takes a real Hair Ball only while held and starts Cleaning on the accepted suction update',()=>{
 const f=fixture(),hair=constructedBall(f,'Hair Ball');
 try{
  const api=vacuumWithCanonicalChildren(f);api.fixRects(f.a);rows(f,[hair.actor]);
  f.setHeld(null);api.runAlways(f.a,()=>{});
  assert.equal(hair.actor.execution.flag1c8,0);assert.deepEqual(f.groups,[]);assert.deepEqual([f.s.flag3c78,f.s.flag3c79],[0,0]);
  f.setHeld({});api.runAlways(f.a,()=>{});
  assert.equal(hair.actor.execution.flag1c8,1);assert.deepEqual(f.groups.map(group=>group.name),['Cleaning']);
  f.setHeld(null);api.runAlways(f.a,()=>{});assert.deepEqual([f.s.flag3c78,f.s.flag3c79],[0,1]);
  assert.equal(f.groups.length,1);
 }finally{hair.free();balance(f);}
});
test('Vacuum does not treat a copied Hair Ball table as the canonical suction exception',()=>{
 const f=fixture(),hair=constructedBall(f,'Hair Ball');
 try{
  const copied=child(1);copied.execution.field0={...hair.actor.execution.field0};
  f.api.fixRects(f.a);rows(f,[copied]);f.api.runAlways(f.a,()=>{});
  assert.equal(f.calls.filter(call=>call.slot===0x6c).length,0);assert.deepEqual(f.groups.map(group=>group.name),['GrabbedA']);
 }finally{hair.free();balance(f);}
});
test('Vacuum rejects x before reading y, retains sticky second flag and160B across base yield',()=>{const f=fixture();f.api.fixRects(f.a);const outside=child(31,4,0);Object.defineProperty(outside.point,'field4',{get:()=>assert.fail('x rejected first')});rows(f,[outside]);const task=f.api.runAlwaysTask(f.a,function*(){assert.deepEqual(f.h.stackDiagnostics(),{frames:1,bytes:160});yield 'base';});assert.equal(task.next().value,'base');assert.equal(task.next().done,true);assert.deepEqual(f.groups.map(c=>c.name),['GrabbedA']);f.setHeld(null);f.api.runAlways(f.a,()=>{});assert.deepEqual([f.s.flag3c78,f.s.flag3c79],[0,1]);balance(f);});
test('Vacuum update snapshots character candidates, strict overlap and44B continuation lifetime',()=>{const f=fixture(),inside=child(),edge=child();edge.rect.field0=30;rows(f,[inside,edge]);const seen=[];f.world.invokeNativeLegacyVacuumCharacterReaction=x=>seen.push(x);const task=f.api.runUpdateTask(f.a,function*(){assert.deepEqual(f.h.stackDiagnostics(),{frames:1,bytes:44});yield 'base';});assert.equal(task.next().value,'base');assert.equal(task.next().done,true);assert.deepEqual(seen,[inside]);assert.deepEqual(f.scratch.map(b=>b.length),[44,16]);assert.notEqual(new DataView(f.scratch[0].buffer).getUint32(0,true),0);balance(f);});
test('Vacuum vector EH clears real owned pointer while successful inline retirement retains it',()=>{for(const method of['runUpdate','runAlways']){const f=fixture(),error={nativeCode:5};f.world.enumerateNativeLegacyVacuumScene=()=>{throw error;};assert.throws(()=>f.api[method](f.a,()=>{}),x=>x===error);assert.equal(new DataView(f.scratch[0].buffer).getUint32(method==='runUpdate'?0:4,true),0);if(method==='runUpdate')assert.equal(new DataView(f.scratch[1].buffer).getUint32(4,true),0);balance(f);}});
function mouse(f,state){const raw=f.world.allocateNativePetConstruction(0x3e20),m=createNativeActorStorage(f.h,raw,'alpo'),backing=f.world.allocateNativePetConstruction(176),v=createNativeHeapRecordViews(f.h,backing),brains=[];f.h.bytes(backing).fill(0);for(let i=0;i<4;i++){v.pointers.add(i*44);const t=v.record(i*44,44);t.field0={address:0x5a95bc};t.field4=37;t.field1c=2;brains.push(t);}f.h.writePointer(m,0x3d4c,backing);m.stateMachine={field0:NATIVE_MOUSE_SPRITE_TABLES.state,field4:state};m.rect={field0:0,field4:0,field8:30,fieldc:30};return{m,brains,free:()=>{f.world.freeNativePetConstruction(backing);f.world.freeNativePetConstruction(raw);}};}
test('overlapped mouse outside state1 detaches sprites, then sets live biorhythm1 to100 through actual XBrain SetVal',()=>{const f=fixture(),scared=mouse(f,0),settled=mouse(f,1);rows(f,[scared.m,settled.m]);f.api.runUpdate(f.a,()=>{});assert.deepEqual(f.calls.filter(c=>c.actor===scared.m).map(c=>[c.slot,...c.args]),[[0x1c],[0x28],[0x3a0,-1,0x29a]]);assert.deepEqual(f.calls.filter(c=>c.actor===settled.m).map(c=>c.slot),[0x1c,0x28]);assert.deepEqual(scared.brains.map(t=>t.field4),[37,100,37,37]);assert.deepEqual(settled.brains.map(t=>t.field4),[37,37,37,37]);
 const order=[],third=mouse(f,0);f.world.dispatch=(actor,_t,slot)=>{if(slot===0x3a0)order.push('detach');if(slot===0x1c||slot===0x20)return 1;if(slot===0x28)return actor===f.a?{field0:0,field4:0,field8:30,fieldc:30}:actor.rect;};f.world.setNativeLegacyVacuumMouseBrain=(m,i,x)=>order.push([m===third.m,i,x]);rows(f,[third.m]);f.api.runUpdate(f.a,()=>{});assert.deepEqual(order,['detach',[true,1,100]]);for(const x of[scared,settled,third])x.free();assert.equal(f.h.stackDiagnostics().frames,0);});
test('without a child seam, scene children answer IsMice and GetDrawRect420c10 canonically, never through the Vacuum toy dispatch',()=>{const f=fixture(),near=mouse(f,1),far=mouse(f,1);delete f.world.invokeNativeLegacyVacuumChildVirtual;let reads=0;for(const[x,left]of[[near,10],[far,40]]){const s=x.m.execution;s.field0=NATIVE_MOUSE_SPRITE_TABLES.root;Object.assign(s,{field140:left,field144:0,field148:left+20,field14c:20});const machine=x.m.stateMachine;Object.defineProperty(x.m,'stateMachine',{get:()=>{reads++;return machine;}});}rows(f,[near.m,far.m]);f.api.runUpdate(f.a,()=>{});assert.equal(reads,1,'only the overlapping mouse reaches its StateMachine');assert.deepEqual(f.calls.filter(c=>c.actor!==f.a),[]);for(const x of[near,far])x.free();assert.equal(f.h.stackDiagnostics().frames,0);});
test('unknown character state table stays explicit and retains diagnostic frames',()=>{const f=fixture(),pet=child();pet.stateMachine={field0:{address:0x123},field4:0};rows(f,[pet]);assert.throws(()=>f.api.runUpdate(f.a,()=>{}),/invokeNativeLegacyVacuumCharacterStateVirtual/);assert.equal(f.h.stackDiagnostics().frames,1);});

test('Vacuum constructor scope saves canonical owner, preserves scalar tail through pointer roundtrip and typed cleanup',()=>{const f=fixture();f.api.withConstructionFrame(f.a,mark=>{assert.deepEqual(f.h.stackDiagnostics(),{frames:1,bytes:8});mark();f.s.field3c68=-123;const decoded=f.h.resolvePointer(f.h.token(f.a)),roundtrip=createNativeActorStorage(f.h,f.h.owner(decoded),'alpo');assert.equal(roundtrip.execution.field3c68,-123);const b=f.scratch.at(-1),d=new DataView(b.buffer);assert.equal(d.getInt32(0,true),1);assert.equal(f.h.token(f.h.resolvePointer(d.getUint32(4,true))),f.h.token(f.a));});const error={nativeCode:3};assert.throws(()=>f.api.withConstructionFrame(f.a,()=>{throw error;}),x=>x===error);balance(f);});
test('Vacuum snapshot keeps entry allocator for first reserve after enumeration changes the live callback',()=>{const f=fixture(),seen=[],a=child(),b=child(),raw=f.world.allocateNativePetConstruction(12);const out={field0:null,field4:0,field8:0};const original=f.world.allocateNativePetConstruction;f.world.allocateNativePetConstruction=n=>{seen.push(['captured',n]);return original(n);};f.world.enumerateNativeLegacyVacuumScene=(_s,o)=>{f.world.freeNativePetConstruction(o.field0);o.field0=original(8);o.field4=o.field8=2;f.h.writePointer(o.field0,0,a);f.h.writePointer(o.field0,4,b);f.world.allocateNativePetConstruction=n=>{seen.push(['replacement',n]);return original(n);};};assert.equal(f.api.query(f.a,{},out,{},0),2);assert.deepEqual(seen,[['captured',1],['captured',8]]);assert.equal(f.h.readPointer(out.field0,0),a);assert.equal(f.h.readPointer(out.field0,4),b);assert.notEqual(new DataView(f.scratch[0].buffer).getUint32(4,true),0);f.world.freeNativePetConstruction(out.field0);f.world.freeNativePetConstruction(raw);balance(f);});
test('Vacuum null allocation reports original diagnostic and unwinds only initialized owners',()=>{const f=fixture(),errorState={};f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>errorState;const seen=[];f.world.reportRawMemoryDiagnostic=(...a)=>seen.push(a);assert.throws(()=>f.api.runAlways(f.a,()=>{}),e=>e.nativeCode===1);assert.deepEqual(errorState,{parameter:'0',code:1});assert.deepEqual(seen,[[0x63ac58,0x640a98,0x16f,1]]);balance(f);});
