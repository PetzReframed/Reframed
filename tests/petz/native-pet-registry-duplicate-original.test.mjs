import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createHash} from 'node:crypto';
import {TEST_PETS} from './test-pets.js';
import {authoredCurrentSave} from './native-authored-save-fixture.mjs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetRegistry} from '../../web/petz/native-pet-registry.js';
import {createNativePetRegistryLoading} from '../../web/petz/native-pet-registry-loading.js';
import {createNativeAlpoIdAllocation} from '../../web/petz/native-alpo-id-allocation.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createBrowserNativePetPersistence} from '../../web/petz/browser-native-pet-persistence.js';
import {createBrowserPerformanceCounter} from '../../web/shared/browser-system-time.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {createBrowserPalettePlatform,installBrowserPalettePlatform} from '../../web/shared/browser-palette-platform.js';
import {createNativePaletteGlobals,createNativePaletteState,NATIVE_PALETTE_SOURCE} from '../../web/petz/native-palette-state.js';
// Two stored copies of one test pet (same pet ID, different file names).
// Startup loading 4d93d0 gives the later copy a new ID (4d985a) and saves it with
// SaveAnAdoptedPet 4d9d20 (call4d98b3) through the production pet persistence.
// The pet is the test male cat; its copy is the same file under the cat's name and "Copy".
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),NAMES=[TEST_PETS.maleCat.name,TEST_PETS.maleCat.name+'Copy'],directory='C:\\Petz\\Adopted Petz\\';
function memoryStore(files){
 const heads=new Map(files.map((f,i)=>[f.name.toLowerCase(),{...f,id:'import'+i}])),commits=[];let next=0;
 return{commits,heads,
  loadFiles:async()=>[...heads.values()].map(f=>({...f,bytes:f.bytes.slice()})),
  async commit({name,bytes,stat,expectedId}){const prior=heads.get(name.toLowerCase());assert.equal(expectedId,prior?.id??null,'compare-and-set head');const head={key:name.toLowerCase(),name,path:directory+name,id:'commit'+(next++),stat,bytes:bytes.slice()};heads.set(head.key,head);commits.push(head);return head;}};
}
async function boot(store,{authored=false}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),shl={field38:Uint8Array.from('C:\\Petz\0',c=>c.charCodeAt(0)),field278:2,flag364:0,field298:0};
 const world={...heap.hostServices,...nativePetSaveInputHostServices,...nativePetSaveOutputHostServices,getShlGlobals:()=>shl,getShell:()=>shl,global66a598:null,global66a59c:0,global6597e4:null,global6587d0:0,global66a85c:null,global66a860:0,
  nextUnixTime:()=>Date.UTC(2026,10,1)/1000,nextMilliseconds:()=>123,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativePetRegistryIdentityStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativePetSaveCoordinatorStackBytes:n=>new Uint8Array(n).fill(0xa5),getNativeModulePathBuffer:()=>new Uint8Array(1024),
  mapNativeLoadInfoId:id=>createNativeAlpoIdAllocation(null,world).getUniqueId(id),getAlpoInitializationRegistry:()=>({actors:[],count:0,minimumId:100}),global6656b0:heap.registerStaticStorage(new Uint8Array(16)),
  queryPerformanceCounter:createBrowserPerformanceCounter({now:()=>123}).queryPerformanceCounter,
  ...createBrowserUuidPlatform(authored?{crypto:{getRandomValues:bytes=>bytes.fill(0xab)}}:undefined).hostServices};
 Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);
 const surface=createBrowserSurfacePlatform(heap),window={};surface.bindWindow(window,{canvas:{width:160,height:160},createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData(){throw Error('loading publishes no frame');}});surface.setDesktopWindow(window);Object.assign(world,surface.hostServices,createNativePaletteGlobals());
 world.loadCursorA=()=>({id:32514});world.setCursor=()=>({id:32512});
 if(authored)world.global662cd8.set([11,22,33],243*4);
 else{
  installBrowserPalettePlatform(world,createBrowserPalettePlatform({surface,systemColors:Array.from({length:20},(_,i)=>i*0x0a0a0a)}));
  const palette=fs.readFileSync(process.env.PETZ_GAME_DIR+'/Petz 5.exe').subarray(8233768,8233768+1630);assert.equal(createHash('sha256').update(palette).digest('hex'),NATIVE_PALETTE_SOURCE.bitmapSha256);
  world.getNativeApplicationPaletteSource=()=>new Uint8Array(palette);createNativePaletteState(world,world).ensurePalette();
 }
 const files=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz','C:\\Petz\\Adopted Petz'],currentDirectory:'C:\\Petz'});Object.assign(world,files.hostServices);
 const persistence=await createBrowserNativePetPersistence({store,filesystem:files,now:()=>Date.UTC(2026,10,1)});
 const registry=createNativePetRegistry(world,heap.registerStaticStorage(new Uint8Array(28)));registry.bind();registry.constructDescriptors();registry.constructInfos();
 const rows=()=>registry.descriptorRows().slice(0,world.global66aa04).map((row,i)=>({name:text(row.field2),id:row.field0,guid:[...row.field320],ancestryGuid:[...heap.bytes(registry.infoRows()[i].fieldc.field5bbb4,0x1c,16)]}));
 return{heap,world,files,persistence,registry,rows};
}
async function checkDuplicateRepair(original,stats,{authored=false,changedName,reverse=false}={}){
 const id=original[0]|original[1]<<8;
 const files=NAMES.map((name,i)=>({key:name.toLowerCase()+'.pet',name:name+'.pet',path:directory+name+'.pet',stat:stats[i],bytes:original}));
 const store=memoryStore(reverse?files.reverse():files);
 // The synchronous entry cannot complete: its re-ID save must wait for a durable write.
 const blocked=await boot(store,{authored});assert.throws(()=>createNativePetRegistryLoading(blocked.world,blocked.registry).load(),/asynchronous platform intent/);assert.equal(store.commits.length,0);
 const first=await boot(store,{authored});await first.persistence.save(createNativePetRegistryLoading(first.world,first.registry).loadTask());
 const rows=first.rows();assert.deepEqual(rows.map(r=>r.name).sort(),NAMES);assert.equal(new Set(rows.map(r=>r.id)).size,2);assert.ok(rows.some(r=>r.id===id));assert.ok(rows.every(r=>r.id>=3000&&r.id<=3999));
 for(const r of rows)assert.deepEqual(r.ancestryGuid,r.guid);assert.notDeepEqual(rows[0].guid,rows[1].guid);
 assert.equal(first.heap.stackDiagnostics().frames,0);
 // Exactly the re-ID'd copy is written, under its own file name, carrying its new ID and GUID.
 const changed=rows.find(r=>r.id!==id);assert.equal(store.commits.length,1);const [saved]=store.commits;assert.equal(saved.name,changed.name+'.pet');assert.equal(saved.bytes[0]|saved.bytes[1]<<8,changed.id);assert.equal(text(saved.bytes.subarray(2)),changed.name);assert.deepEqual([...saved.bytes.subarray(0x320,0x330)],changed.guid);
 if(changedName!==undefined)assert.equal(changed.name,changedName);
 assert.equal(saved.stat.ctime,stats[NAMES.indexOf(changed.name)].ctime);
 assert.deepEqual(rows.find(r=>r.id===id).guid,[...original.subarray(0x320,0x330)]);
 assert.deepEqual(first.files.fileBytes(directory+saved.name),saved.bytes);assert.deepEqual(store.heads.get(rows.find(r=>r.id===id).name.toLowerCase()+'.pet').bytes,original);
 // A reload reads both durable heads back with the same IDs and GUIDs and saves nothing.
 const reload=await boot(store,{authored});await reload.persistence.save(createNativePetRegistryLoading(reload.world,reload.registry).loadTask());
 assert.deepEqual(reload.rows().sort((a,b)=>a.name<b.name?-1:1),rows.sort((a,b)=>a.name<b.name?-1:1));assert.equal(store.commits.length,1);assert.equal(reload.heap.stackDiagnostics().frames,0);
}

test('authored duplicate pet saves keep the older identity and reopen the repaired copy',async()=>{
 const bytes=authoredCurrentSave(TEST_PETS.maleCat);
 await checkDuplicateRepair(bytes,[{ctime:-8,mtime:-4},{ctime:-9,mtime:-6}],{authored:true,changedName:NAMES[0]});
});

test('duplicate saves with equal timestamps give the first enumerated file the original identity',async()=>{
 const retail=process.env.PETZ_VERIFY_RETAIL==='1';
 const pet=retail
  ? await (await import('./native-built-pet-fixture.js')).buildNativePet(TEST_PETS.maleCat)
  : {bytes:authoredCurrentSave(TEST_PETS.maleCat),stat:{ctime:30,mtime:50}};
 const original=pet.bytes.slice();
 for(const reverse of [false,true]){
  await checkDuplicateRepair(original,[pet.stat,pet.stat],{authored:!retail,changedName:NAMES[reverse?0:1],reverse});
 }
 assert.deepEqual(pet.bytes,original);
});

test('duplicate saves compare the later of creation and modification time',async()=>{
 const bytes=authoredCurrentSave(TEST_PETS.maleCat);
 await checkDuplicateRepair(bytes,[{ctime:30,mtime:10},{ctime:12,mtime:25}],{authored:true,changedName:NAMES[0]});
});
