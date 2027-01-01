import test from 'node:test';
import assert from 'node:assert/strict';
import {openBrowserPreparedItemsCache,preparedItemCacheKey,BROWSER_PREPARED_ITEMS_DATABASE,PREPARED_ITEMS_CACHE_VERSION} from '../../web/petz/browser-prepared-items-cache.js';
import {createBrowserLocalFilesRuntime} from '../../web/petz/browser-local-files-runtime.js';
import {openBrowserLocalFilesStore} from '../../web/petz/browser-local-files-store.js';
import {loadLocalBreedTools,identifyLocalFile} from '../../web/petz/browser-local-files-types.js';
import {NATIVE_ITEM_CODE_EVIDENCE} from '../../web/petz/native-item-code-evidence.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from '../../web/petz/native-garment-resource-inventory.js';
import {createNativeResourceModuleRegistry,registerNativeResourceModules} from '../../web/petz/native-texture-resources.js';
import {createNativeToyModulePlatform} from '../../web/petz/native-starter-toy-module-platform.js';
import {createBrowserRuntimeFilesystem} from '../../web/petz/browser-runtime-filesystem.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {nativeLoadInfoStorage} from '../../web/petz/native-breed-load-info.js';
import {createNativeDownloadRegistry} from '../../web/petz/native-download-registry.js';
import {createNativeFilmstripLoading,initializeNativeFilmstripCache,getNativeFilmstripCache} from '../../web/petz/native-filmstrip-loading.js';
import {customBreedSha256,inspectCustomBreedFile,prepareCustomBreedFile,prepareCustomBreedFileAsync,createBreedStockIndex} from '../../web/petz/custom-breed-file.js';
import {createDesktopLocalFiles} from '../../web/shared/desktop-local-files.js';
import {localFileDigest} from '../../web/shared/browser-local-files-store-core.js';
import {localFilesOrigin} from '../shared/local-files-origin-model.mjs';
import {gameFile,gameFilesAvailable} from './game-files.mjs';
import {makeHexedBreed} from './custom-breed-fixture.mjs';

function syntheticGarmentBytes(t,name,definition,idOffset=0){
 const legacy=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Clothes/'+name);
 const bytes=Buffer.alloc(2048);
 const u16=(at,n)=>bytes.writeUInt16LE(n,at),u32=(at,n)=>bytes.writeUInt32LE(n,at);
 u16(0,0x5a4d);u32(60,128);u32(128,0x4550);u16(132,0x14c);u16(134,2);
 u16(148,224);u16(152,0x10b);u32(244,16);u32(264,8192);u32(268,1024);
 for(const [entry,key,rva,offset,size] of [[376,'.text',4096,512,512],[416,'.rsrc',8192,1024,1024]]){
  bytes.write(key,entry);u32(entry+8,size);u32(entry+12,rva);u32(entry+16,size);u32(entry+20,offset);
 }
 // Distinguish synthetic program fingerprint safely within this test.
 bytes[512]=77;
 const wide=(at,s)=>{u16(at,s.length);return at+2+bytes.write(s,at+2,'utf16le');};
 const stem=idOffset?`CustomHat${idOffset}`:name.slice(0,-4),key=legacy.key.toUpperCase();
 wide(1424,'CLZ');wide(1440,key);
 wide(wide(1554,stem),legacy.key);
 u32(1664,1);u32(1664+68,idOffset?31000+idOffset:legacy.id);u32(1664+72,legacy.flags|2);
 bytes.write(definition,1792);
 u16(1036,1);u16(1038,2);
 const resources=[[0x80000190,0x800001a0,768,definition.length],[6,63,512,32+2*(stem.length+key.length)],[10,1003,640,76]];
 resources.forEach(([type,resName,offset,size],i)=>{
  const child=64+64*i,leaf=256+16*i;
  u32(1040+8*i,type);u32(1044+8*i,0x80000000+child);
  u16(1024+child+14,1);u32(1024+child+16,resName);u32(1024+child+20,0x80000000+child+32);
  u16(1024+child+46,1);u32(1024+child+48,1033);u32(1024+child+52,leaf);
  u32(1024+leaf,8192+offset);u32(1028+leaf,size);
 });
 const sha=customBreedSha256(bytes.subarray(512,1024));
 if(!NATIVE_ITEM_CODE_EVIDENCE.some(r=>r.sha256===sha)){
  const synthetic={...legacy,sha256:sha};
  NATIVE_ITEM_CODE_EVIDENCE.push(synthetic);
  t.after(()=>NATIVE_ITEM_CODE_EVIDENCE.splice(NATIVE_ITEM_CODE_EVIDENCE.indexOf(synthetic),1));
 }
 return new Uint8Array(bytes);
}

const addModel=color=>`[Add Clothing]\r\nHat2\r\nend\r\n100 100 60\r\n-24 0 0 0 ${color} 35 0 0 1 5 -1\r\nend\r\nend\r\n`;

test('batched item startup caches prepared deltas across restarts, detects tampered cache rows and prunes removed items',async t=>{
 await loadLocalBreedTools();
 const origin=localFilesOrigin({name:'petz-local-files.v1'});
 const stockName='Arrow Hat.clo',stockTemplate=NATIVE_GARMENT_RESOURCE_INVENTORY.find(r=>r.container==='Clothes/'+stockName);
 const legacy=NATIVE_ITEM_CODE_EVIDENCE.find(r=>r.petz4&&r.templateId==='Clothes/'+stockName);
 const baseClz=Buffer.from(addModel(20));
 const descriptor=new Uint8Array(76),dv=new DataView(descriptor.buffer);
 dv.setInt32(0,1,true);dv.setInt32(68,15002,true);dv.setInt32(72,3,true);

 function makeWorld(){
  const registry=createNativeResourceModuleRegistry();
  const modules=registerNativeResourceModules(registry,[{module:stockTemplate,resources:[
   {metadata:Object.freeze({type:'10',name:'1003',language:'1033',container:stockTemplate.container,size:76}),bytes:descriptor},
   {metadata:Object.freeze({type:'CLZ',name:legacy.key.toUpperCase(),language:'1033',container:stockTemplate.container,size:baseClz.length}),bytes:baseClz},
  ]}]);
  createNativeToyModulePlatform({provider:{moduleRegistry:registry,modules},resourceRoot:'C:\\Petz\\Resource',
   factory:{getProcAddress:(_,n)=>n==='GetSprite'}},[stockTemplate]);
  const filesystem=createBrowserRuntimeFilesystem({
   currentDirectory:'C:\\Petz',
   directories:['C:\\Petz','C:\\Petz\\Skinz','C:\\Petz\\Resource\\Clothes','C:\\Petz\\Resource\\Toyz'],
   files:[{path:'C:\\Petz\\Resource\\Clothes\\'+stockName,bytes:Uint8Array.of(1)}],
  });
  return {registry,filesystem};
 }

 const store=await openBrowserLocalFilesStore({indexedDB:origin.indexedDB});
 const items=[];
 for(let i=1;i<=12;i++){
  const raw=syntheticGarmentBytes(t,stockName,addModel(20+i),i);
  const found=identifyLocalFile(`CustomHat${i}.clo`,raw);
  const saved=await store.put({folder:found.folder,name:found.name,bytes:found.bytes,stat:{mtime:10,ctime:10}});
  items.push(saved);
 }
 store.close();

 let readCalls=0,batchCalls=0;
 const openTracked=async()=>{
  const inner=await openBrowserLocalFilesStore({indexedDB:origin.indexedDB});
  return {
   ...inner,
   read:(...args)=>{readCalls++;return inner.read(...args);},
   readVerifiedBytes:(...args)=>{batchCalls++;return inner.readVerifiedBytes(...args);},
  };
 };
 const openItemCache=()=>openBrowserPreparedItemsCache({indexedDB:origin.indexedDB});

 // Cold start: reads all 12 items in 1 batched call (0 per-item store.read calls) and populates prepared cache.
 const progressEvents=[];
 const coldWorld=makeWorld();
 const coldReport=await createBrowserLocalFilesRuntime({
  filesystem:coldWorld.filesystem,registry:coldWorld.registry,open:openTracked,openItemCache,
  readSync:null,keeper:{later(){}},onProgress:e=>progressEvents.push(e),
 }).start();
 assert.equal(coldReport.failed.length,0);
 assert.equal(coldReport.mounted.length,12);
 assert.equal(readCalls,0);
 assert.equal(batchCalls,1);
 assert.ok(progressEvents.some(e=>e.stage==='localFiles'&&e.done===12&&e.total===12));

 // Warm start: hits prepared-item cache in 1 transaction without reading ANY raw item bytes from Local Files store.
 readCalls=0;batchCalls=0;
 const warmWorld=makeWorld();
 const warmReport=await createBrowserLocalFilesRuntime({
  filesystem:warmWorld.filesystem,registry:warmWorld.registry,open:openTracked,openItemCache,
  readSync:null,keeper:{later(){}},
 }).start();
 assert.equal(warmReport.failed.length,0);
 assert.equal(warmReport.mounted.length,12);
 assert.equal(readCalls,0);
 assert.equal(batchCalls,0,'warm cache avoids reading raw PE binaries on startup');

 // Corrupt one cached entry's resource byte: digest verification rejects it and transparently re-reads just that 1 miss.
 const target=items[0],targetCacheKey=preparedItemCacheKey(target.id,target.name);
 await new Promise((resolve,reject)=>{
  const req=origin.indexedDB.open(BROWSER_PREPARED_ITEMS_DATABASE,1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('items','readwrite'),st=tx.objectStore('items');
   const getReq=st.get(targetCacheKey);
   getReq.onsuccess=()=>{
    const row=getReq.result;
    row.resources[0].bytes[0]^=0xff;
    st.put(row);
   };
   tx.oncomplete=()=>{db.close();resolve();};
  };
 });
 readCalls=0;batchCalls=0;
 const healedWorld=makeWorld();
 const healedReport=await createBrowserLocalFilesRuntime({
  filesystem:healedWorld.filesystem,registry:healedWorld.registry,open:openTracked,openItemCache,
  readSync:null,keeper:{later(){}},
 }).start();
 assert.equal(healedReport.failed.length,0);
 assert.equal(healedReport.mounted.length,12);
 assert.equal(batchCalls,1,'only the corrupted cache entry triggers a raw read fallback');

 // Remove an item from Local Files: next start prunes its stale prepared-cache entry.
 const deleter=await openBrowserLocalFilesStore({indexedDB:origin.indexedDB});
 await deleter.remove(target.key,target.id);
 deleter.close();
 const prunedWorld=makeWorld();
 const prunedReport=await createBrowserLocalFilesRuntime({
  filesystem:prunedWorld.filesystem,registry:prunedWorld.registry,open:openTracked,openItemCache,
  readSync:null,keeper:{later(){}},
 }).start();
 assert.equal(prunedReport.mounted.length,11);
 const cacheCheck=await openItemCache();
 assert.equal((await cacheCheck.getMany([target])).size,0,'removed item is pruned from prepared cache');
 cacheCheck.close();

 // Older cache-version keys (e.g. 1:<id>:<name> before shared-Rez LNZ extraction) are bypassed and pruned on startup.
 assert.ok(PREPARED_ITEMS_CACHE_VERSION>=2);
 const kept=items[1],legacyKey=`1:${kept.id}:${kept.name}`;
 await new Promise((resolve,reject)=>{
  const req=origin.indexedDB.open(BROWSER_PREPARED_ITEMS_DATABASE,1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('items','readwrite'),st=tx.objectStore('items');
   st.delete(preparedItemCacheKey(kept.id,kept.name));
   st.put({cacheKey:legacyKey,id:kept.id,name:kept.name,size:kept.size,info:{},resources:[],fallback:[],sum:'0'.repeat(64)});
   tx.oncomplete=()=>{db.close();resolve();};
  };
 });
 batchCalls=0;
 const upgradedWorld=makeWorld();
 const upgradedReport=await createBrowserLocalFilesRuntime({
  filesystem:upgradedWorld.filesystem,registry:upgradedWorld.registry,open:openTracked,openItemCache,
  readSync:null,keeper:{later(){}},
 }).start();
 assert.equal(upgradedReport.mounted.length,11);
 assert.equal(batchCalls,1,'stale v1 cache key forces fresh preparation from stored PE bytes');
 const remainingKeys=await new Promise((resolve,reject)=>{
  const req=origin.indexedDB.open(BROWSER_PREPARED_ITEMS_DATABASE,1);
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('items','readonly'),st=tx.objectStore('items');
   const allReq=typeof st.getAllKeys==='function'?st.getAllKeys():st.getAll();
   allReq.onsuccess=()=>{db.close();resolve((allReq.result??[]).map(item=>typeof item==='string'?item:item?.cacheKey));};
  };
 });
 assert.equal(remainingKeys.includes(legacyKey),false,'stale v1 cache key is pruned after upgrade');
});

test('desktop Local Files reuses cached directory inventory across batched and single reads while detecting external edits',async()=>{
 let listings=0;
 const files=new Map(),root='/__desktop/resources';
 async function save(name,bytes){
  files.set(name,{folder:'toyz',name,id:await localFileDigest(bytes),size:bytes.length,modifiedMs:2000,createdMs:1000,bytes});
 }
 for(let i=0;i<20;i++)await save(`Toy${i}.toy`,Uint8Array.of(77,90,i));
 const fetch=async(url,options)=>{
  if(url===root){listings++;return Response.json({path:'resources/petz',files:[...files.values()].map(({bytes,...row})=>row)});}
  const name=decodeURIComponent(url.split('/').at(-1)),old=files.get(name);
  if(!old)return new Response(null,{status:404});
  if(options.headers['If-Match']!=='"'+old.id+'"')return new Response(null,{status:412});
  return new Response(old.bytes);
 };
 const store=createDesktopLocalFiles({fetch,kinds:{kept:f=>f==='toyz',check(){},checkStored(){}},limits:{fileBytes:1024}});
 const {rows}=await store.records();
 assert.equal(rows.length,20);
 assert.equal(listings,1);
 const batched=await store.readVerifiedBytes(rows.map(r=>r.key));
 assert.equal(batched.files.length,20);
 assert.equal(listings,1,'readVerifiedBytes reuses inventory without re-listing');
 for(const row of rows.slice(0,5)){
  const single=await store.read(row.key);
  assert.equal(single.name,row.name);
 }
 assert.equal(listings,1,'single read reuses inventory while If-Match matches');
 await save('Toy0.toy',Uint8Array.of(77,90,99,100));
 const updated=await store.read(rows.find(r=>r.name==='Toy0.toy').key);
 assert.deepEqual(updated.bytes,Uint8Array.of(77,90,99,100));
 assert.equal(listings,2,'external file change refreshes inventory on 412');
});

test('indexed native download registry and filmstrip cache match linear lookup across large catalogs and in-place mutations',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const count=64,rows=heap.hostServices.allocateNativePetConstruction(count*0x430);
 const world={...heap.hostServices,global66a348:rows,global66a34c:count,global66a350:count,
  getShlGlobals:()=>({flag18:0,field38:'',field518:{},field528:[],field52c:0,field51c:[],field520:0}),
  getRawMemoryErrorState:()=>({code:0,parameter:'',previousCode:0}),updateInitGasGuage(){},
  getNativeFilmstripStackBytes:n=>new Uint8Array(n),
  getRawMemoryLibrary:l=>l,getRawMemoryLibraryHandles:l=>[l.module,null],deleteRawMemoryLibrary(){},
  findResource:m=>m,sizeofResource:(_,r)=>r.bytes.length,loadResource:(_,r)=>r,lockResource:r=>r.bytes,freeResource(){},
 };
 const entries=[];
 for(let i=0;i<count;i++){
  const row=nativeLoadInfoStorage(heap.bytes(rows,i*0x430,0x430));
  row.field0=10000+i;
  row.field308=i%2;
  // Include duplicate path/selector at index 5 and 40 to verify first-match tie-breaking.
  const name=i===40?'Toy5.toy':`Toy${i}.toy`;
  row.field202.set(Buffer.from(`\\Resource\\Toyz\\${name}\0`));
  entries.push(row);
 }
 const registry=createNativeDownloadRegistry(world,heap);
 assert.equal(heap.token(registry.findPath(2,'\\resource\\toyz\\TOY5.toy',1)),heap.token(entries[5]),'first match wins');
 assert.equal(heap.token(registry.findPath(3,'\\Resource\\Toyz\\Toy62.toy',0)),heap.token(entries[62]));
 assert.equal(registry.findPath(2,'\\Resource\\Toyz\\Missing.toy',0),null);
 // Mutate row 62 in place without changing vector pointer or count: stamp invalidation picks up the new path.
 entries[62].field202.fill(0);
 entries[62].field202.set(Buffer.from('\\Resource\\Toyz\\Renamed62.toy\0'));
 assert.equal(registry.findPath(3,'\\Resource\\Toyz\\Toy62.toy',0),null);
 assert.equal(heap.token(registry.findPath(3,'\\Resource\\Toyz\\Renamed62.toy',0)),heap.token(entries[62]));

 // Filmstrip cache: 50 distinct imported items sharing one template SPR path stay isolated and O(1) indexed.
 initializeNativeFilmstripCache(world,heap);
 const filmstrips=createNativeFilmstripLoading(world);
 function sprPacket(pixel){
  const b=new Uint8Array(8+1+8+24+4+3),d=new DataView(b.buffer);
  d.setUint32(0,1,true);d.setUint32(9,32,true);d.setUint32(13,1,true);
  d.setUint32(41,3,true);b.set([pixel,2,3],45);return b;
 }
 const modules=Array.from({length:50},(_,i)=>({importedItem:true,bytes:sprPacket(i+1)}));
 const loadedEntries=modules.map(module=>{
  const film=filmstrips.construct(world.allocateNativePetConstruction(0x150),null);
  film.field4={module};
  assert.equal(filmstrips.load(film,'\\Art\\Sprites\\Toyz\\Ball_A1\\Ball_A1_Away.spr'),true);
  return film.field148;
 });
 assert.equal(getNativeFilmstripCache(world).field4,50);
 modules.forEach((module,i)=>{
  const again=filmstrips.construct(world.allocateNativePetConstruction(0x150),null);
  again.field4={module};
  assert.equal(filmstrips.load(again,'\\Art\\Sprites\\Toyz\\Ball_A1\\Ball_A1_Away.spr'),true);
  assert.equal(again.field148,loadedEntries[i]);
  assert.equal(heap.bytes(again.field148.field84[0].field8)[0],i+1);
 });
});

test('async custom breed startup packet reuses verified inspection and matches synchronous packet byte-for-byte',{skip:!gameFilesAvailable&&'needs the imported game files'},async()=>{
 const { spawnSync } = await import('node:child_process');
 const { fileURLToPath } = await import('node:url');
 const root=fileURLToPath(new URL('../..',import.meta.url));
 const py=`${root}/.venv/Scripts/python.exe`;
 const script='import json;from server.petz.import_assets import load_project_assets;from server.petz.native_texture_resources import native_startup_resource_packet;assets=load_project_assets();print(json.dumps([native_startup_resource_packet(assets,"cat","Calico.cat"),native_startup_resource_packet(assets,"dog","Bulldog.dog")]))';
 const res=spawnSync(py,['-c',script],{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
 if(res.status!==0)return;
 const stockPackets=JSON.parse(res.stdout);
 const bytes=makeHexedBreed(gameFile('Resource/Catz/Calico.cat'),{parentName:'Calico',name:'Fastcat',id:21234});
 const digest=await localFileDigest(bytes);
 const inspected=inspectCustomBreedFile('Fastcat.cat',bytes,digest);
 const syncResult=prepareCustomBreedFile({fileName:'Fastcat.cat',bytes,stockPackets});
 const stockIndex=createBreedStockIndex(stockPackets);
 const asyncResult=await prepareCustomBreedFileAsync({fileName:'Fastcat.cat',bytes,stockPackets,stockIndex});
 assert.deepEqual(asyncResult.description,inspected);
 assert.deepEqual(asyncResult.description,syncResult.description);
 assert.deepEqual(asyncResult.packet,syncResult.packet);
});
