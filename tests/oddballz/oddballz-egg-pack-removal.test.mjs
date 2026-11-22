// The database of eggs installed from prepared packs (a build before 2026-11-22: File > Install Egg). Every egg ships in
// the bundle now and no start reads it; web/oddballz/storage.js removeOddballzInstalledEggPacks deletes it once every egg
// it names is shipped. What a player owns is not in it: names, notes and creature profiles are in the profile database.
import test from 'node:test';
import assert from 'node:assert/strict';
import {removeOddballzInstalledEggPacks,openOddballzStorage,resetOddballzStorage,ODDBALLZ_EGG_PACK_DATABASE,ODDBALLZ_DATABASE,
 ODDBALLZ_PORTRAIT_DATABASE} from '../../web/oddballz/storage.js';
import {mountOddballzPlaypen} from '../../web/oddballz/app.js';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

const THIRTEEN=['HK','QP','AN','WA','DI','AE','LP','NV','JE','SM','PF','DA','GZ'];
const base='a'.repeat(64),other='b'.repeat(64);
const names=origin=>origin.snapshot().databases.map(([name])=>name);
// The old store as the old build left it: 'base/<manifest SHA-256>' rows listing that manifest's packs, 'blob/<SHA-256>'
// rows with a file each. The model keys a row by a property, so each row carries the key it had in the browser.
async function oldPackDatabase(origin,packsByBase){
 const db=await new Promise((resolve,reject)=>{
  const request=origin.indexedDB.open(ODDBALLZ_EGG_PACK_DATABASE,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('packs',{keyPath:'key'});
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
 await new Promise(resolve=>{
  const tx=db.transaction('packs','readwrite'),store=tx.objectStore('packs');
  for(const [fingerprint,codes] of packsByBase)
   store.put(Object.assign(codes.map(code=>({format:'oddballz-egg-pack-v1',baseManifestSha256:fingerprint,egg:{code}})),{key:'base/'+fingerprint}));
  store.put(Object.assign(new Blob([Uint8Array.of(1,2,3)]),{key:'blob/'+'1'.repeat(64)}));
  tx.oncomplete=resolve;
 });
 db.close();
}

test('the installed pack database is deleted when every egg it names is shipped, and the profile database is untouched',async()=>{
 const origin=memoryOrigin();
 const profile=await openOddballzStorage({indexedDB:origin.indexedDB});
 try{await profile.writeEggInfo({tray:1,slot:4,name:'Jester Five',notesKey:'eggz/JE',notes:'Installed from a pack.'});}
 finally{profile.close();}
 await oldPackDatabase(origin,[[base,['GZ','JE']],[other,['PF']]]);
 assert.deepEqual(names(origin),[ODDBALLZ_EGG_PACK_DATABASE,ODDBALLZ_DATABASE].sort());
 const before=origin.snapshot(name=>name===ODDBALLZ_DATABASE);
 assert.equal(await removeOddballzInstalledEggPacks(THIRTEEN,{indexedDB:origin.indexedDB}),true);
 assert.deepEqual(names(origin),[ODDBALLZ_DATABASE]);
 assert.deepEqual(origin.snapshot(name=>name===ODDBALLZ_DATABASE),before);
 const reopened=await openOddballzStorage({indexedDB:origin.indexedDB});
 try{
  const saved=await reopened.readCreatureProfiles();
  assert.equal(saved.eggNames?.get('1/4'),'Jester Five');assert.equal(saved.eggNotes?.get('eggz/JE'),'Installed from a pack.');
 }finally{reopened.close();}
 // The next start finds nothing to delete and makes nothing.
 assert.equal(await removeOddballzInstalledEggPacks(THIRTEEN,{indexedDB:origin.indexedDB}),false);
 assert.deepEqual(names(origin),[ODDBALLZ_DATABASE]);
});

test('a pack of an egg the served bundle does not ship keeps the database as it is',async()=>{
 const origin=memoryOrigin();
 await oldPackDatabase(origin,[[base,['GZ']],[other,['ZZ']]]);
 const rows=()=>origin.snapshot().databases.map(([name,stores])=>[name,stores.map(([store,kept])=>[store,kept.length])]);
 for(const shipped of [THIRTEEN,THIRTEEN.filter(code=>code!=='GZ').concat('ZZ'),[]]){
  assert.equal(await removeOddballzInstalledEggPacks(shipped,{indexedDB:origin.indexedDB}),false);
  assert.deepEqual(rows(),[[ODDBALLZ_EGG_PACK_DATABASE,[['packs',3]]]]);
 }
 assert.equal(await removeOddballzInstalledEggPacks([...THIRTEEN,'ZZ'],{indexedDB:origin.indexedDB}),true);
 assert.deepEqual(names(origin),[]);
});

test('a browser that never installed an egg gets no pack database, and one without IndexedDB is left alone',async()=>{
 const origin=memoryOrigin(),opened=[];
 const indexedDB={...origin.indexedDB,open(name,version){opened.push([name,version]);return origin.indexedDB.open(name,version);}};
 assert.equal(await removeOddballzInstalledEggPacks(THIRTEEN,{indexedDB}),false);
 // Opened without a version, so an existing database of any version is read and a missing one is not made.
 assert.deepEqual(opened,[[ODDBALLZ_EGG_PACK_DATABASE,undefined]]);
 assert.deepEqual(names(origin),[]);
 assert.equal(await removeOddballzInstalledEggPacks(THIRTEEN,{indexedDB:null}),false);
 // A database someone else made under the name, without the pack store: not ours to judge, so it stays.
 await new Promise(resolve=>{
  const request=origin.indexedDB.open(ODDBALLZ_EGG_PACK_DATABASE,1);
  request.onupgradeneeded=()=>request.result.createObjectStore('other',{keyPath:'key'});
  request.onsuccess=()=>{request.result.close();resolve();};
 });
 assert.equal(await removeOddballzInstalledEggPacks(THIRTEEN,{indexedDB:origin.indexedDB}),false);
 assert.deepEqual(names(origin),[ODDBALLZ_EGG_PACK_DATABASE]);
});

test('a deletion another tab blocks or that fails is reported as not done and raises nothing',async()=>{
 for(const outcome of ['onblocked','onerror']){
  const origin=memoryOrigin();
  await oldPackDatabase(origin,[[base,['NV']]]);
  const indexedDB={...origin.indexedDB,deleteDatabase(){const request={};queueMicrotask(()=>request[outcome]?.());return request;}};
  assert.equal(await removeOddballzInstalledEggPacks(THIRTEEN,{indexedDB}),false,outcome);
  assert.deepEqual(names(origin),[ODDBALLZ_EGG_PACK_DATABASE]);
 }
});

test('Reset still deletes an installed pack database that is left',async()=>{
 const origin=memoryOrigin();
 await oldPackDatabase(origin,[[base,['ZZ']]]);
 for(const name of [ODDBALLZ_PORTRAIT_DATABASE,ODDBALLZ_DATABASE,'other.game']){
  await new Promise((resolve,reject)=>{
   const request=origin.indexedDB.open(name,1);request.onupgradeneeded=()=>request.result.createObjectStore('fixture',{keyPath:'id'});
   request.onsuccess=()=>{request.result.close();resolve();};request.onerror=()=>reject(request.error);
  });
 }
 await resetOddballzStorage(origin);
 assert.deepEqual(names(origin),['other.game']);
});

// The page asks once, after the bundle is opened, with the codes that bundle hatches and the page's own IndexedDB; it
// does not wait for the answer and a failure of it stops nothing.
test('a start asks for the removal with the hatchable codes of the served bundle and does not depend on its outcome',async t=>{
 t.mock.method(console,'error',()=>{});
 const origin=memoryOrigin();
 await oldPackDatabase(origin,[[base,['GZ','JE']]]);
 const failure=Error('stop after the bundle is open');
 const canvas={hidden:false,dataset:{}},note={hidden:true,textContent:'',setAttribute(){}};
 const doc={getElementById:id=>({'oddballz-playpen':canvas,'oddballz-playpen-note':note})[id]??null};
 const bundle={manifest:{hatchable:THIRTEEN.map(code=>({code})),eggs:[],files:{},playpens:[]},file:async()=>{throw failure;},filmstrip:async()=>{throw failure;}};
 const failures=[];
 await mountOddballzPlaypen(doc,{t:key=>key,open:async()=>bundle,search:'',win:{indexedDB:origin.indexedDB},onFailure:error=>failures.push(error)});
 assert.equal(failures.length,1,'the load failed after the bundle was opened');
 for(let turn=0;turn<200&&names(origin).length;turn++)await Promise.resolve();
 assert.deepEqual(names(origin),[]);
});
