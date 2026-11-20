import test from 'node:test';
import assert from 'node:assert/strict';
import {runAlley} from './native-lnz-heap.test.mjs';
import {createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
import {createNativeAdoptionBackgroundConstruction,nativeAdoptionBackgroundKind} from '../../web/petz/native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundInitialization} from '../../web/petz/native-adoption-background-initialization.js';

test('original ENV background and nested post load original SPRs and join the real current scene',context=>runAlley(context,true,true,async({world,heap,adoption,libraries})=>{
 world.getNativeBackgroundLoadInfoStackBytes=()=>new Uint8Array(0x430).fill(0xa5);
 const module=adoption.modules[0],source=libraries.clone(createBorrowedNativeResourceLibrary([module])),scene=world.global66a810.field4.fieldc,before=scene.field114;
 const actor=createNativeAdoptionBackgroundConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module);
 createNativeAdoptionBackgroundInitialization(world).initialize(actor,source);
 const child=actor.execution.field3c6c;
 assert.equal(nativeAdoptionBackgroundKind(child.execution.field0),'post');assert.equal(child.execution.field3c74,actor);
 assert.equal(scene.field114,before+2);
 for(const target of [actor,child]){
  const s=target.execution;assert.equal(s.field0.module,module);assert.equal(s.field3b58.fieldc,scene);assert.equal(s.field3c24.field110,1);assert.equal(s.field3c24.field112,0);assert.equal(s.field3c24.field0.module,module);assert.equal(s.field3c24.field0.rva,0x5948);assert.equal(s.field3c24.field8.rva,0x5924);assert.ok(s.field3c24.field148.field88>0);assert.notEqual(s.field4,source);assert.deepEqual(Array.from(libraries.handles(s.field4)),[module,null]);
 }
 assert.notEqual(actor.execution.field4,child.execution.field4);
 assert.equal(actor.execution.field3b6c,-50000);assert.equal(child.execution.field3b6c,20000);assert.equal(child.execution.field3c6c,192);assert.equal(child.execution.field3c70,144);
 libraries.deleteLibrary(source,1);
 assert.deepEqual(Array.from(libraries.handles(actor.execution.field4)),[module,null]);assert.deepEqual(Array.from(libraries.handles(child.execution.field4)),[module,null]);assert.equal(adoption.diagnostics().outstandingLoads,0);
}));
