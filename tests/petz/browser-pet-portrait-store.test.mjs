import test from 'node:test';
import assert from 'node:assert/strict';
import {applyPetPortraitCoverage,transparentPetPortrait} from '../../web/petz/browser-pet-portrait.js';
import {createPetPortraitStorageBridge,readPetPortraitCoverage,writePetPortraitCoverage} from '../../web/petz/browser-pet-portrait-store.js';

test('captured coverage preserves edge navy and clears enclosed backdrop without changing native RGB',()=>{
 const pixels=new Uint8ClampedArray(9*4);
 for(let i=0;i<9;i++)pixels.set([0,0,128,255],4*i);
 const image={width:3,height:3,data:pixels},mask=Uint8Array.of(0xef,1);
 const painted=transparentPetPortrait(image,mask);
 assert.deepEqual([...painted.data.filter((_,i)=>i%4===3)],[255,255,255,255,0,255,255,255,255]);
 assert.equal(image.data[19],255);
 assert.deepEqual(painted.data.filter((_,i)=>i%4!==3),image.data.filter((_,i)=>i%4!==3));
 assert.equal(applyPetPortraitCoverage(image,new Uint8Array(1)),false);
});

test('native portrait storage bridge binds a restored mask only to its originating bitmap',async()=>{
 let finish;
 const read=()=>new Promise(resolve=>{finish=resolve;}),handle={},bound=[];
 const bridge=createPetPortraitStorageBridge((h,m)=>bound.push([h,m]),{read});
 bridge.loadPetPortraitCoverage(new Uint8Array(),handle);
 assert.deepEqual(bound,[]);
 const pending=bridge.pendingPetPortraitCoverage(handle);
 assert.equal(bridge.pendingPetPortraitCoverage({}),undefined);
 const mask=Uint8Array.of(1);
 finish(mask);
 assert.equal(await pending,mask);
 assert.equal(bridge.pendingPetPortraitCoverage(handle),undefined);
 assert.deepEqual(bound,[[handle,mask]]);
});

test('malformed masks and nonportrait DIBs never open portrait storage',async()=>{
 assert.equal(await readPetPortraitCoverage(new Uint8Array(20)),null);
 await assert.rejects(writePetPortraitCoverage(new Uint8Array(20),new Uint8Array(1080)),/DIB/);
 await assert.rejects(writePetPortraitCoverage(new Uint8Array(20),new Uint8Array(1079)),/coverage/);
});

test('a read immediately after capture sees the committed mask even when native memory is reused',async t=>{
 const rows=new Map();
 const db={createObjectStore(){},transaction(){
  const tx={objectStore:()=>({
   put(mask,key){const request={};setImmediate(()=>{rows.set(key,mask);tx.oncomplete();});return request;},
   get(key){const request={};setImmediate(()=>{request.result=rows.get(key);tx.oncomplete();});return request;}
  })};
  return tx;
 }};
 const original=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,value:{open(){
  const request={result:db};setImmediate(()=>{request.onupgradeneeded();request.onsuccess();});return request;
 }}});
 t.after(()=>{if(original)Object.defineProperty(globalThis,'indexedDB',original);else delete globalThis.indexedDB;});
 const dib=new Uint8Array(40+108*80*3),header=new DataView(dib.buffer);
 header.setUint32(0,40,true);header.setInt32(4,108,true);header.setInt32(8,80,true);
 header.setUint16(12,1,true);header.setUint16(14,24,true);
 const mask=new Uint8Array(1080),saved=dib.slice();
 mask[0]=3;
 const first=writePetPortraitCoverage(dib,mask);
 mask[0]=5;
 const second=writePetPortraitCoverage(dib,mask);
 const read=readPetPortraitCoverage(dib);
 mask.fill(0);dib.fill(0);
 await Promise.all([first,second]);
 assert.equal((await read)[0],5);
 assert.equal((await readPetPortraitCoverage(saved))[0],5);
 assert.equal(rows.size,1);
});
