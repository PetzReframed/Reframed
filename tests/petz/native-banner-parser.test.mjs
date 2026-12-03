import test from 'node:test';import assert from 'node:assert/strict';
import {restoredCounterpartText} from '../../web/petz/native-restored-counterpart-text.js';
import {createNativeBannerParser} from '../../web/petz/native-banner-parser.js';
import {createNativeBannerCrt} from '../../web/petz/native-banner-crt.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
const encode=s=>new TextEncoder().encode(s+'\0'),string=b=>new TextDecoder().decode(b.subarray(0,b.indexOf(0)));
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xcd)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const raw=alloc(12),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const vector=views.record(0,12);vector.field0=null;vector.field4=0;vector.field8=0;
 const scratch=new Uint8Array(0xa64).fill(0x5a),events=[];
 const world={...heap.hostServices,getNativeBannerParseScratch:size=>{assert.equal(size,0xa64);return scratch;},...createNativeBannerCrt({locale:'C'}).hostServices,getShlGlobals:()=>({field518:'module'}),loadStringA:(module,id,b,max)=>{assert.equal(module,'module');assert.equal(max,0x800);events.push(id);b.set(encode('resource'+id));},nativeBannerDiagnostic:(...a)=>events.push(a)};
 return {heap,vector,scratch,events,world,api:createNativeBannerParser(world)};}
test('literal restored banners preserve the sentence and weights without looking up a translated numeric ID',()=>{
 const f=fixture(),area={field0:{module:{container:'Area/Arabia.env'}}},world={restoredRoomSet:{Arabia:{}}};
 const source=restoredCounterpartText(world,area).banner;
 f.api.parse(encode(source),f.vector,true);assert.deepEqual(f.events,[]);assert.equal(f.vector.field4,2);
 const backing=f.heap.bytes(f.vector.field0);
 for(const [i,line] of source.trimEnd().split('\r\n').entries()){
  const fields=line.split('\t'),record=backing.subarray(0x240*i,0x240*(i+1)),data=new DataView(record.buffer,record.byteOffset,record.length);
  assert.equal(string(record),fields[0]);assert.equal(string(record.subarray(0x104)),fields[1]);
  assert.deepEqual(Array.from({length:14},(_,n)=>data.getInt32(0x208+n*4,true)),fields.slice(2).map(Number));
 }
});
const row=(id,n=1)=>`${id}\tname\t${Array.from({length:14},(_,i)=>i+n).join('\t')}`;
test('real shared vector grows and copies0x240records, preserving unwritten string bytes and uninitialized capacity',()=>{const f=fixture();f.api.parse(encode('\r\n'+[row(10),row(20,21),row(30,41)].join('\r\n')+'\n'),f.vector);assert.deepEqual(f.events,[10,20,30]);assert.equal(f.vector.field4,3);assert.equal(f.vector.field8,4);const b=f.heap.bytes(f.vector.field0),d=new DataView(b.buffer,b.byteOffset,b.length);assert.equal(string(b),'resource10');assert.equal(string(b.subarray(0x240+0x104)),'name');assert.equal(d.getInt32(0x200,true),0x5a5a5a5a);assert.equal(d.getInt32(0x208,true),1);assert.equal(d.getInt32(2*0x240+0x23c,true),54);assert.equal(b[3*0x240],0xcd);assert.equal(f.heap.diagnostics().heapAllocations,2);});
test('last unterminated line is dropped and nonterminated backing fails only at reached read',()=>{const f=fixture();f.api.parse(encode(row(12)),f.vector);assert.equal(f.vector.field4,0);assert.throws(()=>f.api.parse(new TextEncoder().encode('123'),f.vector),/reached byte/);assert.equal(f.vector.field4,0);});
test('malformed conversion count is ignored and missing numeric assignments retain previous row scratch',()=>{const f=fixture();f.api.parse(encode(row(8)+'\n9\tother\t77\tbad\n'),f.vector);const b=f.heap.bytes(f.vector.field0),d=new DataView(b.buffer,b.byteOffset,b.length);assert.equal(d.getInt32(0x240+0x208,true),77);assert.equal(d.getInt32(0x240+0x20c,true),2);assert.deepEqual(f.events,[8,9]);});
test('LoadString uses first scanset ID and may overwrite second text, numeric fields and source line scratch',()=>{const f=fixture();f.world.loadStringA=(module,id,b,max)=>{assert.equal(id,35);assert.equal(max,0x800);b.fill(0x71,0,0x300);b[0x300]=0;};f.api.parse(encode(row(35)+'\n'),f.vector);const b=f.heap.bytes(f.vector.field0);assert.equal(b[0x100],0x71);assert.equal(b[0x23f],0x71);assert.equal(f.scratch[0x264],0x71);});
test('failed string load tests live record firstbyte and allocation error publishes capacity only',()=>{const f=fixture();f.world.loadStringA=(m,id,b)=>{b[0]=0;return 0;};const error={nativeCode:7};f.world.allocateNativePetConstruction=()=>{throw error;};assert.throws(()=>f.api.parse(encode(row(4)+'\n'),f.vector),e=>e===error);assert.deepEqual(f.events,[[0x6481dc,4]]);assert.equal(f.vector.field8,1);assert.equal(f.vector.field4,0);assert.equal(f.vector.field0,null);});
