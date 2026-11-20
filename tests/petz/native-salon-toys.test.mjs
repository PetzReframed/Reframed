import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomToyPhases} from '../../web/petz/native-family-room-toy-phases.js';
import {createNativeSalonToys} from '../../web/petz/native-salon-toys.js';
import {createNativeSceneCandidateQuery} from '../../web/petz/native-scene-candidate-query.js';
import {createNativeLightFrameHost} from '../../web/petz/native-light-frame-host.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
function fixture(name='Towel'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},module=inventory.find(m=>m.container===`Toyz/${name}.toy`),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=actor.execution;
 world.getNativeSalonToyHoldStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeTowelUpdateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 return{heap,world,actor,s};
}
function updateFixture(){
 const f=fixture(),{world,heap,s}=f,film=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(0x150)).record(0,0x150,{pointerFields:[0x114]}),stack=createNativeHeapRecordViews(heap,world.allocateNativePetConstruction(0xa4)).record(0,0xa4);
 film.field114=stack;stack.field90=0;stack.field98=0;s.field3c24=film;s.field3320=null;
 const cursor=world.allocateNativePetConstruction(4);s.field3c38=cursor;world.global66a338=cursor;world.global66a820={field114:0};world.runNativeFamilyRoomToyBaseUpdate=()=>{};
 const nativeWorld=Object.create(world);nativeWorld.invokeNativeFamilyRoomToyUpdateVirtual=undefined;const actual=createNativeFamilyRoomToyPhases(nativeWorld),trace=[];
 world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot,...args)=>{if(slot===0x1f8){trace.push('refresh');return;}if(slot===0x2a8){assert.deepEqual(args,[5,-1]);trace.push('sound');return;}return actual.virtual(a,t,slot,...args);};
 world.selectNativeFamilyRoomToyFrame=(_film,name)=>trace.push(name);world.restoreNativeTowelPetColor=index=>trace.push(['restore',index]);
 return{...f,film,stack,cursor,trace,run:()=>createNativeFamilyRoomToyPhases(world).invokeHost(f.actor,s.field3430.field0,8)};
}
function pet(f,id=7,rect=[10,20,30,40]){const a=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x5b88c0};a.execution.flag1c8=0;for(const[k,v]of ['field140','field144','field148','field14c'].map((k,i)=>[k,rect[i]]))a.execution[k]=v;const b=f.heap.bytes(a);new DataView(b.buffer,b.byteOffset,b.length).setInt16(0x3694,id,true);return a;}
function candidates(f,actors){const rows=f.world.allocateNativePetConstruction(actors.length*4);actors.forEach((a,i)=>f.heap.pointerWords(rows)[i]=a);f.world.global66a820={field110:rows,field114:actors.length};return rows;}
function registry(f,ids){const raw=f.world.allocateNativePetConstruction(ids.length*0x430),b=f.heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset,b.length);ids.forEach((id,i)=>d.setInt16(i*0x430,id,true));f.world.global66aa00=raw;f.world.global66aa04=ids.length;return raw;}
test('both Salon modules construct exact brush subclasses and apply their own low-byte properties',()=>{
 for(const[name,root,host,member,head,kind,weight]of [['Sponge',0x249c,0x2468,0x2458,0x2448,4,9],['Towel',0x34bc,0x3488,0x3478,0x3468,0,10]]){
  const f=fixture(name),{world,s,heap,actor}=f;assert.deepEqual([s.field0.rva,s.field3430.field0.rva,s.field364c.field0.rva,s.field3c68.field0.rva],[root,host,member,head]);assert.equal(heap.bytes(actor)[0x3c64],0xa5);
  let draws=0;world.nextRandom=()=>++draws*4;const init=createNativeFamilyRoomToyInitialization(world);init.properties(actor,s.field0,1,0);
  assert.deepEqual([2,6,7,8,9,10,19,23,24,26,29,31].map(i=>s['field'+(0x3ac4+i*4).toString(16)]),[6,kind,weight,41,57,31,19,20,21,22,98,99]);assert.equal(draws,9);s.flag365d=1;init.properties(actor,s.field0,256,0);assert.equal(s.flag365d,0);assert.equal(draws,9);
 }
});
test('Salon properties capture RNG after fixed writes and each table before its draw',()=>{
 const f=fixture(),first=f.s.field0,foreign={},seen=[];let draws=0;
 const rand=()=>{draws++;f.world.nextRandom=()=>assert.fail('reloaded RNG');f.s.field0=foreign;return 0;};f.world.nextRandom=()=>assert.fail('early RNG capture');
 f.world.invokeNativeFamilyRoomToyVirtual=(_a,t,_slot,index,value)=>{seen.push([t,index,value]);if(index===7)f.world.nextRandom=rand;};
 createNativeFamilyRoomToyInitialization(f.world).properties(f.actor,first,1,0);assert.equal(draws,9);assert.equal(seen[3][0],first);assert.ok(seen.slice(4).every(r=>r[0]===foreign));
});
test('Salon hold captures rectangle, uses live set/dirty roots and writes every automatic RECT byte',()=>{
 for(const name of ['Sponge','Towel']){const f=fixture(name),first=f.s.field0,second={},third={},seen=[],out={};let scratch;
 f.world.getNativeSalonToyHoldStackBytes=(_a,n)=>scratch=new Uint8Array(n).fill(0xa5);
 f.world.invokeNativeSalonToyVirtual=(a,t,slot,...args)=>{seen.push([t,slot]);if(slot===0x28){f.s.field0=second;return{field0:-11,field4:3,field8:10,fieldc:14};}if(slot===0x2c){assert.deepEqual([args[0].field0,args[0].field4,args[0].field8,args[0].fieldc],[89,195,110,206]);f.s.field0=third;}else if(slot===0x4c)assert.equal(args[0],1);};
 assert.equal(createNativeLightFrameHost(f.world).invoke(f.actor,first,0x40,out,100,200),out);assert.deepEqual(out,{field0:100,field4:200,x:100,y:200});assert.deepEqual(seen,[[first,0x28],[second,0x2c],[third,0x4c]]);assert.equal(scratch.length,16);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('Salon hold native exception retires its automatic RECT',()=>{const f=fixture();f.world.invokeNativeSalonToyVirtual=()=>{throw Object.assign(Error('native'),{nativeCode:5});};assert.throws(()=>createNativeSalonToys(f.world).setHold(f.actor,{},1,2),{nativeCode:5});assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Towel held idle Host performs actual empty scene query and balances all owners',()=>{const f=updateFixture(),before=f.heap.diagnostics();f.run();assert.deepEqual(f.trace,['refresh']);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Towel overlap uses actual scene query, reloads registry after UsedA, then restores before sound',()=>{
 const f=updateFixture(),p=pet(f);Object.assign(f.s,{field140:10,field144:20,field148:30,field14c:40});candidates(f,[p]);registry(f,[2]);const next=registry(f,[1,99]);f.world.global66aa04=0;
 f.world.selectNativeFamilyRoomToyFrame=(_film,name)=>{f.trace.push(name);const b=f.heap.bytes(p);new DataView(b.buffer,b.byteOffset,b.length).setInt16(0x3694,99,true);f.world.global66aa00=next;f.world.global66aa04=2;};
 const before=f.heap.diagnostics();f.run();assert.deepEqual(f.trace,['UsedA',['restore',1],'sound','refresh']);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Towel strict edge contact does not restore; unmatched overlapping ID still plays sound',()=>{
 const f=updateFixture();Object.assign(f.s,{field140:10,field144:20,field148:30,field14c:40});const edge=pet(f,7,[30,20,50,40]),overlap=pet(f,8);candidates(f,[edge,overlap]);registry(f,[7]);f.run();assert.deepEqual(f.trace,['UsedA','sound','refresh']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Towel native restoration exception releases query and vector ownership',()=>{const f=updateFixture();Object.assign(f.s,{field140:10,field144:20,field148:30,field14c:40});candidates(f,[pet(f)]);registry(f,[7]);f.world.restoreNativeTowelPetColor=()=>{throw Object.assign(Error('native'),{nativeCode:9});};const before=f.heap.diagnostics();assert.throws(f.run,{nativeCode:9});assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.deepEqual(f.trace,['UsedA']);});
test('Towel reloads candidate backing after selection and root after color restoration',()=>{
 const f=updateFixture(),first=pet(f,7),replacement=pet(f,9),foreign={};Object.assign(f.s,{field140:10,field144:20,field148:30,field14c:40});candidates(f,[first]);registry(f,[9]);let vector;
 f.world.enumerateNativeTowelPets=(scene,v,p,flags)=>{vector=v;return createNativeSceneCandidateQuery(f.world).query(scene,v,p,flags);};
 f.world.selectNativeFamilyRoomToyFrame=()=>{f.heap.pointerWords(vector.field0)[0]=replacement;f.trace.push('UsedA');};
 f.world.restoreNativeTowelPetColor=index=>{assert.equal(index,0);f.trace.push('restore');f.s.field0=foreign;};
 const original=f.world.invokeNativeFamilyRoomToyUpdateVirtual;f.world.invokeNativeFamilyRoomToyUpdateVirtual=(a,t,slot,...args)=>{if(slot===0x2a8||slot===0x1f8)assert.equal(t,foreign);return original(a,t,slot,...args);};
 f.run();assert.deepEqual(f.trace,['UsedA','restore','sound','refresh']);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Towel pending animation and unheld gates avoid candidate queries but retain base and refresh',()=>{
 for(const pending of [true,false]){const f=updateFixture();if(pending){f.stack.field90=1;f.stack.field98=0;}else f.s.field3c38=null;f.world.enumerateNativeTowelPets=()=>assert.fail('query passed native gate');const before=f.heap.diagnostics();f.run();assert.deepEqual(f.trace,['refresh']);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);}
});
test('Towel retires vector EH ownership before its final free callback',()=>{const f=updateFixture();f.s.field3c38=null;const original=f.world.freeNativePetConstruction;let calls=0;f.world.freeNativePetConstruction=p=>{calls++;original(p);throw Object.assign(Error('native free'),{nativeCode:4});};const before=f.heap.diagnostics();assert.throws(f.run,{nativeCode:4});assert.equal(calls,1);assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('both Salon deleting destructors release real Filmstrips and detach native observers',()=>{for(const name of ['Sponge','Towel']){const f=fixture(name),{world,heap,s}=f;Object.assign(world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}});const observer=constructNativeSpriteReference({});observer.fieldc=f.actor;createNativeReferenceLink(world).link(observer,s.field3c68);for(const key of ['field3c24','field3c60'])s[key]=createNativeTextureBitmap(world).construct(world.allocateNativePetConstruction(0x150),null);createNativeActorDeletion(world).invoke(f.actor,s.field0,0,1);assert.equal(observer.fieldc,null);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);}});
