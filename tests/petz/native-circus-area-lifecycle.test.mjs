import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeAreaStorage} from '../../web/petz/native-area-construction.js';
import {nativeCircusAreaTables,NATIVE_CIRCUS_MODULE_SHA256} from '../../web/petz/native-circus-area-construction.js';
import {createNativeCircusAreaLifecycle} from '../../web/petz/native-circus-area-lifecycle.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeCircusLifecycleStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)};
 const area=createNativeAreaStorage(heap,world.allocateNativePetConstruction(0xcc8),'circus');
 area.field0=nativeCircusAreaTables({container:'Area/Circus.env',sha256:NATIVE_CIRCUS_MODULE_SHA256}).root;area.fieldc78=null;area.fieldcb8=null;
 const shell=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));
 Object.assign(shell.field2ac,{left:0,top:0,right:1024,bottom:768});shell.field368=60;world.getShlGlobals=()=>shell;
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c6c),'alpo');
 Object.assign(actor.execution,{field0:{address:123},field140:-10,field144:20,field148:30,field14c:40});
 return{heap,world,area,shell,actor,api:createNativeCircusAreaLifecycle(world)};
}

test('inherited entry thunk reaches the real Area activation body and preserves original movement/mode flags',()=>{
 const f=fixture();let entries=0;f.world.enterNativeArea4aefd0=a=>{assert.equal(a,f.area);entries++;};
 f.api.invoke(f.area,f.area.field0,0x70);assert.equal(entries,1);
 for(const slot of[0x3c,0x40])assert.equal(f.api.invoke(f.area,f.area.field0,slot),1);
 assert.equal(f.api.invoke(f.area,f.area.field0,0x54),2);
 for(const slot of[0xcc,0xe4,0xe8])assert.equal(f.api.invoke(f.area,f.area.field0,slot),0);
});

for(const mode of[0,1,2])test(`mode${mode} first fill uses fixed cannon point, recenters actual bounds and consumes no RNG`,()=>{
 const f=fixture(),events=[];f.world.nextRandom=()=>assert.fail('first fill has no RNG');
 f.world.invokeNativeCircusLifecycleVirtual=(a,t,slot,...args)=>{
  assert.equal(a,f.area);assert.equal(t,f.area.field0);events.push(slot);
  if(slot===0xbc){assert.deepEqual([args[0].field0,args[0].field4],[512,384]);return 100;}
  assert.equal(slot,0x20);assert.equal(Buffer.from(args[0]).toString(),'Circus Cannon\0');assert.equal(args[1],0);
  assert.deepEqual([args[2].field0,args[2].field4],[800,500]);return f.actor;
 };
 f.world.invokeNativeCircusSpawnedVirtual=(a,t,slot,flag)=>{assert.equal(a,f.actor);assert.equal(t,f.actor.execution.field0);assert.equal(slot,0x4c);assert.equal(flag,1);events.push(slot);};
 f.api.fillOnce(f.area,mode,false);assert.deepEqual(events,[0xbc,0x20,0x4c]);
 assert.deepEqual([f.actor.execution.field140,f.actor.execution.field144,f.actor.execution.field148,f.actor.execution.field14c],[780,490,820,510]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('explicit fill still queries horizon but never creates a toy; null spawn skips redraw',()=>{
 const f=fixture(),events=[];f.world.invokeNativeCircusLifecycleVirtual=(_a,_t,slot)=>{events.push(slot);return slot===0xbc?10:null;};
 f.api.fillOnce(f.area,0,257);assert.deepEqual(events,[0xbc]);events.length=0;
 f.api.fillOnce(f.area,0,256);assert.deepEqual(events,[0xbc,0x20]);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('spawned point remains live across factory call and negative midpoint division truncates toward zero',()=>{
 const f=fixture();Object.assign(f.actor.execution,{field140:-3,field144:-3,field148:0,field14c:0});
 f.world.invokeNativeCircusLifecycleVirtual=(_a,_t,slot,...args)=>{if(slot===0xbc)return 0;args[2].field0=7;args[2].field4=9;return f.actor;};
 f.world.invokeNativeCircusSpawnedVirtual=()=>{};f.api.fillOnce(f.area,2,0);
 assert.deepEqual([f.actor.execution.field140,f.actor.execution.field144,f.actor.execution.field148,f.actor.execution.field14c],[5,7,8,10]);
});

test('KillTemp removes only shelves and clears their slot only after successful destruction',()=>{
 const f=fixture(),band={},machine={};f.area.fieldcb8=f.actor;f.area.fieldc98=band;f.area.fieldc88=machine;
 const failure=Object.assign(Error('shelf'),{nativeCode:7});f.world.invokeNativeCircusTemporaryVirtual=()=>{throw failure;};
 assert.throws(()=>f.api.killTemp(f.area),e=>e===failure);assert.equal(f.area.fieldcb8,f.actor);
 f.world.invokeNativeCircusTemporaryVirtual=(a,t,slot,flags)=>{assert.equal(a,f.actor);assert.equal(t,f.actor.execution.field0);assert.equal(slot,0);assert.equal(flags,1);};
 f.api.killTemp(f.area);f.api.killTemp(f.area);assert.equal(f.area.fieldcb8,null);assert.equal(f.area.fieldc98,band);assert.equal(f.area.fieldc88,machine);
});

test('cannon bounds reloads preserve source ordering when the factory returns live accessor state',()=>{
 const f=fixture();let point,left=-10,right=30,top=20,bottom=40,firstTop=true;
 const s={field0:{address:456},get field148(){left=-20;return right;},set field148(n){right=n;},get field140(){return left;},set field140(n){left=n;},get field14c(){return bottom;},set field14c(n){bottom=n;},get field144(){if(firstTop){firstTop=false;point.field0=900;top=21;return 20;}return top;},set field144(n){top=n;}};
 f.world.invokeNativeCircusLifecycleVirtual=(_a,_t,slot,...args)=>{if(slot===0xbc)return 0;point=args[2];return{execution:s};};
 f.world.invokeNativeCircusSpawnedVirtual=()=>{};f.api.fillOnce(f.area,0,0);
 assert.deepEqual([left,top,right,bottom],[875,491,925,510]);
});

test('room update retains its frame across inherited yield, then admits host and uses exact ambient draw order',()=>{
 const f=fixture(),events=[],captured=f.area.field0;let draws=0;
 f.world.runNativeCircusBaseAreaUpdateTask=function*(a){assert.equal(a,f.area);assert.equal(f.shell.flag1,0);events.push('base');yield 'pending';events.push('resume');};
 f.world.nextRandom=()=>{events.push('rand');draws++;if(draws===2){f.area.field0={changed:true};f.world.nextRandom=()=>assert.fail('captured random');return 15*4;}return 0;};
 f.world.invokeNativeCircusLifecycleVirtual=(a,t,slot,...args)=>{assert.equal(a,f.area);assert.equal(t,captured);events.push(slot);if(slot===0x130)assert.deepEqual(args.slice(1),[0xff,0,100,0,0]);else assert.equal(slot,0x138);};
 const task=f.api.runUpdateTask(f.area);assert.equal(task.next().value,'pending');assert.equal(f.heap.stackDiagnostics().frames,1);
 assert.equal(task.next().done,true);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(events,['base','resume',0x138,'rand','rand',0x130]);
});

test('host callback tick changes affect the second cadence check; noncadence and failed chance avoid extra draws',()=>{
 const f=fixture();let calls=0,randoms=0;f.world.runNativeCircusBaseAreaUpdateTask=function*(){};
 f.world.invokeNativeCircusLifecycleVirtual=()=>{calls++;f.shell.field368=61;};f.world.nextRandom=()=>{randoms++;return 4;};
 f.api.runUpdate(f.area);assert.equal(calls,1);assert.equal(randoms,0);
 f.shell.field368=40;f.api.runUpdate(f.area);assert.equal(calls,1);assert.equal(randoms,1);
 f.shell.field368=41;f.api.runUpdate(f.area);assert.equal(randoms,1);
 f.area.fieldc78=f.actor;f.shell.field368=60;f.api.runUpdate(f.area);assert.equal(calls,1);assert.equal(randoms,2);
});

test('exit kills host before DownloadArea exit and propagates failure without calling base',()=>{
 const f=fixture(),events=[];f.world.invokeNativeCircusLifecycleVirtual=(_a,_t,slot)=>{assert.equal(slot,0x13c);events.push('host');};
 f.world.exitNativeCircusDownloadArea=()=>events.push('base');f.api.exit(f.area);assert.deepEqual(events,['host','base']);
 const error=Object.assign(Error('host'),{nativeCode:3});f.world.invokeNativeCircusLifecycleVirtual=()=>{throw error;};
 assert.throws(()=>f.api.exit(f.area),e=>e===error);assert.deepEqual(events,['host','base']);
});

test('host admission compares the clock as signed DWORD after its cadence test',()=>{
 const f=fixture();
 // The first Shell read supplies its actual shared flag byte; later reads can
 // expose an unsigned DWORD representation of the same signed negative tick.
 let reads=0;f.world.getShlGlobals=()=>++reads===1?f.shell:{field368:0xffffffec};
 f.world.runNativeCircusBaseAreaUpdateTask=function*(){};let draws=0;
 f.world.nextRandom=()=>{draws++;return 4;};f.world.invokeNativeCircusLifecycleVirtual=()=>assert.fail('negative tick must not admit a host');
 f.api.runUpdate(f.area);assert.equal(draws,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('native fill and update errors retire automatic frames without hiding the failure',()=>{
 const f=fixture(),error=Object.assign(Error('native'),{nativeCode:4});f.world.invokeNativeCircusLifecycleVirtual=()=>{throw error;};
 assert.throws(()=>f.api.fillOnce(f.area,0,0),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
 f.world.runNativeCircusBaseAreaUpdateTask=function*(){throw error;};assert.throws(()=>f.api.runUpdate(f.area),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);
});

for(const left of[0,-120,150])test(`Circus horizon query uses canonical viewport left ${left} before the explicit-fill gate`,()=>{
 for(const mode of[0,1,2])for(const explicit of[0,1,256,257]){
  const f=fixture(),events=[];Object.assign(f.shell.field2ac,{left,top:20,right:left+1024,bottom:788});
  f.world.nextRandom=()=>assert.fail('Circus first fill consumes no RNG');
  f.world.invokeNativeCircusLifecycleVirtual=(a,t,slot,...args)=>{
   assert.equal(a,f.area);assert.equal(t,f.area.field0);
   if(slot===0xbc){events.push('floor');assert.deepEqual([args[0].field0,args[0].field4],[left+512,404]);return 700;}
   assert.equal(slot,0x20);assert.equal(Buffer.from(args[0]).toString(),'Circus Cannon\0');assert.equal(args[1],0);
   assert.deepEqual([args[2].field0,args[2].field4],[800,500]);events.push('cannon');return null;
  };
  f.api.fillOnce(f.area,mode,explicit);assert.deepEqual(events,explicit&255?['floor']:['floor','cannon']);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
