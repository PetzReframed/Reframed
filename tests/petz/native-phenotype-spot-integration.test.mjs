import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {nativeLnzFurAllocationView} from '../../web/petz/native-lnz-fur-storage.js';
import {createNativePhenotypeMixHelpers} from '../../web/petz/native-phenotype-mix-helpers.js';
import {createNativePhenotypeMixPaint} from '../../web/petz/native-phenotype-mix-paint.js';
import {createNativeTextureStorage,NATIVE_TEXTURE_VTABLE,NATIVE_TEXTURE_LINK_VTABLE} from '../../web/petz/native-texture-ownership.js';
import {NativeRandom} from '../../web/petz/goal-selection.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),random=new NativeRandom(1),seeds=[],world={...heap.hostServices,getNativePhenotypeMixSpotStackBytes:n=>new Uint8Array(n),getNativePhenotypeColorAreaStackBytes:n=>new Uint8Array(n),getNativePhenotypeMixPaintStackBytes:n=>new Uint8Array(n),getNativePhenotypeTextureLookupStackBytes:n=>new Uint8Array(n),srand:n=>{seeds.push(n);random.reseed(n);},nextRandom:()=>random.next(),timeGetTime:()=>1700},allocate=world.allocateNativePetConstruction,make=()=>createNativeLnzStorage(heap,allocate(0x1ec8c),0,0x1ec8c),receiver=make(),source=make(),helper=createNativePhenotypeMixHelpers(world),paint=createNativePhenotypeMixPaint(world,helper.invoke);
 receiver.field0={address:0x5aa99c};receiver.field1ebfc={field4c:100,field50:100,field74:19};receiver.field8=source.field8=2;
 function makeFur(owner){const f=nativeLnzFurAllocationView(allocate(0xb0),'fur');f.field0=owner;f.field4.fill(-1);f.field2c.fill(-1);for(const name of['field94','fielda0']){f[name].field0=nativeLnzFurAllocationView(allocate(8),'ints');f[name].field4=f[name].field8=2;}f.fielda0.field0.fill(-1);owner.field3214=f;return f;}
 const own=makeFur(receiver),fur=makeFur(source);own.field94.field0.fill(14);Object.assign(own.field68,{field0:nativeLnzFurAllocationView(allocate(16),'ints'),field4:0,field8:2});
 const texture=createNativeTextureStorage(allocate(0x144));texture.field0=NATIVE_TEXTURE_VTABLE;texture.field124=null;Object.assign(texture.field128,{field0:NATIVE_TEXTURE_LINK_VTABLE,field4:texture.field128,field8:texture.field128,fieldc:null});
 for(const owner of[receiver,source]){const p=allocate(4);heap.writePointer(p,0,texture);Object.assign(owner.field8cc,{field0:p,field4:1,field8:1});}
 const output=allocate(288);paint.construct(output,2);Object.assign(receiver.field8dc[0].field8,{field0:output,field4:0,field8:2});
 function sourcePaint(color){const p=allocate(144);paint.construct(p,1);const d=new DataView(p.buffer,p.byteOffset);d.setInt32(0x34,0,true);d.setInt32(0x38,color,true);d.setInt32(0x48,-1,true);Object.assign(source.field8dc[0].field8,{field0:p,field4:1,field8:1});return p;}
 function run(){const before=heap.diagnostics();helper.invoke(receiver,receiver.field0,0x94,source);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,0);assert.deepEqual(seeds,[19,100]);assert.equal(random.state,new NativeRandom(100).state);}
 return{heap,world,allocate,receiver,source,own,fur,texture,sourcePaint,run};
}
test('actual94 individual ball and ungrouped paint compose3c/5c/60 with shared RNG and exact temporary cleanup',()=>{
 const f=fixture();f.fur.field4[0]=1;f.fur.field94.field0.set([14,0]);f.source.fielddfd4.set([37,20]);f.receiver.fieldd7d4[0]=12;f.sourcePaint(37);f.run();
 assert.equal(f.receiver.fieldd7d4[0],32);assert.equal(f.receiver.fieldf7d4[0],7);assert.equal(f.own.field68.field4,1);assert.deepEqual([...f.own.field68.field0.slice(0,2)],[0,0]);const vector=f.receiver.field8dc[0].field8;assert.equal(vector.field4,1);const b=f.heap.bytes(vector.field0),d=new DataView(b.buffer,b.byteOffset);assert.equal(d.getInt32(0x38,true),37);assert.equal(d.getInt32(0x48,true),7);assert.equal(d.getInt32(0x34,true),0);assert.equal(f.heap.readPointer(f.receiver.field8cc.field0,0),f.texture);
});
test('actual94 marking ball and paint compose native area preservation and owned paint storage',()=>{
 const f=fixture(),raw=f.allocate(56),row=nativeLnzFurAllocationView(raw,'markings')[0],balls=f.allocate(4),refs=f.allocate(12);row.field0=0;row.field34=47;Object.assign(row.field10,{field0:balls,field4:1,field8:1});Object.assign(row.field1c,{field0:refs,field4:1,field8:1});Object.assign(row.field28,{field0:refs,field4:1,field8:1});Object.assign(f.fur.field80,{field0:raw,field4:1,field8:1});f.receiver.field74[0]=1;f.receiver.fieldd7d4[0]=25;f.sourcePaint(58);f.run();
 assert.equal(f.receiver.fieldd7d4[0],45);assert.equal(f.receiver.fieldf7d4[0],8);assert.equal(f.own.field68.field4,1);assert.deepEqual([...f.own.field68.field0.slice(0,2)],[0,0]);const vector=f.receiver.field8dc[0].field8;assert.equal(vector.field4,1);const b=f.heap.bytes(vector.field0),d=new DataView(b.buffer,b.byteOffset);assert.equal(d.getInt32(0x38,true),58);assert.equal(d.getInt32(0x48,true),8);assert.equal(d.getInt32(0x34,true),0);
});
