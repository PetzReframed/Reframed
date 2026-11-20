import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';
import {createNativeScriptAttachmentCore} from '../../web/petz/native-script-attachment-core.js';
import {createNativeHeapFrameGeometry} from '../../web/petz/native-heap-frame-geometry.js';
import {createNativeBallzInitialization} from '../../web/petz/native-ballz-initialization.js';
import {prepareNativeBallzStorage,nativeBallzFrameStorage} from '../../web/petz/native-ballz-storage.js';
import {nativeActorRetainedView} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,nativeReferenceRow,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativeBallzDestruction} from '../../web/petz/native-ballz-destruction.js';
for(const prepublished of [false,true])for(const ball of [0,51])test(`actual retained attach ball${ball} rawFirst${prepublished}, cache copy, clear and destruction`,()=>{
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n)};
 w.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
 const make=()=>createNativeMouseSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3dd4)),host=make(),toy=make();
 if(prepublished){const old=host.execution.field329c.field0;w.freeNativePetConstruction(old);const raw=w.allocateNativePetConstruction(16);host.execution.field329c.field0=raw;host.execution.field329c.field4=0;host.execution.field329c.field8=1;}
 const core=createNativeScriptAttachmentCore(w);if(prepublished)core.ballAttach(host,toy,0,0);core.ballAttach(host,toy,0,ball);
 assert.ok(h.readPointer(h.owner(host.execution.field329c.field0),ball*16+12)===toy,'source retained resource');
 const node=prepareNativeBallzStorage(h,w.allocateNativePetConstruction(0xb220));createNativeBallzInitialization(null,w).construct(node,null);host.execution.field3080=node;
 const geometry=createNativeHeapFrameGeometry(w).hostServices;
 geometry.copyCartesianPoseRetainedState(host,h.token(host.execution.field3168),h.token(host.execution.field329c));
 assert.ok(h.readPointer(h.owner(host.execution.field3168.field0),ball*16+12)===toy,'intermediate copied resource');
 for(let slot=0;slot<4;slot++){
 const frameRaw=w.allocateNativePetConstruction(0x550),frame=nativeBallzFrameStorage(frameRaw);frame.field544=null;
 const owner=w.allocateNativePetConstruction(0x1c),list=nativeActorRetainedView(owner);list.field0=w.allocateNativePetConstruction(prepublished?64*16:0);list.field4=0;list.field8=prepublished?64:0;constructNativeSpriteReference(list.fieldc);frame.fieldf4=h.token(owner);node.field10cc[slot]=frameRaw;
 geometry.copyCartesianPoseRetainedState(host,h.token(owner),h.token(host.execution.field3168));
 assert.equal(list.field4,ball+1);assert.ok(h.readPointer(h.owner(list.field0),ball*16+12)===toy,'actual retained resource');
 }
 core.clear(host);assert.equal(host.execution.field329c.field4,0);
 w.freeNativePetConstruction(host.execution.field329c.field0);host.execution.field329c.field0=null;
 const copied=host.execution.field3168;for(let i=0;i<copied.field4;i++)createNativeReferenceLink(w).destroy(nativeReferenceRow(copied.field0,i),0);
 w.freeNativePetConstruction(copied.field0);copied.field0=null;
 createNativeBallzDestruction(w).deleteBallz(node,1);
 assert.equal(toy.execution.field3320,null);
});

test('geometry alone preserves canonical raw-first destination and skips freed spare slots',()=>{
 const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),w={...h.hostServices,getNativeRegionAddStackBytes:n=>new Uint8Array(n)};w.resolveReferenceLinkHead=(a,o)=>(a.execution??a)['field'+o.toString(16)];
 const make=()=>createNativeMouseSpriteConstruction(w).construct(w.allocateNativePetConstruction(0x3dd4)),actor=make(),toy=make(),links=createNativeReferenceLink(w);
 const list=capacity=>{const raw=w.allocateNativePetConstruction(0x1c),view=nativeActorRetainedView(raw);view.field0=w.allocateNativePetConstruction(capacity*16);view.field4=0;view.field8=capacity;constructNativeSpriteReference(view.fieldc);return{raw,view};};
 const source=list(4),dest=list(64),row=constructNativeSpriteReference(nativeReferenceRow(source.view.field0,0));links.assign(row,toy);source.view.field4=1;
 const freed=w.allocateNativePetConstruction(16);h.writePointer(source.view.field0,3*16+12,freed);h.writePointer(dest.view.field0,63*16+12,freed);w.freeNativePetConstruction(freed);
 createNativeHeapFrameGeometry(w).hostServices.copyCartesianPoseRetainedState(actor,h.token(dest.raw),h.token(source.raw));
 assert.equal(dest.view.field4,1);assert.ok(h.readPointer(h.owner(dest.view.field0),12)===toy,'geometry destination kept exact resource');
 links.destroy(nativeReferenceRow(source.view.field0,0),0);w.freeNativePetConstruction(source.view.field0);links.destroy(nativeReferenceRow(dest.view.field0,0),0);w.freeNativePetConstruction(dest.view.field0);
});
