import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeHostInitialization} from '../../web/petz/native-host-initialization.js';
import {nativeSavedToyReadIdentity,nativeSavedHostReadName,withNativeSavedToyReadIdentity} from '../../web/petz/native-saved-toy-read-identity.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const make=id=>{const raw=heap.registerStaticStorage(new Uint8Array(0x3d00)),actor=createNativeActorStorage(heap,raw);actor.execution.field3694=id;return{actor,raw};};
 return{heap,make};
}
test('restored reads follow the saved actor identity without changing live IDs or unrelated actors',()=>{
 const {make}=fixture(),{actor,raw}=make(133),{actor:other}=make(131),saved={name:'Paint Can',id:131};
 withNativeSavedToyReadIdentity(actor,saved,()=>{
  assert.deepEqual(nativeSavedToyReadIdentity(actor),saved);
  assert.deepEqual(nativeSavedToyReadIdentity(raw),saved);
  assert.equal(nativeSavedHostReadName(actor.execution.field3430),'Paint Can 131');
  assert.equal(actor.execution.field3694,133);
  assert.equal(nativeSavedToyReadIdentity(other),null);
  assert.equal(nativeSavedHostReadName(other.execution.field3430),null);
  assert.equal(nativeSavedToyReadIdentity({backing:raw}),null,'foreign backing wrappers cannot borrow another actor context');
  saved.id=999;
  assert.equal(nativeSavedToyReadIdentity(actor).id,131,'callback mutations cannot change the captured saved identity');
 });
 assert.equal(nativeSavedToyReadIdentity(actor),null);
 assert.equal(nativeSavedHostReadName(actor.execution.field3430),null);
 assert.equal(actor.execution.field3694,133);
});
test('a collision-free load keeps ordinary read identities',()=>{
 const {make}=fixture(),{actor}=make(131);
 assert.equal(withNativeSavedToyReadIdentity(actor,{name:'Paint Can',id:131},()=>{
  assert.equal(nativeSavedToyReadIdentity(actor),null);assert.equal(nativeSavedHostReadName(actor.execution.field3430),null);return 7;
 }),7);
});
test('Host initialization reads saved OnceOnly but publishes and writes the current Host name',()=>{
 const {make}=fixture(),{actor}=make(133),host=actor.execution.field3430,reads=[],writes=[];
 actor.execution.field3696.set(new TextEncoder().encode('Paint Can\0'));
 host.field0={address:0x5b7df4};
 const world={getScriptCallbackGlobals:()=>({field278:0}),
  readNativeHostOption:(_actor,key,cell)=>{reads.push(key);cell.field0=0;},
  writeNativeHostOption:(_actor,key,cell)=>writes.push([key,cell.field0])};
 const api=createNativeHostInitialization(actor,world);
 withNativeSavedToyReadIdentity(actor,{name:'Paint Can',id:131},()=>api.init(host,2,0,0));
 assert.deepEqual(reads,["Host Paint Can 131's OnceOnly"]);
 assert.deepEqual(writes,[["Host Paint Can 133's OnceOnly",0]]);
 assert.equal(new TextDecoder().decode(host.field9).split('\0')[0],'Paint Can 133');
 api.initOptions(host);
 assert.equal(reads.at(-1),"Host Paint Can 133's OnceOnly");
});
for(const nativeCode of [undefined,19])test(`nested restoration clears both contexts after ${nativeCode?'native':'JavaScript'} exceptions`,()=>{
 const {make}=fixture(),{actor:can}=make(133),{actor:brush}=make(134),error=Object.assign(Error('load failed'),nativeCode?{nativeCode}:{});
 assert.throws(()=>withNativeSavedToyReadIdentity(can,{name:'Paint Can',id:131},()=>{
  assert.throws(()=>withNativeSavedToyReadIdentity(brush,{name:'Paint Brush',id:132},()=>{
   assert.equal(nativeSavedHostReadName(can.execution.field3430),'Paint Can 131');
   assert.equal(nativeSavedHostReadName(brush.execution.field3430),'Paint Brush 132');throw error;
  }),e=>e===error);
  assert.equal(nativeSavedToyReadIdentity(brush),null);
  assert.equal(nativeSavedHostReadName(brush.execution.field3430),null);
  assert.equal(nativeSavedToyReadIdentity(can).id,131);throw error;
 }),e=>e===error);
 assert.equal(nativeSavedToyReadIdentity(can),null);assert.equal(nativeSavedHostReadName(can.execution.field3430),null);
 assert.equal(can.execution.field3694,133);assert.equal(brush.execution.field3694,134);
});
