import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeMouseActivity} from '../../web/petz/native-mouse-activity.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shell={field24:0,field278:0,field368:24000,flag3ef:0},world={...heap.hostServices,getShlGlobals:()=>shell,nextUnixTime:()=>8*86400,getNativeMouseActivityStackBytes:(_a,n)=>new Uint8Array(n).fill(165),global66a820:{field0:{}}},actor=createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)),refs=world.allocateNativePetConstruction(80),peers=Array.from({length:3},()=>createNativeMouseSpriteConstruction(world).construct(world.allocateNativePetConstruction(0x3dd4)));world.global66a7c0=refs;for(let i=0;i<3;i++)heap.writePointer(refs,44+16*i,peers[i]);world.invokeNativeMouseActivityVirtual=(a,t,slot)=>slot===0x43c?shell.flag3ef:1;actor.execution.flag3d5c=0;return{heap,world,shell,actor,peers,api:createNativeMouseActivity(world)};}
test('all scene, shell, peer and age gates preserve the original Mouse versus cockroach distinction',()=>{for(const special of[0,1]){const f=fixture();f.actor.execution.flag3d5c=special;assert.equal(f.api.canActivate(f.actor),1);for(const slot of[0xe4,0xe8,0x43c]){f.world.invokeNativeMouseActivityVirtual=(_a,_t,s)=>s===slot?(slot===0x43c?1:0):(s===0x43c?0:1);assert.equal(f.api.canActivate(f.actor),Number(!(special?slot===0xe4:slot===0xe8||slot===0x43c)));}f.world.invokeNativeMouseActivityVirtual=(_a,_t,s)=>s===0x43c?0:1;f.shell.field278=1;assert.equal(f.api.canActivate(f.actor),special);f.shell.field278=0;f.peers[1].execution.flag3da4=1;assert.equal(f.api.canActivate(f.actor),1-special);f.peers[1].execution.flag3da4=0;f.shell.field368=23999;assert.equal(f.api.canActivate(f.actor),1-special);f.shell.field368=24000;f.world.nextUnixTime=()=>7*86400-1;assert.equal(f.api.canActivate(f.actor),1-special);f.world.nextUnixTime=()=>7*86400;assert.equal(f.api.canActivate(f.actor),1);assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('earlier prohibitions still evaluate later gates and sample time with live Shell state',()=>{const f=fixture(),events=[];f.world.invokeNativeMouseActivityVirtual=(a,t,slot)=>{events.push(slot);return slot===0x43c?1:0;};f.world.nextUnixTime=arg=>{assert.equal(arg,null);events.push('time');f.shell.field24=100;return 100;};f.world.getShlGlobals=()=>{events.push('shell');return f.shell;};assert.equal(f.api.canActivate(f.actor),0);assert.deepEqual(events,[0xe8,0x43c,'shell','time','shell']);});
test('scene callbacks change the live actor mode and later scene selection',()=>{const f=fixture(),events=[],next={field0:{}};f.actor.execution.flag3d5c=1;f.world.invokeNativeMouseActivityVirtual=(a,t,slot)=>{events.push([a,t,slot]);if(slot===0xe4){f.actor.execution.flag3d5c=0;f.world.global66a820=next;}return slot===0x43c?0:1;};assert.equal(f.api.canActivate(f.actor),1);assert.deepEqual(events.map(x=>x[2]),[0xe4,0xe8,0x43c]);assert.equal(events[1][0],next);assert.equal(events[1][1],next.field0);});
test('Mouse peer helper returns the actual first reference unless it is self, then the live second',()=>{const f=fixture(),refs=f.world.global66a7c0;f.heap.writePointer(refs,12,f.actor);f.heap.writePointer(refs,28,f.peers[0]);assert.equal(f.api.otherMouse(f.actor),f.peers[0]);f.heap.writePointer(refs,12,null);assert.equal(f.api.otherMouse(f.actor),null);f.heap.writePointer(refs,12,f.peers[1]);assert.equal(f.api.otherMouse(f.actor),f.peers[1]);});

test('each Area gate captures its receiver once before reading that same receiver table',()=>{const f=fixture(),first={field0:{}},second={field0:{}},events=[];let reads=0;Object.defineProperty(f.world,'global66a820',{get:()=>{reads++;return reads===1?first:second;}});f.world.invokeNativeMouseActivityVirtual=(a,t,slot)=>{events.push(slot);if(slot===0xe8){assert.equal(a,first);assert.equal(t,first.field0);}return slot===0x43c?0:1;};assert.equal(f.api.canActivate(f.actor),1);assert.equal(reads,1);assert.deepEqual(events,[0xe8,0x43c]);});
test('the Editor Area answers +e4 with the imported false (4b2670) and +e8 with 1000b420 (a mousehole exists)',async()=>{
 const {nativeEditorAreaTables}=await import('../../web/petz/native-editor-area-construction.js'),f=fixture(),table=nativeEditorAreaTables({container:'Area/Editor.env',sha256:'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba'}).root;
 delete f.world.invokeNativeMouseActivityVirtual;const area=f.world.allocateNativePetConstruction(0x102c),d=new DataView(f.heap.bytes(area).buffer,f.heap.bytes(area).byteOffset,0x102c);
 assert.equal(f.api.invoke(area,table,0xe4),0);assert.equal(f.api.invoke(area,table,0xe8),0);d.setInt32(0xd04,2,true);assert.equal(f.api.invoke(area,table,0xe8),1);assert.equal(f.api.invoke(area,table,0xe4),0);
});
// Port addition: Scene > Disable Cockroaches (world.nativeGameplay.disableCockroaches).
test('Disable Cockroaches keeps a cockroach in like a room without cockroaches, and leaves a mouse alone',()=>{
 for(const special of[0,1]){
  const f=fixture(),gameplay={disableCockroaches:false};f.world.nativeGameplay=gameplay;f.actor.execution.flag3d5c=special;
  assert.equal(f.api.canActivate(f.actor),1);
  gameplay.disableCockroaches=true;assert.equal(f.api.canActivate(f.actor),1-special,'read live');
  gameplay.disableCockroaches=false;assert.equal(f.api.canActivate(f.actor),1);
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});

test('per-scene gates override legacy global choices without coupling mice and cockroaches',()=>{
 const f=fixture(),first={},second={};let mice=false,roaches=true;
 delete f.world.invokeNativeMouseActivityVirtual;
 f.world.nativeGameplay={disableCockroaches:true};f.shell.flag3ef=1;
 f.world.nativeSceneOptions={mouseHolesClosed:area=>area===first?mice:true,cockroachesDisabled:area=>area===first?roaches:false};
 f.world.global66a820=first;
 assert.equal(f.api.canActivate(f.actor),1);assert.equal(f.api.invoke(f.actor,f.actor.execution.field0,0x43c),0);
 f.actor.execution.flag3d5c=1;assert.equal(f.api.canActivate(f.actor),0);
 roaches=false;assert.equal(f.api.canActivate(f.actor),1);
 f.world.global66a820=second;assert.equal(f.api.canActivate(f.actor),1);
 f.actor.execution.flag3d5c=0;assert.equal(f.api.canActivate(f.actor),0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
