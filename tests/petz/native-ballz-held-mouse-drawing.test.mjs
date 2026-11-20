import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {prepareNativeBallzStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeBallzDrawing} from '../../web/petz/native-ballz-drawing.js';
import {createNativeMouseSpriteConstruction} from '../../web/petz/native-mouse-sprite-construction.js';

// A cat holding the caught Family Room Mouse retains it in a ball. The Ballz loop calls the Mouse's +70:
// MouseSprite table 5b7124 +70 is XSprite::DrawStacked 48d230 (this->+74(this+140, this+140, port, flags)) and
// +74 is MouseSprite::Draw 4cbdc0 (ScriptSprite 481bb0, the Mouse's own BallState). Before the fix the game
// stopped with "requires invokeNativeBallzDrawingVirtual for EXE table 5b7124 slot 70".
test('Ballz retained Mouse uses DrawStacked then MouseSprite::Draw over its own BallState',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativeFrameActorDrawingStackBytes:n=>new Uint8Array(n)},alloc=n=>world.allocateNativePetConstruction(n),record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n);
 const mouse=createNativeMouseSpriteConstruction(world).construct(alloc(0x3dd4)),s=mouse.execution,mouseBallz={};
 Object.assign(s,{field140:11,field144:22,field148:33,field14c:44,field3080:mouseBallz});
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),state=record(0x134),frame=record(0x550),shell=record(8),retained=record(0x20),refs=alloc(16),points=alloc(10),destination={};
 ballz.field184=model;ballz.field150=1;ballz.field10c0=0;ballz.field9a20[0]=0;Object.assign(model,{field874:-1,field878:-1,field894:-1,field8a0:-1,field8a4:-1,field8a8:-1,field8ac:-1});heap.bytes(model)[0x35cc]=1;
 heap.writePointer(frame,0x544,points);Object.defineProperty(frame,'field544',{get:()=>heap.readPointer(frame,0x544)});heap.writePointer(state,0xe4,retained);heap.writePointer(retained,0,refs);retained.field4=1;heap.writePointer(refs,12,mouse);
 world.getNativeBallzDrawingStackBytes=n=>new Uint8Array(n);world.getNativeBallzDrawingCartesian=()=>frame;world.getShell=()=>shell;
 const drawn=[];world.drawNativeBallz459140=(receiver,resource,out,bounds,mouseState)=>{drawn.push(receiver);assert.equal(receiver,mouse);assert.equal(resource,mouseBallz);assert.equal(out,destination);assert.deepEqual([bounds.field0,bounds.field4,bounds.field8,bounds.fieldc],[11,22,33,44]);assert.equal(mouseState.field0,s.field31b8);};
 createNativeBallzDrawing(world).draw({},ballz,destination,{field0:0,field4:0,field8:50,fieldc:60},state);
 assert.equal(drawn.length,1);assert.equal(heap.stackDiagnostics().frames,0);
});
