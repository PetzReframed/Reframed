import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeBallzDrawing} from '../web/native-ballz-drawing.js';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {prepareNativeBallzStorage} from '../web/native-ballz-storage.js';
function fixture(count=1){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},alloc=n=>world.allocateNativePetConstruction(n),record=n=>createNativeHeapRecordViews(heap,alloc(n)).record(0,n);
 const ballz=prepareNativeBallzStorage(heap,alloc(0xb220)),model=record(0x1e274),state=record(0x134),frame=record(0x550),shell=record(8),retained=record(0x20);
 ballz.field184=model;ballz.field150=count;ballz.field10c0=0;ballz.field9a20.set([0,1]);Object.assign(model,{field874:-1,field878:-1,field894:-1,field8a0:-1,field8a4:-1,field8a8:-1,field8ac:-1});
 const points=alloc(Math.max(count*10,1));heap.writePointer(frame,0x544,points);Object.defineProperty(frame,'field544',{get:()=>heap.readPointer(frame,0x544)});heap.writePointer(state,0xe4,retained);
 const events=[];world.getNativeBallzDrawingStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeBallzDrawingCartesian=(a,b,p)=>{events.push('Cartesian');return frame;};world.getShell=()=>shell;
 const bounds={field0:10,field4:20,field8:40,fieldc:60},actor={},destination={};
 const api=createNativeBallzDrawing(world),run=()=>api.draw(actor,ballz,destination,bounds,state);
 const word=(p,o,v)=>{const bytes=heap.bytes(p);new DataView(bytes.buffer,bytes.byteOffset,bytes.length).setInt16(o,v,true);};
 const byte=(p,o,v)=>{heap.bytes(p)[o]=v;};
 return {heap,world,ballz,model,state,frame,shell,retained,events,points,bounds,api,run,word,byte};
}
test('empty drawing bounds still acquire actual Cartesian state before returning',()=>{
 const f=fixture();f.bounds.field8=10;f.run();assert.deepEqual(f.events,['Cartesian']);
});
test('zero-radius branch clears actual flags and resets first-sort flag only after sorting',()=>{
 const f=fixture();f.byte(f.ballz,0x78e8,1);f.byte(f.ballz,0x9014,99);f.run();assert.equal(f.heap.bytes(f.ballz)[0x9014],0);assert.equal(f.heap.bytes(f.ballz)[0x78e8],0);
});
test('raster preparation failure stops after prefix, without publishing drawn marker',()=>{
 const f=fixture();f.word(f.frame,0x144,3);f.world.prepareNativeBallzPen458740=()=>{throw new Error('prepareNativeBallzPen458740 failure');};assert.throws(f.run,/prepareNativeBallzPen458740/);assert.equal(f.heap.bytes(f.ballz)[0x9014],0);
});
test('shared XColor, live rectangle, color-band shading and completed marker follow raster call',()=>{
 const f=fixture();f.word(f.frame,0x144,3);f.word(f.points,0,4);f.word(f.points,2,7);f.model.fieldd7d4=18;f.ballz.fielda220[0]=6;f.model.fielde7d4=25;
 let pen;f.world.prepareNativeBallzPen458740=(a,b,p,state,frame,index)=>{pen=p;assert.equal(index,0);assert.equal(p.field4,19);assert.equal(p.field8,25);assert.deepEqual([p.field20,p.field24,p.field28,p.field2c],[11,24,17,30]);};
 f.world.drawNativeSurfaceCircle467500=(destination,p)=>{assert.equal(p,pen);assert.equal(f.heap.bytes(f.ballz)[0x9014],0);return false;};f.run();assert.equal(f.heap.bytes(f.ballz)[0x9014],1);
});
test('only failed temporary construction unwinds its allocation and completed member vectors',()=>{
 const f=fixture(0);f.byte(f.state,0xe8,1);const allocate=f.world.allocateNativePetConstruction,free=f.world.freeNativePetConstruction,allocated=[],released=[];
 f.world.allocateNativePetConstruction=n=>{if(allocated.length===2)throw Object.assign(new Error('native ctor failure'),{nativeCode:7});const p=allocate(n);allocated.push(p);return p;};
 f.world.freeNativePetConstruction=p=>{released.push(p);free(p);};assert.throws(f.run,/native ctor failure/);assert.deepEqual(released,[allocated[1],allocated[0]]);
});
test('later temporary initialization error preserves native absence of destructor unwind',()=>{
 const f=fixture(0);f.byte(f.state,0xe8,1);const free=f.world.freeNativePetConstruction;let freed=0;
 f.world.freeNativePetConstruction=p=>{freed++;free(p);};f.world.initializeNativeSurfacePlatform43d970=()=>{throw Object.assign(new Error('platform failure'),{nativeCode:9});};
 assert.throws(f.run,/platform failure/);assert.equal(freed,0);
});

test('attached ball drawing indexes the full retained array when its pointer resolves to a narrow first-row view',()=>{
 for(const offset of [0,8]){const f=fixture(2),raw=f.world.allocateNativePetConstruction(offset+32),views=createNativeHeapRecordViews(f.heap,raw),first=views.record(offset,16),resource=f.world.allocateNativePetConstruction(4),table={address:0x1234};
  f.heap.writePointer(f.retained,0,first);f.retained.field4=2;assert.equal(f.heap.bytes(f.heap.readPointer(f.retained,0)).length,16);
  f.heap.writePointer(raw,offset+28,resource);f.heap.writePointer(resource,0,table);f.byte(f.model,0x35cd,1);let drawn=0;
  f.world.invokeNativeBallzDrawingVirtual=(actor,value,captured,slot,destination,part)=>{assert.equal(value,resource);assert.equal(captured,table);assert.equal(slot,0x70);assert.equal(part,0);drawn++;};
  f.run();assert.equal(drawn,1);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('attached ball lookup still rejects an index beyond the owned array allocation',()=>{
 const f=fixture(2),raw=f.world.allocateNativePetConstruction(16),first=createNativeHeapRecordViews(f.heap,raw).record(0,16);f.heap.writePointer(f.retained,0,first);f.retained.field4=2;f.byte(f.model,0x35cd,1);
 assert.throws(f.run,/in-bounds pointer access/);
});


test('native Cartesian failure retires only automatic drawing storage; host failure retains the diagnostic frame',()=>{for(const native of[true,false]){const f=fixture(),before=f.heap.diagnostics(),error=Object.assign(Error('Cartesian'),native?{nativeCode:7}:{});f.world.getNativeBallzDrawingCartesian=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.deepEqual(f.heap.diagnostics(),before);}});
test('native raster failure releases automatic storage without publishing the drawn marker',()=>{const f=fixture(),error=Object.assign(Error('raster'),{nativeCode:7});f.word(f.frame,0x144,3);f.world.prepareNativeBallzPen458740=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.bytes(f.ballz)[0x9014],0);});
