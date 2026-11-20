import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeSnowSceneProps} from '../../web/petz/native-snow-scene-props.js';
import {createNativeSnowSprite} from '../../web/petz/native-snow-sprite.js';
import {createNativeAlpoDropTargets} from '../../web/petz/native-alpo-drop-targets.js';
import {createNativeAreaActivation} from '../../web/petz/native-area-activation.js';
import {createNativeAreaStorage,NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
const module={container:'Area/Snow Scene.env',sha256:'3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63'};
function fixture(kind){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1,field2f8:-1,field2fc:-1})},raw=world.allocateNativePetConstruction(0x3c74);
 const actor=kind==='ground'?createNativeSnowSprite(world).construct(raw):createNativeSnowSceneProps(world).construct(kind,raw,module);
 return{heap,world,actor};
}
for(const kind of['ground','lights','smoke']){
 test(`${kind} inherits actual Alpo drop geometry and parent exclusion through canonical tables`,()=>{
  const {heap,world,actor}=fixture(kind),s=actor.execution,api=createNativeAlpoDropTargets(world),target=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3dd4),'alpo');
  target.execution.field0=NATIVE_MOUSE_SPRITE_TABLES.root;Object.assign(s,{field140:10,field144:20,field148:30,field14c:40,field3b64:{field0:NATIVE_AREA_TABLES.root}});
  Object.assign(target.execution,{field140:10,field148:10,field144:20,field14c:20});
  assert.equal(api.invoke(actor,s.field0,0x1a4,target),1);
  target.execution.field140=target.execution.field148=30;assert.equal(api.invoke(actor,s.field0,0x1a4,target),0);
  world.getShlGlobals=()=>({field2f8:29,field2fc:39});assert.equal(api.invoke(actor,s.field0,0x1a4,target),1);
  assert.equal(api.invoke(actor,s.field0,0x1bc,target),0);
  s.field3b64=null;assert.equal(api.invoke(actor,s.field0,0x1a4,target),0);
  assert.throws(()=>api.invoke(actor,{...s.field0},0x1bc,target),/invokeUnknown/);
  assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 });
 test(`${kind} survives actual Area exit snapshot as a non-pet non-toy prop`,()=>{
  const {heap,world,actor}=fixture(kind),raw=world.allocateNativePetConstruction(0xaf4),area=createNativeAreaStorage(heap,raw),table={address:123},seen=[];
  area.field0=table;area.field110=world.allocateNativePetConstruction(4);heap.writePointer(area.field110,0,actor);area.field114=area.field118=1;world.global66ac48=null;world.isNativeSceneActorUnavailable=()=>false;
  world.invokeNativeAreaActivationVirtual=(receiver,captured,slot)=>{assert.equal(receiver,area,'prop must use inherited native classification');assert.equal(captured,table);seen.push(slot);};
  const before=heap.diagnostics();createNativeAreaActivation(world).exit(area);
  assert.deepEqual(seen,[0x90,0x80]);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.readPointer(area.field110,0),actor);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 });
}

for(const kind of['ground','lights','smoke'])test(`${kind} refresh retires dirty state through inherited FixRects without a starter-toy fallback`,()=>{
 const {heap,world,actor}=fixture(kind),s=actor.execution;
 Object.assign(s,{field140:10,field144:20,field148:30,field14c:40,flag3690:1});
 const before=heap.diagnostics();createNativeToySceneMembership(world).refresh(actor);
 assert.equal(s.flag3690,0);assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[10,20,30,40]);
 assert.deepEqual(heap.diagnostics(),before);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
