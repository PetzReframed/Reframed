import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';
import {createNativePirateFlag,nativePirateFlagFilmstripTables,isNativePirateFlagFilmstripTable} from '../../web/petz/native-pirate-flag.js';
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},raw=world.allocateNativePetConstruction(0x3c84),actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw),calls=[],draws=[],chances=[];
 views.pointers.add(0x3c70);views.pointers.add(0x3c74);const tail=views.record(0x3c68,16);
 for(let i=0;i<16;i+=4)Object.defineProperty(s,'field'+(0x3c68+i).toString(16),{configurable:true,get:()=>tail['field'+i.toString(16)],set:n=>tail['field'+i.toString(16)]=n});
 s.field0={module:{container:'Toyz/Pirate Flag.toy'}};s.field3c70={name:'normal',field114:{field90:1,field98:0}};s.field3c74={name:'large',field114:{field90:1,field98:0}};s.field3c24=s.field3c70;s.field3c38=null;
 world.resetNativeToyFilmstrip435b00=(film,zero)=>{assert.equal(zero,0);calls.push(['reset',film.name]);};
 world.selectNativeToyFilmstrip4351a0=(film,name)=>calls.push(['group',film.name,name]);
 world.nextRandom=()=>{assert.ok(draws.length,'unexpected random draw');return draws.shift();};
 let dispatch=(a,t,slot,...args)=>{assert.equal(a,actor);calls.push(['virtual',slot,...args]);if(slot===0x2b8){assert.ok(chances.length,'unexpected chance draw');return chances.shift();}if(slot===0x21c)return s.field3c38;if(slot===0x1f8||slot===0x2a4)return;assert.fail('unexpected virtual '+slot);};
 const api=createNativePirateFlag(world,(...args)=>dispatch(...args));
 return{heap,world,actor,s,calls,draws,chances,api,setDispatch:f=>dispatch=f};
}
// Every leaf of the original five-way jump table, with exact short-circuit draws.
for(const[state,answers,thresholds,group,next]of[
 [0,[1],[20],'FlappingSmaller',1],[0,[0,1],[20,10],'FlappingSmall',2],[0,[0,0],[20,10],'RestingA',0],
 [1,[1],[50],'RestingA',0],[1,[0,1],[50,20],'FlappingSmall',2],[1,[0,0,1],[50,20,5],'FlappingMedium',3],[1,[0,0,0],[50,20,5],'FlappingSmaller',1],
 [2,[1],[40],'Resting',0],[2,[0,1],[40,20],'FlappingSmaller',1],[2,[0,0,1],[40,20,10],'FlappingMedium',3],[2,[0,0,0,1],[40,20,10,2],'FlappingLarge',4],[2,[0,0,0,0],[40,20,10,2],'FlappingSmall',2],
 [3,[1],[40],'Resting',0],[3,[0,1],[40,20],'FlappingSmaller',1],[3,[0,0,1],[40,20,10],'FlappingMedium',3],[3,[0,0,0,1],[40,20,10,15],'FlappingLarge',4],[3,[0,0,0,0],[40,20,10,15],'FlappingSmall',2],
 [4,[1],[40],'FlappingMedium',3],[4,[0,1],[40,20],'FlappingSmall',2],[4,[0,0,1],[40,20,5],'FlappingLarge',4],[4,[0,0,0],[40,20,5],'FlappingSmaller',1]
])test(`flag state${state} chance${answers.join('')} preserves group, strip and draw order`,()=>{
 const f=fixture();f.s.field3c68=state;f.chances.push(...answers);f.api.choose(f.actor);
 assert.equal(f.s.field3c68,next);assert.deepEqual(f.calls[0],['reset',state===4?'large':'normal']);assert.deepEqual(f.calls.at(-1),['group',state===4?'large':'normal',group]);assert.deepEqual(f.calls.filter(c=>c[0]==='virtual').map(c=>c[2]),thresholds);assert.equal(f.chances.length,0);
});
test('selection reloads live state after reset; invalid unsigned state only resets',()=>{
 const f=fixture();f.s.field3c68=4;f.world.resetNativeToyFilmstrip435b00=film=>{assert.equal(film,f.s.field3c74);f.s.field3c68=0;};f.chances.push(0,0);f.api.choose(f.actor);assert.deepEqual(f.calls.at(-1),['group','large','RestingA']);
 f.world.resetNativeToyFilmstrip435b00=()=>{};f.calls.length=0;f.s.field3c68=-1;f.api.choose(f.actor);assert.deepEqual(f.calls,[]);
});
test('drop pushes DroppedA before clearing state, without resetting or changing strips',()=>{
 const f=fixture();f.s.field3c68=4;f.s.field3c24=f.s.field3c74;f.world.selectNativeToyFilmstrip4351a0=(film,name)=>{assert.equal(f.s.field3c68,4);assert.equal(film,f.s.field3c74);assert.equal(name,'DroppedA');};f.api.dropped(f.actor);assert.equal(f.s.field3c68,0);assert.equal(f.s.field3c24,f.s.field3c74);assert.deepEqual(f.calls,[]);
});
test('update runs Alpo before live stack exhaustion, skips group choice when held, then refreshes',()=>{
 const f=fixture();f.s.field3c6c=9;f.chances.push(0,0);f.api.runUpdate(f.actor,()=>{f.calls.push(['base']);f.s.field3c70.field114.field98=1;});assert.deepEqual(f.calls[0],['base']);assert.equal(f.s.field3c6c,8);assert.deepEqual(f.calls.at(-1),['virtual',0x1f8]);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 f.calls.length=0;f.s.field3c38={};f.api.runUpdate(f.actor,()=>{});assert.deepEqual(f.calls.map(c=>c[1]),[0x21c,0x1f8]);
});
test('large-state failed sound chance falls through to a second independent chance',()=>{
 const f=fixture();f.s.field3c68=3;f.s.field3c6c=0;f.chances.push(0,1);f.draws.push(4);f.api.runUpdate(f.actor,()=>{});
 assert.deepEqual(f.calls.filter(c=>c[1]===0x2b8).map(c=>c[2]),[1,1]);const sound=f.calls.find(c=>c[1]===0x2a4);assert.deepEqual(sound.slice(3),[1,0,100,0,0]);assert.equal(f.s.field3c6c,5);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('large-state successful sound uses four choices, original delay and one refresh',()=>{
 const f=fixture();f.s.field3c68=4;f.s.field3c6c=1;f.chances.push(1);f.draws.push(12);f.api.runUpdate(f.actor,()=>{});assert.equal(f.s.field3c6c,15);assert.deepEqual(f.calls.filter(c=>c[1]===0x2b8).map(c=>c[2]),[1]);assert.equal(f.calls.filter(c=>c[1]===0x1f8).length,1);
});
test('signed countdown wraps before sound gates, and native failures unwind automatic storage',()=>{
 const f=fixture();f.s.field3c68=4;f.s.field3c6c=-2147483648;f.api.runUpdate(f.actor,()=>{});assert.equal(f.s.field3c6c,2147483647);assert.equal(f.chances.length,0);
 assert.throws(()=>f.api.runUpdate(f.actor,()=>{throw Object.assign(Error('native'),{nativeCode:7});}),{nativeCode:7});assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('foley captures the root before drawing, and other events retain original Alpo dispatch',()=>{
 const f=fixture(),original=f.s.field0;f.world.nextRandom=()=>{f.s.field0={};return 4;};f.setDispatch((a,t,slot,...args)=>{assert.equal(t,original);assert.equal(slot,0x2a4);assert.deepEqual(args.slice(1),[1,0,100,0,0]);assert.equal(f.heap.stackDiagnostics().bytes,20);});f.api.foley(f.actor,1,99);
 f.world.playNativeToyAlpoFoley=(a,event,flavor)=>{assert.equal(a,f.actor);assert.equal(event,9);assert.equal(flavor,77);};f.api.foley(f.actor,9,77);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('resources load both real-layout strips before choosing the active alias, then sound and banners',()=>{
 const f=fixture(),paths=[];f.s.field3c68=4;f.s.field4=null;f.world.global663324=[{}];
 f.world.loadNativeStarterToyString=(_m,id,out,n)=>{assert.equal(id,1002);assert.equal(n,256);out.set(ansi('Flag_P1'));};
 f.world.constructNativePetz5Filmstrip=(raw,library)=>{assert.equal(library,null);createNativeTextureBitmapStorage(raw);return raw;};
 f.world.loadNativePetz5Filmstrip=(strip,path)=>{paths.push(text(path));assert.ok(isNativePirateFlagFilmstripTable(strip.field0));};
 f.world.resetNativeToyFilmstrip435b00=(film,zero)=>{assert.equal(paths.length,2);assert.equal(film,f.s.field3c74);assert.equal(zero,0);};
 f.world.loadNativeStarterToySounds=(_a,path)=>paths.push(text(path));f.world.loadNativeStarterToyBanner=(_a,_m,_t,path)=>paths.push(text(path));f.api.resources(f.actor);
 assert.deepEqual(paths,['Flag_P1.spr','Flag_P1_FlapLarge.spr','Sounds_Flag_P1.txt','BEvent_Flag_P1.txt'].map(n=>'\\Art\\Sprites\\Toyz\\Flag_P1\\'+n));assert.equal(f.s.field3c24,f.s.field3c74);assert.notEqual(f.s.field3c70,f.s.field3c74);assert.equal(f.s.field3c70.field112,0);assert.equal(f.s.field3c74.field112,0);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 const tables=nativePirateFlagFilmstripTables(f.s.field0.module);assert.equal(tables.root.rva,0x3804);assert.equal(tables.member.rva,0x37e0);assert.equal(isNativePirateFlagFilmstripTable({...tables.root}),false);
});

import {createNativeAdoptionBallConstruction,nativeAdoptionBallHeadOffset} from '../../web/petz/native-adoption-ball-construction.js';
import {createNativeAdoptionBallInitialization} from '../../web/petz/native-adoption-ball-initialization.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-toy-resource-inventory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeTextureBitmap} from '../../web/petz/native-texture-bitmap.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
function constructed(fill=0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(fill)}),world={...heap.hostServices},module=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Pirate Flag.toy'),actor=createNativeAdoptionBallConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),'flag',module);return{heap,world,module,actor,s:actor.execution};}
test('canonical constructor preserves countdown storage and clears only the original flag settings',()=>{
 const f=constructed(0xa5);assert.equal(nativeAdoptionBallHeadOffset(f.s.field0),0x3c78);assert.equal(f.s.field0.rva,0x34e0);assert.equal(f.s.field3430.field0.rva,0x34ac);assert.equal(f.s.field3c68,0);assert.equal(f.s.field3c6c,-1515870811);assert.equal(f.s.field366c,4);
 for(const offset of[0x365c,0x365d,0x365e,0x3660,0x3663])assert.equal(f.heap.bytes(f.actor)[offset],0);
 assert.throws(()=>createNativePirateFlag(f.world).invoke(f.actor,{...f.s.field0},0x19c),/canonical flag table/);
});
test('flag properties capture rand after fixed writes and capture current root before each random draw',()=>{
 const f=constructed(),original=f.s.field0,changed={},seen=[];let draws=0;
 const next=()=>{draws++;f.world.nextRandom=()=>assert.fail('reloaded captured random import');f.s.field0=changed;return 4;};f.world.nextRandom=()=>assert.fail('random captured before fixed writes');
 f.world.invokeNativeStarterToyVirtual=(a,t,slot,index,value)=>{assert.equal(slot,0x190);seen.push([t,index,value]);if(index===8)f.world.nextRandom=next;};
 createNativeAdoptionBallInitialization(f.world).properties(f.actor,original,1,0);assert.equal(draws,2);assert.deepEqual(seen.map(c=>c.slice(1)),[[2,72],[6,1],[7,12],[8,100],[9,36],[10,31]]);assert.equal(seen[4][0],original);assert.equal(seen[5][0],changed);
});
test('flag destructor clears the active alias and destroys each owned strip exactly once',()=>{
 const f=constructed(),{world,heap,s}=f;Object.assign(world,{getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field4c:null,field50:0}});
 const observer=constructNativeSpriteReference({});observer.fieldc=f.actor;createNativeReferenceLink(world).link(observer,s.field3c78);
 const strips=[];for(const key of['field3c70','field3c74']){const film=createNativeTextureBitmap(world).construct(world.allocateNativePetConstruction(0x150),null),tables=nativePirateFlagFilmstripTables(f.module);film.field0=tables.root;film.field8=tables.member;s[key]=film;strips.push(film);}s.field3c24=s.field3c74;
 const order=[];world.invokeNativeFamilyToyDestructionVirtual=(film,table,slot,flags)=>{assert.equal(s.field3c24,null);assert.equal(slot,0);assert.equal(flags,1);order.push(film);createNativeTextureBitmap(world).destroy(film,flags);};
 const captured=s.field0;s.field0={};createNativeActorDeletion(world).invoke(f.actor,captured,0,1);assert.deepEqual(order,strips);assert.equal(observer.fieldc,null);assert.equal(heap.diagnostics().heapAllocations,0);assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});

test('native flag strip destruction failure unwinds only the Toy base; host failure preserves prefix',()=>{
 for(const native of[true,false]){const f=constructed(),s=f.s,first={},second={},events=[],error=Object.assign(Error('strip failure'),native?{nativeCode:11}:{});s.field3c70=first;s.field3c74=second;s.field3c24=second;
  f.world.invokeNativeFamilyToyDestructionVirtual=film=>{events.push(film);throw error;};f.world.destroyNativeFamilyToyAlpo=actor=>{assert.equal(actor,f.actor);events.push('base');};
  assert.throws(()=>createNativeActorDeletion(f.world).invoke(f.actor,s.field0,0,1),e=>e===error);assert.deepEqual(events,native?[first,'base']:[first]);assert.equal(s.field3c24,null);assert.equal(s.field3c70,first);assert.equal(s.field3c74,second);assert.ok(f.heap.bytes(f.actor));
 }
});
test('resource constructor native failure frees its unpublished allocation and unwinds scratch',()=>{
 const f=fixture();f.s.field4=null;f.world.global663324=[{}];f.world.loadNativeStarterToyString=(_m,_id,out)=>out.set(ansi('Flag_P1'));const before=f.heap.diagnostics().heapAllocations;
 f.world.constructNativePetz5Filmstrip=()=>{throw Object.assign(Error('construct'),{nativeCode:21});};assert.throws(()=>f.api.resources(f.actor),{nativeCode:21});assert.equal(f.heap.diagnostics().heapAllocations,before);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});

import {createNativeToyDrawing} from '../../web/petz/native-toy-drawing.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
test('flag Draw uses its current Filmstrip, and public toy virtuals reach its drop, foley and chance bodies',()=>{
 const f=constructed(),film={fieldc:1,field112:3},clip={},bounds={},surface={};f.s.field3c24=film;
 f.world.drawNativeBitmap=(...args)=>{assert.deepEqual(args,[film,3,surface,bounds,clip,253]);return 17;};assert.equal(createNativeToyDrawing(f.world).invoke(f.actor,f.s.field0,0x74,clip,bounds,surface,1),17);
 f.world.selectNativeToyFilmstrip4351a0=(strip,name)=>{assert.equal(strip,film);assert.equal(name,'DroppedA');};f.s.field3c68=3;const virtual=createNativeToyUpdateVirtuals(f.world);virtual(f.actor,f.s.field0,0x19c,null,null);assert.equal(f.s.field3c68,0);
 f.world.nextRandom=()=>0;assert.equal(virtual(f.actor,f.s.field0,0x2b8,1),1);f.world.playNativeToyAlpoFoley=(a,e,m)=>{assert.equal(a,f.actor);assert.equal(e,8);assert.equal(m,9);};virtual(f.actor,f.s.field0,0x2a8,8,9);
});
