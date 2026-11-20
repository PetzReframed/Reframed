import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdoptionBallConstruction,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {createNativeAdoptionBallUpdate} from '../../web/petz/native-adoption-ball-update.js';
import {createNativeToyClassOverrides} from '../../web/petz/native-toy-class-overrides.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeLightFrameHost} from '../../web/petz/native-light-frame-host.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from '../../web/petz/native-mouse-sprite-construction.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
function fixture(color='Gold'){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container===`Toyz/${color} Hoop.toy`);
 const actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),'hoop',module),s=actor.execution,calls=[];
 s.field3c24={field10:ansi('RestingA')};world.runNativeToyAlpoUpdate=()=>calls.push('base');
 world.invokeNativeToyClassVirtual=(a,t,slot,...args)=>{if(slot===0x1f8){calls.push('refresh');return;}return createNativeToyClassOverrides(world).virtual(a,t,slot,...args);};
 world.releaseNativeToy4ebb50=(a,...args)=>calls.push(args);
 return{heap,world,actor,s,calls,api:createNativeToyClassOverrides(world),host:createNativeAdoptionBallUpdate(world)};
}
test('both hoop modules preserve native layout, RNG and hold point with Silver Hoop gray correction',()=>{
 for(const color of['Gold','Silver']){const f=fixture(color),raw=f.heap.bytes(f.actor);assert.deepEqual([f.s.field0.rva,f.s.field3430.field0.rva,f.s.field364c.field0.rva,f.s.field3c68.field0.rva],[0x2490,0x245c,0x244c,0x243c]);assert.equal(nativeAdoptionBallHeadOffset(f.s.field0),0x3c68);assert.equal(raw[0x3c64],0xa5);assert.equal(f.s.field366c,5);assert.equal(raw[0x366a],1);
  const rolls=[43,19];f.world.nextRandom=()=>rolls.shift();const init=createNativeAdoptionBallInitialization(f.world);init.properties(f.actor,f.s.field0,1,0);assert.deepEqual([2,6,7,8,9,10].map(i=>f.s['field'+(0x3ac4+i*4).toString(16)]),[40,color==='Silver'?10:4,8,100,50,32]);assert.equal(rolls.length,0);init.properties(f.actor,f.s.field0,0,0);
  for(const invoke of[(...a)=>createNativeToyUpdateVirtuals(f.world)(...a),(...a)=>createNativeLightFrameHost(f.world).invoke(...a)]){const out={};assert.equal(invoke(f.actor,f.s.field0,0x204,out),out);assert.deepEqual(out,{x:192,y:154});}
 }
});

test('hoop restoration preserves all saved descriptors including legacy and custom colors without RNG draws',()=>{
 for(const color of['Gold','Silver'])for(const savedColor of[-1,0,4,5,10]){
  const f=fixture(color),init=createNativeAdoptionBallInitialization(f.world);
  const saved=Array.from({length:37},(_,i)=>i===6?savedColor:i*3+17);
  for(let i=0;i<saved.length;i++)f.s['field'+(0x3ac4+i*4).toString(16)]=saved[i];
  f.world.nextRandom=()=>assert.fail('restoring hoop descriptors must not draw RNG');
  init.properties(f.actor,f.s.field0,0,0);
  assert.deepEqual(Array.from({length:37},(_,i)=>f.s['field'+(0x3ac4+i*4).toString(16)]),saved);
 }
});
test('Hoop Host refresh precedes grabbing update and live strip is reloaded after base refresh',()=>{
 const f=fixture(),update=()=>f.host.invoke(f.actor,f.s.field3430.field0,8),before=f.heap.stackDiagnostics();
 for(const group of['DroppedA','RestingA','GrabbedA','droppeda']){f.calls.length=0;f.s.field3c24={field10:ansi(group)};update();assert.deepEqual(f.calls,['base','refresh']);assert.equal(f.heap.bytes(f.actor)[0x3667],Number(group!=='DroppedA'));}
 f.world.invokeNativeToyClassVirtual=(a,t,slot)=>{assert.equal(slot,0x1f8);assert.equal(f.heap.stackDiagnostics().bytes-before.bytes,256);f.s.field3c24={field10:ansi('DroppedA')};};update();assert.equal(f.heap.bytes(f.actor)[0x3667],0);assert.deepEqual(f.heap.stackDiagnostics(),before);
 f.world.runNativeToyAlpoUpdate=()=>{throw Object.assign(Error('native'),{nativeCode:9});};assert.throws(update,{nativeCode:9});assert.deepEqual(f.heap.stackDiagnostics(),before);
});
test('drop chooses RestingA only for a pet last-holder, retains low-byte predicate and second argument',()=>{
 const f=fixture(),virtual=createNativeToyUpdateVirtuals(f.world),rest=ansi('CallerRest'),drop=ansi('CallerDrop');
 for(const[holder,expected]of[[null,drop],[{execution:{field0:NATIVE_MOUSE_SPRITE_TABLES.root}},drop],[{execution:{field0:{address:0x5b88c0}}},'RestingA']]){f.s.field3c48=holder;virtual(f.actor,f.s.field0,0x19c,drop,rest);assert.deepEqual(f.calls.pop(),[expected,rest]);}
 for(const n of[256,257]){const holder={};f.s.field3c48=holder;f.world.invokeNativeToyClassVirtual=(a,t,slot,value)=>{assert.equal(t,f.s.field0);assert.equal(slot,0x26c);assert.equal(value,holder);return n;};virtual(f.actor,f.s.field0,0x19c,drop,rest);assert.deepEqual(f.calls.pop(),[n===257?'RestingA':drop,rest]);}
});
test('property initializer captures rand after fixed properties and captures each current root before its draw',()=>{
 const f=fixture(),first=f.s.field0,second={},third={},seen=[];let draws=0;
 const random=()=>{draws++;f.world.nextRandom=()=>assert.fail('native EDI callback was reloaded');f.s.field0=draws===1?second:third;return 0;};
 f.world.nextRandom=()=>assert.fail('rand captured before fixed property writes');
 f.world.invokeNativeStarterToyVirtual=(a,t,slot,index,value)=>{seen.push([t,index,value]);if(index===8)f.world.nextRandom=random;};
 createNativeAdoptionBallInitialization(f.world).properties(f.actor,first,1,0);assert.equal(draws,2);assert.deepEqual(seen.slice(-2),[[first,9,40],[second,10,28]]);
});
test('both hoop scalar destructors release actual strips and detach observers with exact heap and stack restoration',()=>{
 for(const color of['Gold','Silver']){const f=fixture(color),{world,heap,s}=f;Object.assign(world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}});
  const observer=constructNativeSpriteReference({});observer.fieldc=f.actor;createNativeReferenceLink(world).link(observer,s.field3c68);
  for(const key of['field3c24','field3c60'])s[key]=createNativeTextureBitmap(world).construct(world.allocateNativePetConstruction(0x150),null);
  const captured=s.field0;s.field0={};createNativeActorDeletion(world).invoke(f.actor,captured,0,1);assert.equal(observer.fieldc,null);assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
