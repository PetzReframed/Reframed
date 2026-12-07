import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeRawMemory} from '../../web/petz/native-raw-memory.js';
import {createNativeAreaSurfaceMap} from '../../web/petz/native-area-surface-map.js';
function fixture(payload){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getShlGlobals:()=>null};
 world.getNativeAreaSurfaceMapScratch=()=>heap.registerStackStorage(new Uint8Array(32).fill(0x66));
 world.loadRawMemoryFile=(m,path,mode,flags,throwing)=>{assert.equal(path,'SurfaceMap.bin');assert.equal(mode,'rb');assert.equal(flags,0);assert.equal(throwing,1);const ops=createNativeRawMemory(world);ops.allocate(m,payload.length,0);const p=ops.lock(m,0,0);p.set(payload);ops.unlock(m);return 0;};
 const raw=world.allocateNativePetConstruction(32),api=createNativeAreaSurfaceMap(world);return {heap,world,raw,api};
}
function payload(){const p=new Uint8Array(34),d=new DataView(p.buffer);[7,3,2].forEach((x,i)=>d.setInt32(i*4,x,true));p.set([1,2,3,4,5,6],12);[11,-12,21,-22].forEach((x,i)=>d.setInt32(18+i*4,x,true));return p;}

test('SurfaceMap automatic XMemory storage is owned only when supplied unregistered',()=>{for(const outcome of ['ok','native','host']){const f=fixture(payload()),error=Object.assign(Error(outcome),outcome==='native'?{nativeCode:7}:{});f.world.getNativeAreaSurfaceMapScratch=()=>new Uint8Array(32).fill(0x66);if(outcome!=='ok')f.world.loadRawMemoryFile=()=>{throw error;};if(outcome==='ok')f.api.construct(f.raw,'SurfaceMap.bin',null);else assert.throws(()=>f.api.construct(f.raw,'SurfaceMap.bin',null),e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,outcome==='host'?1:0);}const f=fixture(payload());f.api.construct(f.raw,'SurfaceMap.bin',null);assert.equal(f.heap.stackDiagnostics().frames,1);});
test('binary map constructor reads exact header/cells/row arrays and releases owned XMemory',()=>{
 const f=fixture(payload()),m=f.api.construct(f.raw,'SurfaceMap.bin',null);
 assert.deepEqual([m.field4,m.field14,m.fieldc,m.field10],[-1,7,3,2]);assert.deepEqual([...m.field8],[1,2,3,4,5,6]);
 assert.equal(new DataView(m.field18.buffer).getInt32(4,true),-12);assert.equal(new DataView(m.field1c.buffer).getInt32(4,true),-22);
 assert.equal(f.heap.diagnostics().globalAllocations,0);assert.equal(f.heap.diagnostics().globalLocks,0);
 f.api.destroy(f.raw,1);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('short resource reads preserve calloc tail without fabricating missing dimensions or read completion',()=>{
 const f=fixture(payload().subarray(0,15)),m=f.api.construct(f.raw,'SurfaceMap.bin',null);
 assert.deepEqual([...m.field8],[1,2,3,0,0,0]);assert.deepEqual([...m.field18],Array(8).fill(0));assert.deepEqual([...m.field1c],Array(8).fill(0));
});
test('fread copies forward in DWORD units under overlapping source/destination and preserves existing lock',()=>{
 const f=fixture(payload()),raw=f.world.allocateNativePetConstruction(16);raw.set([1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16]);
 const m={field4:raw,field8:16,field14:0};assert.equal(f.api.read(m,raw.subarray(4),4,3),3);assert.equal(m.field14,12);assert.deepEqual([...raw],[1,2,3,4,1,2,3,4,1,2,3,4,1,2,3,4]);
});

test('allocation failure retains published cells but unwinds the actual temporary XMemory',()=>{
 const f=fixture(payload()),allocate=f.world.allocateNativePetConstruction,error={};
 f.world.allocateNativePetConstruction=n=>n===8?null:allocate(n);f.world.getRawMemoryErrorState=()=>error;f.world.reportRawMemoryDiagnostic=()=>{};
 assert.throws(()=>f.api.construct(f.raw,'SurfaceMap.bin',null),e=>e.nativeCode===1);
 assert.equal(f.heap.diagnostics().globalAllocations,0);assert.equal(f.heap.diagnostics().heapAllocations,2);
 const cells=f.heap.readPointer(f.raw,8);assert.deepEqual([...cells],[1,2,3,4,5,6]);assert.equal(f.heap.readPointer(f.raw,24),null);
 f.api.destroy(f.raw,1);assert.equal(f.heap.diagnostics().heapAllocations,0);
});


test('original Adoption SRF loads through verified provider and native XMemory with balanced ownership',async()=>{
 const {spawnSync}=await import('node:child_process'),{fileURLToPath}=await import('node:url');
 const {createNativeAdoptionResourcesFromPayload}=await import('../../web/petz/native-adoption-resources.js');
 const {createNativeResourceLibrary}=await import('../../web/petz/native-resource-library.js');
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const packet=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_adoption_resources import native_adoption_resource_packet;print(json.dumps(native_adoption_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:24*1024*1024});
 assert.equal(packet.status,0,packet.stderr);const payload=JSON.parse(packet.stdout),provider=await createNativeAdoptionResourcesFromPayload({payload});
 const original=Buffer.from(payload.modules[0].resources.find(r=>r.type==='SRF').encoded,'base64');
 const marker=original.readInt32LE(0),width=original.readInt32LE(4),height=original.readInt32LE(8);
 assert.equal(original.length,12+width*height+height*8);
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,...provider.hostServices};
 const libraries=createNativeResourceLibrary(world);
 world.getRawMemoryLibrary=l=>libraries.clone(l);world.getRawMemoryLibraryHandles=l=>libraries.handles(l);
 const globals={flag18:0},progress=[];world.updateInitGasGuage=g=>progress.push(g);
 world.getShlGlobals=()=>globals;world.getNativeAreaSurfaceMapScratch=()=>heap.registerStackStorage(new Uint8Array(32));
 const api=createNativeAreaSurfaceMap(world),raw=world.allocateNativePetConstruction(32);
 const map=api.construct(raw,'\\Art\\Sprites\\Area\\AdoptionCenter\\AdoptionCenter.srf',provider.library);
 assert.deepEqual([map.field14,map.fieldc,map.field10],[marker,width,height]);
 const end=12+width*height;
 assert.deepEqual(Buffer.from(map.field8),original.subarray(12,end));
 assert.deepEqual(Buffer.from(map.field18),original.subarray(end,end+height*4));
 assert.deepEqual(Buffer.from(map.field1c),original.subarray(end+height*4));
 assert.deepEqual(progress,[globals]);assert.equal(provider.diagnostics().outstandingLoads,0);assert.equal(heap.diagnostics().globalAllocations,0);assert.equal(heap.diagnostics().globalLocks,0);
 assert.equal(heap.diagnostics().heapAllocations,4);
 api.destroy(raw,1);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.diagnostics().allocatedBytes,0);
});

function physicsMap(cells,horizons){
 const width=horizons.length,height=cells.length/width,p=new Uint8Array(12+cells.length+width*8),d=new DataView(p.buffer);
 [10,height,width].forEach((v,i)=>d.setInt32(i*4,v,true));p.set(cells,12);horizons.forEach((v,i)=>d.setInt32(12+cells.length+i*4,v,true));
 const f=fixture(p),map=f.api.construct(f.raw,'SurfaceMap.bin',null);f.world.getShlGlobals=()=>({field2ac:{field0:0,field4:0,field8:width*10,fieldc:height*10}});return {...f,map};
}
test('horizon query clamps screen edges and includes both endpoint columns',()=>{
 const f=physicsMap([1,2,3,4,5,6,7,8],[15,37,22,49]);
 assert.equal(f.api.lowestHorizon(f.map,-90,20),37);assert.equal(f.api.lowestHorizon(f.map,20,300),49);
 assert.equal(f.api.lowestHorizon(f.map,30,0),-1);assert.equal(f.api.lowestHorizon(f.map,10,10),37);
});
test('bounce query samples original column stride and all eight material cases',()=>{
 const f=physicsMap([1,2,3,4,5,6,7,8],[15,37,22,49]);
 assert.deepEqual(Array.from({length:8},(_,i)=>f.api.bounceAt(f.map,{field0:i%4*10+5,field4:Math.trunc(i/4)*10+5},100)),[0.5,0.5,1,0,0.5,0,0,1]);
 assert.equal(f.api.bounceAt(f.map,{field0:999,field4:999},60),0.6);
 assert.equal(f.api.bounceAt(f.map,{field0:-99,field4:-99},60),0.3);
});

test('a client wider and taller than the authored map samples its edge material and horizon',()=>{
 const f=physicsMap([1,2,3,4,5,6,7,8],[15,37,22,49]);
 f.world.getShlGlobals=()=>({field2ac:{left:0,top:0,right:2560,bottom:1440}});
 assert.equal(f.api.lowestHorizon(f.map,20,1280),49);
 assert.equal(f.api.lowestHorizon(f.map,1280,2559),49);
 // Column 4 would wrap into material 5 on the next row. The last cell on row 0 is material 4.
 assert.equal(f.api.bounceAt(f.map,{field0:40,field4:0},100),0);
 assert.equal(f.api.bounceAt(f.map,{field0:1280,field4:720},100),1);
});

test('both wings and the extended floor retain the adjoining native horizon and material',()=>{
 const f=physicsMap([1,0,0,3,8,0,0,2],[15,37,22,49]);
 f.world.getShlGlobals=()=>({field2ac:{left:-448,top:0,right:488,bottom:332}});
 for(const x of [-448,-50,-1,0]){
  assert.equal(f.api.lowestHorizon(f.map,x,x),15);
  assert.equal(f.api.bounceAt(f.map,{field0:x,field4:3},100),0.5);
  assert.equal(f.api.bounceAt(f.map,{field0:x,field4:13},100),1);
 }
 for(const x of [39,40,110,487]){
  assert.equal(f.api.lowestHorizon(f.map,x,x),49);
  assert.equal(f.api.bounceAt(f.map,{field0:x,field4:3},100),1);
  assert.equal(f.api.bounceAt(f.map,{field0:x,field4:13},100),0.5);
 }
 for(const [x,amount] of [[-448,1],[0,1],[39,0.5],[487,0.5]]){
  assert.equal(f.api.bounceAt(f.map,{field0:x,field4:331},100),amount);
 }
 assert.equal(f.api.lowestHorizon(f.map,-120,109),49);
});
