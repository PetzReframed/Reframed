import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeScriptSpriteAttachment} from '../../web/petz/native-script-sprite-attachment.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),heads=new Map(),events=[];
 const actor=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.field130={field4:0};const head={};head.field4=head;head.field8=head;heads.set(a,head);for(const name of['field3b7c','field4930'])constructNativeSpriteReference(a.execution[name]);return a;};
 const owner=actor(),target=actor(),world={resolveReferenceLinkHead:a=>heads.get(a),getNativeScriptSpriteAttachmentStackBytes:n=>new Uint8Array(n).fill(0xa5),clearNativeScriptSpriteAttachment47f3a0:a=>{events.push('clear');a.execution.field32fc=null;},addNativeAttachmentToCurrentArea:(_manager,a,index)=>{assert.equal(a,target);assert.equal(index,-1);events.push('scene');}};
 return{heap,owner,target,heads,events,world,api:createNativeScriptSpriteAttachment(world)};
}
test('actual null held-pointer exits before detached-body, scene or RNG services',()=>{const f=fixture();delete f.world.clearNativeScriptSpriteAttachment47f3a0;f.api.drop(f.owner,-1,0x29a);assert.deepEqual(f.events,[]);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('held getter reload may become null; native clear still runs before owner classification',()=>{
 const f=fixture();let reads=0;f.world.invokeNativeScriptSpriteAttachmentVirtual=(a,t,slot)=>{f.events.push(slot);if(slot===0x100)return ++reads===1?f.target:null;if(slot===0x10)return 0;throw Error('unexpected');};
 f.api.drop(f.owner,-1,0x29a);assert.deepEqual(f.events,[0x100,0x100,'clear',0x10]);
});
test('nonnull target preserves native drop/scene order and retained owner-target links',()=>{
 const f=fixture();f.owner.execution.field32fc=f.target;
 f.world.invokeNativeScriptSpriteAttachmentVirtual=(a,t,slot)=>{f.events.push(slot);if(slot===0x100)return a.execution.field32fc;if(slot===0x1c||slot===0x20)return 0;if(slot===0x10)return 1;if(slot===0x374)return -32;throw Error('unexpected');};
 f.api.drop(f.owner,-1,0x29a);
 assert.deepEqual(f.events,[0x100,0x100,'clear',0x1c,0x20,'scene',0x10,0x374]);
 assert.equal(f.target.execution.field3b7c.fieldc,f.owner);assert.equal(f.target.execution.field3b8c,3);assert.equal(f.owner.execution.field4930.fieldc,f.target);
 assert.equal(f.heads.get(f.target).field4,f.owner.execution.field4930);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('explicit velocity uses shared random direction only for sentinel angle',()=>{
 const f=fixture();f.owner.execution.field32fc=f.target;let draws=0;
 f.world.nextRandom=()=>{draws++;return 1020;};
 f.world.invokeNativeScriptSpriteAttachmentVirtual=(a,t,slot,...args)=>{f.events.push([slot,...args]);if(slot===0x100)return a.execution.field32fc;if([0x1c,0x20,0x26c,0x270,0x10].includes(slot))return 0;if(slot===0x280||slot===0x288)return 0;throw Error('unexpected');};
 f.api.drop(f.owner,17,0x29a);assert.ok(f.events.some(e=>Array.isArray(e)&&e[0]===0x280&&e[1]===17));assert.ok(f.events.some(e=>Array.isArray(e)&&e[0]===0x288&&e[1]===127));assert.equal(draws,1);
});

test('native failure assigning the final owner link retires only the temporary reference',()=>{
 const f=fixture(),error=Object.assign(new Error('link'),{nativeCode:9});f.owner.execution.field32fc=f.target;let targetLinks=0;
 f.world.resolveReferenceLinkHead=resource=>{if(resource===f.target&&++targetLinks===2)throw error;return f.heads.get(resource);};
 f.world.invokeNativeScriptSpriteAttachmentVirtual=(a,t,slot)=>slot===0x100?a.execution.field32fc:slot===0x10?1:slot===0x374?70:0;
 assert.throws(()=>f.api.drop(f.owner,-1,0),e=>e===error);
 assert.equal(f.target.execution.field3b7c.fieldc,f.owner);assert.equal(f.target.execution.field3b8c,0);
 assert.equal(f.owner.execution.field4930.fieldc,f.target);assert.equal(f.heads.get(f.target).field4,f.heads.get(f.target));assert.equal(f.heap.stackDiagnostics().frames,0);
});
// MouseSprite::HandleSpriteDestroyed 4cc240 runs inside ~AlpoSprite 4a6bf0, after it has published AlpoSprite's own
// table (EXE 5b5510): +1c and +20 are both 4b2670 there, so the removed sprite is neither a Mouse nor a toy.
test('a Mouse drops a held sprite inside its destructor: no holder or speed change, back to the current Area',()=>{
 const f=fixture();f.owner.execution.field0=NATIVE_MOUSE_SPRITE_TABLES.root;f.target.execution.field0={address:0x5b5510};f.owner.execution.field32fc=f.target;
 f.api.drop(f.owner,-1,666);
 assert.deepEqual(f.events,['clear','scene']);assert.equal(f.target.execution.field3b7c.fieldc,null);assert.equal(f.owner.execution.field4930.fieldc,null);assert.equal(f.heap.stackDiagnostics().frames,0);
});
