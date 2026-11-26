import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {restoreNativePetFiles} from '../../web/petz/browser-native-pet-storage.js';
import {authoredCurrentSave} from '../petz/native-authored-save-fixture.mjs';

const original=authoredCurrentSave(),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function pet(name,variant){
 const bytes=original.slice();bytes[bytes.length-1]^=variant;
 return{key:name.toLowerCase(),directory:'Adopted Petz',name,id:sha(bytes),bytes,stat:{ctime:variant,mtime:variant+1}};
}
const storedHead=({bytes,...head},ordinal)=>({...head,ordinal});

function fixture(initial,intervene){
 const heads=new Map(initial.map((entry,i)=>[entry.key,storedHead(entry,i+1)]));
 const prepared=[];
 let ordinal=heads.size;
 const transaction=async(mode,action)=>{
  assert.equal(mode,'readwrite');
  const lookedUp=new Set(),index={get(key){
   assert.ok(!lookedUp.has(key),'one filename lookup per transaction');
   lookedUp.add(key);return heads.get(key);
  }};
  let result;
  action({index:()=>index,put:row=>heads.set(row.key,storedHead(row,++ordinal))},value=>{result=value;},(value,read)=>read(value));
  return result;
 };
 async function stage(name,bytes){
  const snapshot=bytes.slice();
  prepared.push(name);intervene?.(name,heads);
  return{entry:{id:sha(snapshot)}};
 }
 return{heads,prepared,restore:entries=>restoreNativePetFiles(entries,transaction,stage)};
}

test('pet restore rechecks occupied names after preparing blobs and preserves intervening destination writes',async()=>{
 const kept=pet('kept.pet',1),removed=pet('removed.pet',2),duplicate=pet('duplicate.pet',3),added=pet('new.pet',4);
 const resident=pet(kept.name,5),old=pet(removed.name,6),intervening=pet(added.name,7);
 const {heads,prepared,restore}=fixture([resident,old,duplicate],(name,heads)=>{
  if(name===added.name){
   // Another tab frees a previously occupied name and takes an initially free one.
   heads.delete(removed.key);
   heads.set(added.key,storedHead(intervening,8));
  }
 });
 const result=await restore([kept,removed,duplicate,added]);
 assert.deepEqual(prepared,[duplicate.name,added.name,removed.name]);
 assert.deepEqual(result,{imported:1,duplicates:1,kept:2,total:4});
 assert.deepEqual([...heads.values()].map(row=>[row.key,row.id]),[resident,duplicate,intervening,removed].map(row=>[row.key,row.id]));
});

test('pet restore validates the bytes of an occupied name without staging its blob',async()=>{
 const resident=pet('kept.pet',1),incoming=pet(resident.name,2),newRow=pet('new.pet',3);
 const {heads,prepared,restore}=fixture([resident]);
 await assert.rejects(restore([{...incoming,bytes:resident.bytes},newRow]),/Pet backup content identity mismatch/);
 assert.deepEqual(prepared,[]);
 assert.deepEqual([...heads.values()],[storedHead(resident,1)]);
});

test('pet restore publishes the first proposed head for a shared filename',async()=>{
 const first=pet('Shared.pet',1),alias=pet('SHARED.PET',2),newRow=pet('new.pet',3),expected=storedHead({...first,stat:{...first.stat}},1);
 const {heads,prepared,restore}=fixture([],name=>{
  if(name===newRow.name){first.id=alias.id;first.stat.ctime=19;}
 });
 const result=await restore([first,alias,newRow]);
 assert.deepEqual(result,{imported:2,duplicates:0,kept:1,total:3});
 assert.deepEqual(prepared,[expected.name,newRow.name]);
 assert.deepEqual(heads.get(first.key),expected);
});
