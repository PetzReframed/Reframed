import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeScriptAttachmentCore} from '../../web/petz/native-script-attachment-core.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeScriptSpriteConstruction} from '../../web/petz/native-script-sprite-construction.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)}),world={...heap.hostServices},calls=[];
 const make=()=>{const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x343c),'script');createNativeScriptSpriteConstruction(actor,world).construct(1);actor.execution.field3080={};return actor;};
 const actor=make(),target=make(),api=createNativeScriptAttachmentCore(world);
 world.invokeNativeScriptAttachmentCoreVirtual=(a,t,slot,...args)=>{calls.push([a,t,slot,...args]);if(slot===0x28)return{left:1,top:2,right:3,bottom:4};if(slot===0x48)return;if(slot===0x104)return api.clear(a);assert.fail(slot.toString(16));};
 return{heap,world,calls,make,actor,target,api};
}
test('attachment creates reciprocal held references and BallState rows; clear retains capacity and pose',()=>{
 const f=fixture(),s=f.actor.execution,t=f.target.execution,pose=f.heap.bytes(f.actor).slice(0x31b8,0x32ec);
 assert.equal(f.api.attach(f.actor,f.target,0,0,3,12),f.target);
 assert.equal(s.field32fc,f.target);assert.equal(s.field330c,f.target);assert.equal(t.field3320,f.actor);assert.equal(s.field3310,3);assert.equal(t.field3310,12);
 const retained=s.field329c,allocation=retained.field0;assert.equal(retained.field4,4);assert.equal(retained.field8,4);
 assert.deepEqual(f.calls.map(x=>x[2]),[0x28,0x48]);assert.equal(f.calls[0][0],f.target);assert.equal(f.calls[1][0],f.actor);
 assert.equal(f.heap.readPointer(f.heap.owner(allocation),3*16+12),f.target);
 assert.equal(f.api.clear(f.actor),f.target);assert.equal(s.field32fc,null);assert.equal(s.field330c,null);assert.equal(t.field3320,null);assert.equal(t.field3310,-1);assert.equal(retained.field4,0);assert.equal(retained.field0,allocation);assert.equal(retained.field8,4);
 assert.deepEqual(f.heap.bytes(f.actor).slice(0x31b8,0x32ec),pose);
 assert.equal(f.target.execution.field3430.field4,f.target.execution.field3430);
});
test('reverse direction uses the captured recipient table and alternate BallState reference',()=>{
 const f=fixture(),s=f.actor.execution,t=f.target.execution,original=t.field0,prior=f.world.invokeNativeScriptAttachmentCoreVirtual;
 f.world.invokeNativeScriptAttachmentCoreVirtual=(a,table,slot,...args)=>{if(slot===0x28)t.field0={address:123};return prior(a,table,slot,...args);};
 f.api.attach(f.actor,f.target,1,1,5,9);assert.equal(s.field3320,f.target);assert.equal(t.field330c,f.actor);assert.equal(s.field329c.fieldc.fieldc,f.target);assert.equal(s.field329c.field4,0);
 assert.equal(f.calls.at(-1)[1],original);assert.equal(f.calls.at(-1)[0],f.target);
 f.api.clear(f.actor);assert.equal(s.field329c.fieldc.fieldc,null);assert.equal(s.field3320,null);assert.equal(t.field330c,null);
});
test('replacing an attachment first detaches the old resource and preserves allocation growth',()=>{
 const f=fixture(),replacement=f.make(),s=f.actor.execution;
 f.api.attach(f.actor,f.target,0,0,1,6);const first=s.field329c.field0;
 f.api.attach(f.actor,replacement,0,0,4,8);assert.equal(s.field32fc,replacement);assert.equal(f.target.execution.field3320,null);assert.equal(s.field329c.field4,5);assert.equal(s.field329c.field8,5);
 assert.throws(()=>f.heap.bytes(first),/freed/);assert.equal(f.heap.readPointer(f.heap.owner(s.field329c.field0),4*16+12),replacement);
});
test('BallState reserve relocates existing intrusive rows and keeps separate alternate reference',()=>{
 const f=fixture(),other=f.make(),retained=f.actor.execution.field329c;
 f.api.ballAttach(f.actor,f.target,0,0);const first=retained.field0;
 f.api.ballAttach(f.actor,other,1,0);f.api.ballAttach(f.actor,other,0,2);
 assert.equal(retained.field4,3);assert.equal(retained.field8,3);assert.throws(()=>f.heap.bytes(first),/freed/);
 const raw=f.heap.owner(retained.field0);assert.equal(f.heap.readPointer(raw,12),f.target);assert.equal(f.heap.readPointer(raw,16+12),null);assert.equal(f.heap.readPointer(raw,32+12),other);assert.equal(retained.fieldc.fieldc,other);
 f.api.clearBall(f.actor);assert.equal(retained.field4,0);assert.equal(retained.fieldc.fieldc,null);
 for(const a of[f.target,other])assert.equal(a.execution.field3430.field4,a.execution.field3430);
});
test('unknown direction and BallState mode retain only the native primary reference',()=>{
 const f=fixture();f.api.attach(f.actor,f.target,-1,2,3,4);assert.equal(f.actor.execution.field32fc,f.target);assert.equal(f.actor.execution.field330c,null);assert.equal(f.actor.execution.field3320,null);assert.equal(f.actor.execution.field329c.field4,0);assert.deepEqual(f.calls,[]);
});
test('native failure retains completed attachment references before BallState allocation',()=>{
 const f=fixture(),s=f.actor.execution;f.world.allocateNativePetConstruction=()=>{throw{nativeCode:8};};
 assert.throws(()=>f.api.attach(f.actor,f.target,0,0,3,7),e=>e.nativeCode===8);assert.equal(s.field32fc,f.target);assert.equal(s.field330c,f.target);assert.equal(f.target.execution.field3320,f.actor);assert.equal(s.field329c.field8,4);assert.equal(s.field329c.field4,0);
});
test('a later attachment reconstructs BallState rows without reading a freed sprite left in a cleared row',()=>{
 // Clearing destroys the rows (4929b0 keeps their +c words), so a row can still
 // name a sprite that was eaten and freed. Native reconstructs the rows before
 // assigning them; the port must not resolve the stale words either.
 const f=fixture(),s=f.actor.execution,replacement=f.make();
 f.api.attach(f.actor,f.target,0,0,2,6);f.api.clear(f.actor);
 const raw=f.heap.owner(s.field329c.field0);assert.equal(s.field329c.field4,0);
 f.world.freeNativePetConstruction(f.heap.owner(f.target));assert.throws(()=>f.heap.readPointer(raw,2*16+12),/freed/);
 assert.equal(createNativeScriptAttachmentCore(f.world).attach(f.actor,replacement,0,0,2,6),replacement);
 assert.equal(s.field329c.field4,3);assert.equal(f.heap.readPointer(raw,2*16+12),replacement);assert.equal(f.heap.readPointer(raw,12),null);
});
test('the Enchanted and Haunted Box run the imported EndControlSprite 47f3a0 (+104) without a host binding',async()=>{
 const {nativeEnchantedBoxTables}=await import('../../web/petz/native-enchanted-box-construction.js'),{NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY}=await import('../../web/petz/native-enchanted-box-resource-inventory.js');
 for(const container of['Toyz/Enchanted Box.toy','Toyz/Haunted Box.toy']){
  const f=fixture(),{sha256}=NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY.find(r=>r.container===container),table=nativeEnchantedBoxTables(Object.freeze({container,sha256})).root;delete f.world.invokeNativeScriptAttachmentCoreVirtual;
  f.actor.execution.field0=table;assert.equal(f.api.invoke(f.actor,table,0x104),f.api.clear(f.actor),container);
 }
});
