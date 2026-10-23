import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetProximityBiorhythm} from '../web/native-pet-proximity-biorhythm.js';
import {createNativePetBiorhythmUpdate} from '../web/native-pet-biorhythm-update.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {nativePetzInfoTraits} from '../web/native-petz-info-storage.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from '../web/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),peer=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};
 const traits=nativePetzInfoTraits(alloc(396));for(const t of traits){t.field0={address:0x5a95bc};t.field4=98;t.field1c=0;}peer.execution.field4b64={field9b0:{field0:traits}};
 const c=createNativeHeapRecordViews(heap,alloc(16));for(const at of[0,4,8,12])c.pointers.add(at);const head=c.record(0,16);head.field4=head;head.field8=head;head.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;head.fieldc=null;
 const world={...heap.hostServices},links=createNativeReferenceLink(world),events=[],chances=[];let captured;
 world.invokeNativePetProximityVirtual=(a,t,s,...args)=>{if(s===0x424){captured=args[0];captured.fieldc=peer;links.link(captured,head);return 1;}if(s===0x328){const out=args[0];[0,4,8,12].forEach((n,i)=>out['field'+n.toString(16)]=[0,0,10,10][i]);return out;}if(s===0x2b8){events.push(args[0]);return chances.shift();}throw Error('unknown');};
 const traitsApi=createNativePetBiorhythmUpdate(world),api=createNativePetProximityBiorhythm(world,(t,table,slot,amount)=>{assert.equal(slot,20);assert.equal(table,t.field0);traitsApi.setTrait(t,(t.field4+amount)|0);});
 return{heap,actor,peer,traits,world,api,head,events,chances,ref:()=>captured};
}
test('overlap applies independent20%/1% short circuit, clamps actual trait rows and retires ring inline',()=>{const f=fixture();f.chances.push(1,0,1);f.api.affect(f.actor,1);assert.deepEqual(f.events,[20,20,1]);assert.equal(f.traits[3].field4,100);assert.equal(f.traits[5].field4,100);assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);});
test('false low BYTE uses only two1% checks and increment1',()=>{const f=fixture();f.chances.push(1,1);f.api.affect(f.actor,256);assert.deepEqual(f.events,[1,1]);assert.equal(f.traits[3].field4,99);assert.equal(f.traits[5].field4,99);});
test('touching rectangle edges do not consume randomness or modify traits',()=>{for(const rect of[[10,0,20,10],[0,10,10,20],[-10,0,0,10],[0,-10,10,0]]){const f=fixture(),base=f.world.invokeNativePetProximityVirtual;f.world.invokeNativePetProximityVirtual=(a,t,s,...args)=>{if(s===0x328&&args[1]===f.peer){[0,4,8,12].forEach((n,i)=>args[0]['field'+n.toString(16)]=rect[i]);return args[0];}return base(a,t,s,...args);};f.api.affect(f.actor,1);assert.deepEqual(f.events,[]);assert.equal(f.traits[3].field4,98);assert.equal(f.head.field4,f.head);}});
test('peer captured before rectangle callback despite reference target mutation',()=>{const f=fixture(),base=f.world.invokeNativePetProximityVirtual;let calls=0;f.world.invokeNativePetProximityVirtual=(a,t,s,...args)=>{if(s===0x328){if(++calls===1)f.ref().fieldc=null;else assert.equal(args[1],f.peer);}return base(a,t,s,...args);};f.chances.push(1,1);f.api.affect(f.actor,1);assert.equal(f.traits[5].field4,100);});
test('native exception during chance unwinds actual nonempty reference ring',()=>{const f=fixture(),base=f.world.invokeNativePetProximityVirtual;f.world.invokeNativePetProximityVirtual=(a,t,s,...args)=>{if(s===0x2b8)throw{nativeCode:17};return base(a,t,s,...args);};assert.throws(()=>f.api.affect(f.actor,1),e=>e.nativeCode===17);assert.equal(f.head.field4,f.head);assert.equal(f.head.field8,f.head);});
test('selector success with null peer uses destructor branch without rectangles',()=>{const f=fixture();f.world.invokeNativePetProximityVirtual=(a,t,s,ref)=>{assert.equal(s,0x424);ref.fieldc=null;return 1;};f.api.affect(f.actor,1);assert.deepEqual(f.events,[]);});

test('second increment reloads peer PetzInfo trait allocation after first callback',()=>{const f=fixture(),replacement=nativePetzInfoTraits(f.heap.hostServices.allocateNativePetConstruction(396));for(const t of replacement){t.field0={address:0x5a95bc};t.field4=10;t.field1c=0;}f.chances.push(1,1);const actual=createNativePetBiorhythmUpdate(f.world);let n=0;createNativePetProximityBiorhythm(f.world,(t,table,slot,amount)=>{actual.setTrait(t,(t.field4+amount)|0);if(++n===1)f.peer.execution.field4b64={field9b0:{field0:replacement}};}).affect(f.actor,1);assert.equal(f.traits[3].field4,100);assert.equal(f.traits[5].field4,98);assert.equal(replacement[5].field4,15);});
