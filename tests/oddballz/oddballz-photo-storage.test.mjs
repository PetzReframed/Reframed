import test from 'node:test';
import assert from 'node:assert/strict';
import {ODDBALLZ_DATABASE,ODDBALLZ_PHOTO_DATABASE,listOddballzAutoPhotos,
 readOddballzAutoPhoto,resetOddballzStorage} from '../../web/oddballz/storage.js';
import {idbModel} from '../shared/mod-music-idb-model.mjs';
import {memoryOrigin} from './oddballz-origin-storage-model.mjs';

test('Oddballz photo gallery lists names in numeric order without loading the images',async()=>{
 const {indexedDB,rows,trace}=idbModel(),options={indexedDB};
 const image=new Blob([Uint8Array.of(66,77)],{type:'image/bmp'});
 for(const n of [257,10,11,1,2])rows.set('oddz'+n+'.bmp',image);
 assert.deepEqual(await listOddballzAutoPhotos(options),[1,2,10,11,257].map(n=>'oddz'+n+'.bmp'));
 assert.deepEqual(trace,[['keys']]);
 assert.equal(await (await readOddballzAutoPhoto('oddz10.bmp',options)).text(),'BM');
 assert.deepEqual(trace,[['keys'],['get','oddz10.bmp']]);
 await assert.rejects(readOddballzAutoPhoto('../oddz1.bmp',options),/Invalid Oddballz photo name/);
 assert.equal(await readOddballzAutoPhoto('oddz0.bmp',options),null);
 assert.ok(rows.has('oddz1.bmp'));
});

test('Oddballz reset removes its photo database and leaves an unrelated database intact',async()=>{
 const origin=memoryOrigin();
 for(const name of [ODDBALLZ_DATABASE,ODDBALLZ_PHOTO_DATABASE,'other.photos']){
  await new Promise((resolve,reject)=>{
   const open=origin.indexedDB.open(name,1);
   open.onupgradeneeded=()=>open.result.createObjectStore('fixture',{keyPath:'id'});
   open.onsuccess=()=>{open.result.close();resolve();};open.onerror=()=>reject(open.error);
  });
 }
 await resetOddballzStorage(origin);
 assert.deepEqual(origin.snapshot().databases.map(([name])=>name),['other.photos']);
});
