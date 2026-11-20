import test from 'node:test';
import assert from 'node:assert/strict';
import {openOddballzEggPackStorage,openOddballzStorage,ODDBALLZ_EGG_PACK_DATABASE,ODDBALLZ_DATABASE,
 ODDBALLZ_PHOTO_DATABASE,ODDBALLZ_PORTRAIT_DATABASE,readOddballzAutoPhoto,resetOddballzStorage} from '../../web/oddballz/storage.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

const base='a'.repeat(64),other='b'.repeat(64),sha='1'.repeat(64);
const manifest=(code,fingerprint=base)=>({format:'oddballz-egg-pack-v1',baseManifestSha256:fingerprint,egg:{code}});
const assets=()=>new Map([[sha,new Blob([Uint8Array.of(1,2,3)])]]);

test('egg pack storage atomically fences concurrent installers and reads manifests without payloads',async()=>{
 const model=idbModel(),open=()=>openOddballzEggPackStorage({indexedDB:model.indexedDB});
 const a=await open(),b=await open();
 try{
  const gz=manifest('GZ'),nv=manifest('NV');
  const results=await Promise.allSettled([a.installEggPack(base,gz,assets(),[]),b.installEggPack(base,nv,new Map(),[])]);
  assert.equal(results[0].status,'fulfilled');assert.match(results[1].reason.message,/changed in another tab/);
  await b.installEggPack(base,nv,new Map(),['GZ']);
  await assert.rejects(a.installEggPack(base,gz,assets(),['NV','GZ']),/already installed/);
  await a.installEggPack(other,manifest('GZ',other),new Map(),[]);
  model.trace.length=0;
  assert.deepEqual(await b.getEggPacks(base),[gz,nv]);assert.deepEqual(await b.getEggPacks(other),[manifest('GZ',other)]);
  assert.deepEqual(model.trace,[['get','base/'+base],['get','base/'+other]]);
  assert.equal(await b.getEggPackBlob('f'.repeat(64)),null);
  assert.deepEqual(new Uint8Array(await (await b.getEggPackBlob(sha)).arrayBuffer()),Uint8Array.of(1,2,3));
 }finally{a.close();b.close();}
});

test('egg pack storage rolls back all blobs on quota failure and supports retry and reopening',async()=>{
 const model=idbModel(),opened=[];
 const options={indexedDB:{open(name,version){opened.push([name,version]);return model.indexedDB.open(name,version);}}};
 const store=await openOddballzEggPackStorage(options),gz=manifest('GZ');
 try{
  model.abortNextPut('base/'+base,new DOMException('Full','QuotaExceededError'));
  await assert.rejects(store.installEggPack(base,gz,assets(),[]),{name:'QuotaExceededError'});
  assert.equal(await store.getEggPackBlob(sha),null);assert.deepEqual(await store.getEggPacks(base),[]);
  await store.installEggPack(base,gz,assets(),[]);
 }finally{store.close();}
 const again=await openOddballzEggPackStorage(options);
 try{
  assert.deepEqual(await again.getEggPacks(base),[gz]);assert.equal((await again.getEggPackBlob(sha)).size,3);
  assert.deepEqual(opened,[[ODDBALLZ_EGG_PACK_DATABASE,1],[ODDBALLZ_EGG_PACK_DATABASE,1]]);
 }finally{again.close();}
 await assert.rejects(openOddballzEggPackStorage({indexedDB:null}),{name:'NotSupportedError'});
});

test('Oddballz reset deletes the egg pack database along with the profile database',async()=>{
 const origin=memoryOrigin();
 for(const name of [ODDBALLZ_EGG_PACK_DATABASE,ODDBALLZ_PORTRAIT_DATABASE,ODDBALLZ_DATABASE,'other.game']){
  await new Promise((resolve,reject)=>{
   const r=origin.indexedDB.open(name,1);r.onupgradeneeded=()=>r.result.createObjectStore('fixture',{keyPath:'id'});
   r.onsuccess=()=>{r.result.close();resolve();};r.onerror=()=>reject(r.error);
  });
 }
 await resetOddballzStorage(origin);assert.deepEqual(origin.snapshot().databases.map(([name])=>name),['other.game']);
});

test('installing an egg pack preserves a named Walret, its notes and a saved BMP across reopen until reset',async()=>{
 const origin=memoryOrigin(),assetDatabases=new Map();
 // Profile records use an inline id. Photos and pack blobs use explicit IDB keys.
 const indexedDB={
  open(name,version){
   if(name===ODDBALLZ_DATABASE)return origin.indexedDB.open(name,version);
   if(!assetDatabases.has(name))assetDatabases.set(name,idbModel());
   return assetDatabases.get(name).indexedDB.open(name,version);
  },
  deleteDatabase(name){
   assetDatabases.delete(name);
   return origin.indexedDB.deleteDatabase(name);
  }
 };
 const options={indexedDB},notes='First hatch\r\nReturned to the tray.',pack=manifest('GZ');
 const profile=await openOddballzStorage(options);
 try{await profile.writeEggInfo({tray:1,slot:6,name:'Wally',notesKey:'eggz/WA',notes});}
 finally{profile.close();}
 // A previously saved 1x1, 24-bit BMP from the legacy archive.
 const bmp=Uint8Array.of(66,77,58,0,0,0,0,0,0,0,54,0,0,0,40,0,0,0,1,0,0,0,1,0,0,0,1,0,24,0,
  0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,20,80,255,0);
 const filename='oddz0.bmp',archive=idbModel();
 archive.rows.set(filename,new Blob([bmp],{type:'image/bmp'}));
 assetDatabases.set(ODDBALLZ_PHOTO_DATABASE,archive);
 const installer=await openOddballzEggPackStorage(options);
 try{await installer.installEggPack(base,pack,assets(),[]);}
 finally{installer.close();}

 async function reopen(){
  const profile=await openOddballzStorage(options);
  let saved;
  try{saved=await profile.readCreatureProfiles();}finally{profile.close();}
  const store=await openOddballzEggPackStorage(options);
  try{return {name:saved.eggNames?.get('1/6'),notes:saved.eggNotes?.get('eggz/WA'),
   packs:await store.getEggPacks(base),asset:await store.getEggPackBlob(sha),
   photo:await readOddballzAutoPhoto(filename,options)};}
  finally{store.close();}
 }
 const restored=await reopen();
 assert.equal(restored.name,'Wally');assert.equal(restored.notes,notes);assert.deepEqual(restored.packs,[pack]);
 assert.deepEqual(new Uint8Array(await restored.asset.arrayBuffer()),Uint8Array.of(1,2,3));
 assert.equal(restored.photo.type,'image/bmp');assert.deepEqual(new Uint8Array(await restored.photo.arrayBuffer()),bmp);
 await resetOddballzStorage({...origin,indexedDB});
 assert.deepEqual(await reopen(),{name:undefined,notes:undefined,packs:[],asset:null,photo:null});
});
