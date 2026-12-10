import test from 'node:test';
import assert from 'node:assert/strict';
import {nativeIntKeyTable} from '../../web/shared/native-runtime-memory.js';

// The heap keeps its references, its temporaries and a record's temporary slots in this table. It must answer
// as a Map does for int32 keys and values that are never undefined.
const sorted=values=>[...values].sort((a,b)=>a-b);
function agree(table,map,keys){
 for(const key of keys){assert.equal(table.get(key),map.get(key),`get ${key}`);assert.equal(table.has(key),map.has(key),`has ${key}`);}
 assert.deepEqual(sorted(table.values()),sorted(map.values()));
}

test('an empty table has nothing',()=>{
 const table=nativeIntKeyTable();
 assert.equal(table.get(0),undefined);assert.equal(table.has(-1),false);assert.equal(table.delete(5),false);assert.deepEqual(table.values(),[]);
});

test('entries added, replaced and removed answer as a Map does, across growth and at both ends of int32',()=>{
 const table=nativeIntKeyTable(),map=new Map(),keys=[0,-1,1,0x7fffffff,-0x80000000,...Array.from({length:300},(_,i)=>i*7-1000)];
 keys.forEach((key,i)=>{table.set(key,i+1);map.set(key,i+1);});agree(table,map,keys);
 keys.forEach((key,i)=>{if(i%3===0){table.set(key,-i-1);map.set(key,-i-1);}});agree(table,map,keys);
 keys.forEach((key,i)=>{if(i%2===0)assert.equal(table.delete(key),map.delete(key));});agree(table,map,keys);
 for(const key of keys)assert.equal(table.delete(key),map.delete(key));
 agree(table,map,keys);assert.deepEqual(table.values(),[]);
});

test('a long run of short-lived keys beside lasting ones keeps every lasting entry',()=>{
 // The pattern of temporaries: each new token is added and removed while earlier references stay.
 const table=nativeIntKeyTable(),map=new Map(),lasting=[];let seed=12345;
 const random=()=>(seed=Math.imul(seed,1103515245)+12345>>>0)/0x100000000;
 for(let token=0;token<6000;token++){
  table.set(token,token+1);map.set(token,token+1);
  if(random()<0.02)lasting.push(token);
  else{assert.equal(table.delete(token),true);map.delete(token);}
  if(lasting.length&&random()<0.01){const gone=lasting.splice(Math.floor(random()*lasting.length),1)[0];assert.equal(table.delete(gone),true);map.delete(gone);}
  if(token%500===499)agree(table,map,[...lasting,token,token-1,token+1]);
 }
 agree(table,map,Array.from({length:6001},(_,i)=>i));
});

test('random operations on colliding keys agree with a Map',()=>{
 const table=nativeIntKeyTable(),map=new Map(),keys=Array.from({length:64},(_,i)=>Math.imul(i,0x10000)-0x200000);let seed=99;
 const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/0x100000000;
 for(let step=0;step<20000;step++){
  const key=keys[Math.floor(random()*keys.length)];
  if(random()<0.5){table.set(key,step+1);map.set(key,step+1);}
  else assert.equal(table.delete(key),map.delete(key));
  if(step%1000===999)agree(table,map,keys);
 }
 agree(table,map,keys);
});
