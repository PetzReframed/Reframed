import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),rows=heap.hostServices.allocateNativePetConstruction(3*0x430),world={global66a348:rows,global66a34c:3,global66a350:3};const values=[0,1,0].map((selector,i)=>{const row=nativeLoadInfoStorage(heap.bytes(rows,i*0x430,0x430));row.field308=selector;row.field202.set(Buffer.from(i===2?'other.toy\0':'\\Resource\\Toyz\\Milk Bottle.toy\0'));return row;});return {heap,world,values,api:createNativeDownloadRegistry(world,heap)};}
test('registry uses selector and case-insensitive original path, returning actual row',()=>{const f=fixture();assert.equal(f.heap.token(f.api.findPath(2,'\\resource\\toyz\\milk bottle.TOY',1)),f.heap.token(f.values[1]));assert.equal(f.api.findPath(3,'missing',0),null);assert.equal(f.api.findPath(0xffffffff,'missing',0),null);});
test('registry reloads vector/count after predicate mutations',()=>{const f=fixture();let n=0;assert.equal(f.api.find(2,row=>{n++;f.world.global66a34c=1;return false;}),null);assert.equal(n,1);f.world.global66a34c=2;const replacement=f.heap.hostServices.allocateNativePetConstruction(2*0x430);const row=nativeLoadInfoStorage(f.heap.bytes(replacement,0x430,0x430));assert.equal(f.heap.token(f.api.find(2,()=>{if(n++===1){f.world.global66a348=replacement;return false;}return true;})),f.heap.token(row));});

import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createNativeToyResourcesFromPayload} from '../../web/petz/native-toy-resources.js';
import {createNativeResourceLibrary,createBorrowedNativeResourceLibrary} from '../../web/petz/native-resource-library.js';
test('four original toy exports parse real descriptor rows and delete owned library inputs',async()=>{
 const root=fileURLToPath(new URL('../..',import.meta.url)),result=spawnSync(`${root}/.venv/Scripts/python.exe`,['-c','import json;from server.petz.import_assets import load_project_assets;from server.petz.native_toy_resources import native_toy_resource_packet;print(json.dumps(native_toy_resource_packet(load_project_assets())))'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
 assert.equal(result.status,0,result.stderr);const provider=await createNativeToyResourcesFromPayload({payload:JSON.parse(result.stdout)});
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),error={code:0,parameter:''},world={...heap.hostServices,...provider.hostServices,global66a348:null,global66a34c:0,global66a350:0,getNativeLoadInfoStackBytes:n=>new Uint8Array(n).fill(0xa5),getShlGlobals:()=>null,updateInitGasGuage(){},getRawMemoryErrorState:()=>error,reportRawMemoryDiagnostic:()=>assert.fail('native error')};
 const libraries=createNativeResourceLibrary(world);world.getRawMemoryLibrary=value=>libraries.clone(value);world.getRawMemoryLibraryHandles=value=>libraries.handles(value);
 const api=createNativeDownloadRegistry(world,heap),names=['Milk Bottle','Yarn Ball','Bone','Rubber Star Ball'];
 for(let i=0;i<4;i++){
  const owner=provider.modules[i],owned=libraries.clone(createBorrowedNativeResourceLibrary([owner])),path=`\\Resource\\Toyz\\${names[i]}.toy`;
  api.getToyLoadInfo(owner,path,owned);const row=api.findPath(2,path,0);
  assert.ok(row);assert.equal(row.field310,2);assert.equal(row.field308,0);assert.equal(String.fromCharCode(...row.field102.subarray(0,row.field102.indexOf(0))),names[i]);
 }
 assert.equal(world.global66a34c,4);assert.equal(provider.diagnostics().outstandingLoads,0);
 world.freeNativePetConstruction(world.global66a348);assert.equal(heap.diagnostics().allocatedBytes,0);
});
