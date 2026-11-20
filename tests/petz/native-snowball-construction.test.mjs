import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallKind} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallUpdate} from '../../web/petz/native-adoption-ball-update.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {nativeSnowballFilmstripTables} from '../../web/petz/native-snowball.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativeSnowballStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},module=NATIVE_TOY_RESOURCE_INVENTORY.find(x=>x.container==='Toyz/Snowballz.toy'),raw=world.allocateNativePetConstruction(0x3cac),actor=createNativeAdoptionBallConstruction(world).construct(raw,'snwb',module);return{heap,world,module,raw,actor,s:actor.execution};}
test('original Snowball constructor owns its exact head and writes only its specified tail bytes',()=>{const f=fixture(),{s,raw}=f;assert.equal(nativeAdoptionBallKind(s.field0),'snwb');assert.equal(s.field0.rva,0x4520);assert.equal(s.field3430.field0.rva,0x44ec);assert.equal(s.field364c.field0.rva,0x44dc);assert.equal(s.field3ca0.field0.rva,0x44cc);assert.equal(s.field130.field4+0x130,0x3ca0);assert.equal(s.field3434.field4+0x3434,0x3ca0);assert.equal(s.field3ca0.field4,s.field3ca0);assert.equal(s.field3ca0.field8,s.field3ca0);assert.equal(s.field3c60,null);assert.equal(s.field366c,5);for(const n of[0x366a,0x365c,0x365d])assert.equal(raw[n],0);assert.equal(s.flag3c94,1);assert.equal(s.field3c9c,0);assert.ok(raw.subarray(0x3c64,0x3c94).every(n=>n===0xa5));assert.ok(raw.subarray(0x3c95,0x3c9c).every(n=>n===0xa5));const pet={};s.field3c8c=pet;assert.equal(f.heap.readPointer(f.actor,0x3c8c),pet);s.flag3c94=0;assert.deepEqual([...raw.subarray(0x3c94,0x3c98)],[0,0xa5,0xa5,0xa5]);});
test('canonical Snowball and module film deletion retires actual resources, head observers and actor allocation',()=>{for(const flags of[0,1]){const f=fixture(),s=f.s,ref=constructNativeSpriteReference({});ref.fieldc=f.actor;createNativeReferenceLink(f.world).link(ref,s.field3ca0);const film=createNativeTextureBitmap(f.world).construct(f.world.allocateNativePetConstruction(0x150),null),tables=nativeSnowballFilmstripTables(f.module);film.field0=tables.root;film.field8=tables.texture;s.field3c24=film;const table=s.field0;s.field0={};createNativeActorDeletion(f.world).invoke(f.actor,table,0,flags);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,flags?0:1);assert.equal(f.heap.stackDiagnostics().frames,0);}});
test('Snowball captured Host update retains automatic frame around inherited child continuation and refreshes twice',()=>{const f=fixture(),{world,s,actor}=f,host=s.field3430.field0,foreign={},events=[],intent={kind:'test-child'};s.field3c98=4;world.runNativeToyAlpoUpdate=()=>{s.field0=foreign;return(function*(){events.push('base');yield intent;events.push('resumed');})();};world.invokeUnknownNativeToyUpdateVirtual=(_a,t,slot)=>{assert.equal(t,foreign);events.push(slot);if(slot===0x21c)return null;assert.equal(slot,0x1f8);};const task=createNativeAdoptionBallUpdate(world).invokeTask(actor,host,8);assert.deepEqual(task.next(),{value:intent,done:false});assert.equal(f.heap.stackDiagnostics().bytes,44);assert.deepEqual(events,['base']);assert.equal(task.next().done,true);assert.deepEqual(events,['base','resumed',0x1f8,0x21c,0x1f8]);assert.equal(f.heap.stackDiagnostics().frames,0);});

test('Snowball growth chance uses the inherited CRT draw and strict percent boundary through shared dispatch',()=>{
 const f=fixture(),api=createNativeToyUpdateVirtuals(f.world),values=[196,200,32767];let count=0;
 f.world.nextRandom=()=>{count++;return values.shift();};
 assert.equal(api(f.actor,f.s.field0,0x2b8,50),1);
 assert.equal(api(f.actor,f.s.field0,0x2b8,50),0);
 assert.equal(api(f.actor,f.s.field0,0x2b8,92),1);
 assert.equal(count,3);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
