import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativeLineScanlines} from '../web/native-line-scanlines.js';
import {createNativeSurfaceLine} from '../web/native-surface-line.js';
import {rasterNativeLine,NativeLineFuzzLookup} from '../web/line-surface.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},alloc=n=>{const p=world.allocateNativePetConstruction(n);heap.bytes(p).fill(0);return p;},record=(n,pointers=[])=>{const p=alloc(n),v=createNativeHeapRecordViews(heap,p);for(const o of pointers)v.pointers.add(o);return v.record(0,n);};
 const scan=createNativeLineScanlines(world);scan.constructGlobals(alloc(12),alloc(96));
 const surface=record(0xac,[0,0x94]),pixels=alloc(32*96),pen=record(60,[0x10]);surface.field0={address:0x5aa34c};surface.field14=32;surface.field18=32;surface.field1c=96;surface.field94=pixels;
 Object.assign(pen,{field0:0,field4:12,field8:-1,fieldc:0,field10:null,field1c:3,field20:4,field24:8,field28:4,field2c:3,field30:3,field34:-1,field38:-1});
 world.global663388=Uint8Array.from({length:256},(_,i)=>i);world.global662cd8=new Uint8Array(1024);world.global662cd8.set([11,22,33,0],12*4);world.getNativeSurfaceLineStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const api=createNativeSurfaceLine(world);return {heap,world,scan,record,surface,pixels,pen,api,run:()=>api.draw(surface,pen)};
}
test('shared bottom-up24-bit line pixels match existing native polygon raster at zero fuzz',()=>{
 const f=fixture();f.run();const reference=rasterNativeLine({a:{x:4,y:5},b:{x:9,y:5},startRadius:2,endRadius:2,startWidth:1,endWidth:1,color:'#21160b',lookup:new NativeLineFuzzLookup(()=>{throw Error('no RNG');}),viewport:{left:0,top:0,right:32,bottom:32}});
 const expected=new Uint8Array(32*96);for(let y=0;y<reference.height;y++)for(let x=0;x<reference.width;x++){const at=(y*reference.width+x)*4;if(reference.data[at+3])expected.set([11,22,33],(31-(5+reference.offsetY+y))*96+(4+reference.offsetX+x)*3);}
 assert.deepEqual(f.heap.bytes(f.pixels),expected);assert.equal(f.world.global665620,3);
});
test('fuzz draws only on lazy vector growth and reuses previous shared offsets',()=>{
 const f=fixture();f.pen.fieldc=2;let draws=0;f.world.nextRandom=()=>{draws++;return 12;};f.run();assert.equal(draws,3);f.run();assert.equal(draws,3);
 f.pen.field2c=5;f.pen.field30=5;f.run();assert.equal(draws,6);assert.equal(f.world.global66348c,6);
});
test('unsupported texture acquisition remains explicit after scanline writes, before destination pixels',()=>{
 const f=fixture(),texture=f.record(0x144,[0]);texture.field0={address:0x123456};f.pen.field10=texture;
 f.world.invokeNativeSurfaceLineVirtual=(receiver,table,slot,out)=>{assert.equal(receiver,texture);assert.equal(table.address,0x123456);if(slot===0xc){Object.assign(out,{field0:0,field4:0,field8:256,fieldc:256});return out;}throw Error('texture lock');};
 assert.throws(f.run,/texture lock/);assert.equal(f.world.global665620,3);assert.ok(f.heap.bytes(f.pixels).every(n=>n===0));
});


test('embedded native line pen stays in its owner allocation and mutates its actual fuzz cell',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(64);raw.set(f.heap.bytes(f.pen),4);const pen=createNativeHeapRecordViews(f.heap,raw).record(4,60);pen.fieldc=-9;
 f.api.draw(f.surface,pen);assert.equal(new DataView(raw.buffer).getInt32(16,true),0);assert.ok(f.heap.bytes(f.pixels).some(n=>n!==0));
});
for(const [a,b]of [[{x:9,y:5},{x:4,y:5}],[{x:5,y:4},{x:5,y:14}],[{x:5,y:14},{x:5,y:4}],[{x:4,y:5},{x:17,y:18}],[{x:17,y:5},{x:4,y:18}],[{x:1,y:1},{x:19,y:12}]])test(`native scanlines match tapered polygon reference ${a.x},${a.y} to ${b.x},${b.y}`,()=>{
 const f=fixture();Object.assign(f.pen,{field1c:a.x-1,field20:a.y-1,field24:b.x-1,field28:b.y-1,field2c:3,field30:5});f.run();
 const ref=rasterNativeLine({a,b,startRadius:2,endRadius:3,startWidth:1,endWidth:1,color:'#21160b',lookup:new NativeLineFuzzLookup(()=>{throw Error('no RNG');}),viewport:{left:0,top:0,right:32,bottom:32}}),expected=new Uint8Array(32*96);
 for(let y=0;y<ref.height;y++)for(let x=0;x<ref.width;x++)if(ref.data[(y*ref.width+x)*4+3])expected.set([11,22,33],(31-(a.y+ref.offsetY+y))*96+(a.x+ref.offsetX+x)*3);
 assert.deepEqual(f.heap.bytes(f.pixels),expected);
});
test('texture line uses centered indexed rows, selective band shifting and one balanced lease',()=>{
 const f=fixture(),texture=f.record(0x144,[0]),tile=new Uint8Array(1024);texture.field0={address:0x123456};tile.fill(9);f.pen.field10=texture;f.pen.field14=10;f.pen.flag18=1;f.world.global662cd8.set([4,5,6,0],19*4);let locks=0;const events=[];
 f.world.invokeNativeSurfaceLineVirtual=(receiver,table,slot,out)=>{events.push(slot);if(slot===0xc){Object.assign(out,{field0:0,field4:0,field8:32,fieldc:32});return out;}if(slot===4){locks++;return tile;}if(slot===0x10)return 32;if(slot===8){locks--;return;}assert.fail('unexpected slot');};f.run();
 assert.equal(locks,0);assert.deepEqual(events,[12,12,4,16,12,12,16,8]);assert.deepEqual([...new Set(f.heap.bytes(f.pixels))].sort((a,b)=>a-b),[0,4,5,6]);
});
test('failed scanline growth publishes native capacity first without replacing old storage or count',()=>{
 const f=fixture(),polygon=f.record(52);Object.assign(polygon,{field0:0,field4:0,field8:3,fieldc:0,field10:3,field14:128,field18:0,field1c:128,field30:0});f.scan.bounds(polygon);const old=f.world.global663488,error={};
 f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=()=>{};
 assert.throws(()=>f.scan.raster(polygon),e=>e.nativeCode===1);assert.equal(f.world.global663490,256);assert.equal(f.world.global66348c,0);assert.equal(f.world.global663488,old);
});
