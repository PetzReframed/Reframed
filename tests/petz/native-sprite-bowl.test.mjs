import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteBowl,nativeSpriteBowlEatOffset,NATIVE_SPRITE_BOWL_MODULES} from '../../web/petz/native-sprite-bowl.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativePetState37,NATIVE_STATE37_CAST_TYPES} from '../../web/petz/native-pet-state37.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// Sprite_Bowl 4947f0..49505f over the seven bowl modules, with hooked rand and
// Filmstrip PushGroup. Expected values are written out from the original bodies.
const row=container=>inventory.find(r=>r.container===container);
function fixture({draws=[0]}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),pushes=[],rolls=[...draws],used=[];
 const world={...heap.hostServices,getShlGlobals:()=>({flag2c:0,flag2d:1,field30:1}),getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},global66a820:{field0:{address:1}},
  nextRandom:()=>{const value=rolls.length>1?rolls.shift():rolls[0];used.push(value);return value;},selectNativeToyFilmstrip4351a0:(_film,name)=>pushes.push(name)};
 const construct=container=>{const r=row(container),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c94),{container:r.container,sha256:r.sha256});actor.execution.field3c24={field114:{field90:0,field98:0},field112:0};return actor;};
 return{heap,world,pushes,used,rolls,construct};
}
test('all seven bowl modules construct Sprite_Bowl with module tables, relocated head and constructor state',()=>{
 assert.deepEqual(NATIVE_SPRITE_BOWL_MODULES,['Toyz/Blue Dog Food Bowl.toy','Toyz/Gray Dog Food Bowl.toy','Toyz/Green Cat Food Bowl.toy','Toyz/Red Cat Food Bowl.toy','Toyz/Plate of Leftovers.toy','Toyz/Brown Water Bowl.toy','Toyz/White Water Bowl.toy']);
 for(const container of NATIVE_SPRITE_BOWL_MODULES){
  const f=fixture({draws:[4*161]}),actor=f.construct(container),s=actor.execution,t=nativeFamilyRoomToyTables(row(container));
  assert.equal(nativeFamilyRoomToyKind(s.field0),'bowl');assert.equal(s.field0.rva,0x24b4);assert.equal(s.field3430.field0.rva,0x2480);assert.equal(s.field364c.field0.rva,0x2470);
  assert.equal(s.field3c88.field0.rva,0x2460);assert.equal(s.field3c88.field4,s.field3c88);assert.equal(s.field130.field4,0x3b58);assert.equal(t.root.rva,0x24b4);
  for(const n of [0x365c,0x365d,0x365e,0x3660])assert.equal(s[`flag${n.toString(16)}`],1);assert.equal(s.field366c,5);
  assert.deepEqual([s.field3c68,s.field3c6c,s.field3c70,s.flag3c74,s.field3c78,s.field3c7c,s.field3c80,s.flag3c84],[0,100,0,0,0,1281,3,0]);
  assert.deepEqual(f.used,[4*161]);
 }
});
test('module +2e4 writes the per-module adjectives in rand order; food bowls always hold five portions',()=>{
 const f=fixture(),red=f.construct('Toyz/Red Cat Food Bowl.toy'),s=red.execution,init=createNativeFamilyRoomToyInitialization(f.world),adj=i=>s[`field${(0x3ac4+4*i).toString(16)}`];f.used.length=0;f.rolls.splice(0,1,0,4,8,12,16,20,24,28);
 init.invoke(red,s.field0,0x2e4,1,null);
 assert.deepEqual([2,6,7,8,9,10,11,12,13,26,32].map(adj),[5,2,3,75,91,28,93,79,10,21,22]);assert.equal(s.field3c68,5);assert.equal(f.used.length,8);
 const later=f.construct('Toyz/Blue Dog Food Bowl.toy');later.execution.field3c68=0;f.used.length=0;init.invoke(later,later.execution.field0,0x2e4,0,null);assert.equal(later.execution.field3c68,5);assert.equal(f.used.length,0);
 const g=fixture({draws:[4]}),water=g.construct('Toyz/White Water Bowl.toy'),w=water.execution,wadj=i=>w[`field${(0x3ac4+4*i).toString(16)}`];
 createNativeFamilyRoomToyInitialization(g.world).invoke(water,w.field0,0x2e4,1,null);
 assert.deepEqual([2,6,7,8,9,10,11,12,14,26,32].map(wadj),[5,0,14,76,91,29,46,76,91,16,16]);assert.equal(w.field3c68,0);
});
test('Eat takes the bite size, steps UsedA..UsedF by portion and resets the refill timer',()=>{
 const f=fixture({draws:[0]}),bowl=f.construct('Toyz/Red Cat Food Bowl.toy'),s=bowl.execution,api=createNativeSpriteBowl(f.world);s.field3c68=5;
 const seen=[];for(let i=1;i<=34;i++){const done=api.invoke(bowl,s.field0,0x254);if([1,7,33,34].includes(i))seen.push([i,done,s.field3c6c,s.field3c70,f.pushes.at(-1)]);}
 assert.deepEqual(seen,[[1,0,97,0,'UsedA'],[7,0,79,1,'UsedB'],[33,0,1,4,'UsedE'],[34,1,0,5,'UsedF']]);
 assert.equal(s.field3c7c,1280);assert.equal(api.invoke(bowl,s.field0,0x250),0);assert.equal(api.invoke(bowl,s.field0,0x25c),3);
 s.field3c24.field114.field90=1;f.pushes.length=0;s.field3c78=2;api.invoke(bowl,s.field0,0x254);assert.deepEqual(f.pushes,[]);assert.equal(s.field3c7c,320);
 const water=f.construct('Toyz/Brown Water Bowl.toy'),w=water.execution;assert.equal(api.invoke(water,w.field0,0x254),0);assert.equal(w.field3c6c,100);
});
test('size, medicated, used, rush and eat offset follow the recovered bodies',()=>{
 const f=fixture({draws:[0]}),bowl=f.construct('Toyz/Green Cat Food Bowl.toy'),s=bowl.execution,sounds=[],api=createNativeSpriteBowl(f.world,(a,t,slot,...args)=>{sounds.push(slot);if(slot===0x2a8)return api.foley(a,...args);return slot===0x34?{field0:0,field4:0}:undefined;});
 s.field3c6c=0;api.invoke(bowl,s.field0,0x2ec,30);assert.equal(s.field3c6c,30);api.invoke(bowl,s.field0,0x2ec,200);assert.equal(s.field3c6c,100);
 api.invoke(bowl,s.field0,0x2f8,0x101);assert.equal(api.invoke(bowl,s.field0,0x2f4),1);
 f.used.length=0;assert.equal(api.invoke(bowl,s.field0,0x2f0,2),0);assert.equal(f.used.length,0);
 s.flag3c74=1;s.field3c70=3;s.field3c7c=2000;assert.equal(api.invoke(bowl,s.field0,0x2f0,2),2);assert.equal(s.field3c78,2);assert.equal(s.field3c7c,320);assert.equal(f.pushes.at(-1),'UsedD');
 s.field3c7c=5;api.invoke(bowl,s.field0,0x2f0,9);assert.equal(s.field3c78,3);assert.equal(s.field3c7c,5);
 f.world.global66a0c0=1;f.world.invokeNativeAlpoEventSoundAreaVirtual=()=>3;const played=[];f.world.playNativeSpriteBowlSound=(a,out,...args)=>played.push(args);f.pushes.length=0;
 api.invoke(bowl,s.field0,0x274,null);assert.deepEqual(f.pushes,['UsedD','RestingD']);assert.deepEqual(sounds,[0x2a8,0x2ac,0x34]);assert.deepEqual(played,[[0,0,100,0,0]]);
 assert.deepEqual(nativeSpriteBowlEatOffset({},100),{field0:-12,field4:-5});assert.deepEqual(nativeSpriteBowlEatOffset({},-7),{field0:1,field4:-5});
 assert.deepEqual(createNativeToyUpdateVirtuals(f.world)(bowl,s.field0,0x258,{},20),{field0:-5,field4:-5});
});
test('drops on a slow non-type3 cell stay silent; water bowls draw their slosh variant',()=>{
 const f=fixture({draws:[4]}),water=f.construct('Toyz/White Water Bowl.toy'),s=water.execution,played=[],api=createNativeSpriteBowl(f.world,(a,t,slot)=>slot===0x34?{field0:0,field4:0}:undefined);
 f.world.invokeNativeAlpoEventSoundAreaVirtual=()=>1;f.world.playNativeSpriteBowlSound=(a,out,...args)=>played.push(args);
 api.foley(water,4,-1);assert.deepEqual(played,[]);
 const bytes=f.heap.bytes(water);new DataView(bytes.buffer,bytes.byteOffset,bytes.length).setFloat64(0x3bd0,10.5,true);f.used.length=0;
 api.foley(water,1,-1);assert.deepEqual(played,[[1,0,100,0,0]]);assert.deepEqual(f.used,[4]);
});
test('RunAlways refills a self-refilling bowl one frame per expired timer; RunUpdate shows the grabbed frame',()=>{
 const f=fixture({draws:[0]}),bowl=f.construct('Toyz/Plate of Leftovers.toy'),s=bowl.execution,calls=[];let holder=null;
 const api=createNativeSpriteBowl(f.world,(a,t,slot,...args)=>{calls.push([slot,...args]);return slot===0x21c?holder:undefined;});
 Object.assign(s,{field3c68:5,field3c70:3,field3c7c:1,field3c78:1,field3b64:{field10c:3}});s.flag3c74=1;
 api.afterHistory(bowl);assert.deepEqual([s.field3c70,s.field3c6c,s.field3c7c,s.field3c78],[2,60,320,0]);assert.deepEqual(f.pushes,['UsedC']);assert.deepEqual(calls.at(-1),[0x4c,1]);
 s.field3c7c=1;s.flag3c74=0;calls.length=0;api.afterHistory(bowl);assert.equal(s.field3c70,2);assert.equal(s.field3c7c,0);assert.deepEqual(calls,[[0x21c]]);
 holder={};s.field3c7c=4;api.afterHistory(bowl);assert.equal(s.field3c7c,4);
 s.field3320=0;f.pushes.length=0;api.afterUpdate(bowl);assert.deepEqual(f.pushes,[]);holder=f.world.global66a338;api.afterUpdate(bowl);assert.deepEqual(f.pushes,['GrabbedC']);
});
test('entering a type4/5 host refills a bowl through the AlpoSprite host cast',()=>{
 const f=fixture(),bowl=f.construct('Toyz/Red Cat Food Bowl.toy'),s=bowl.execution,owner=f.construct('Toyz/Gray Dog Food Bowl.toy');owner.execution.field3ac4=4;
 const api=createNativeSpriteBowl(f.world),seen=[];f.world.castNativeHost=(a,host,type)=>{seen.push(type);return owner;};f.world.invokeNativeToyAlpoAdded=()=>{};s.flag3666=0;
 s.field3c6c=12;s.field3c70=4;s.field3ae0=6;s.field3b08=9;api.added(bowl,{field0:{address:0x777777}});
 assert.deepEqual(seen,['AlpoSprite']);assert.deepEqual([s.field3c6c,s.field3c70,s.field3b08],[100,0,0]);
 owner.execution.field3ac4=2;s.field3c6c=12;api.added(bowl,{field0:{address:0x777777}});assert.equal(s.field3c6c,12);
});
test('State37 bites a real bowl through Sprite_Bowl and casts only Sprite_Bowl targets',()=>{
 const f=fixture({draws:[0]}),bowl=f.construct('Toyz/Red Cat Food Bowl.toy'),s=bowl.execution,real=createNativePetState37(f.world);s.field3c68=5;s.field3c6c=6;s.flag3c84=1;s.field3acc=5;s.field3ad0=3;
 const CAT={address:0x5b88c0},events=[],actor={execution:{field0:CAT,field3068:1<<17,field4b30:0x19c,field4b68:0,field3d50:{field0:{address:0x5bf1ec}},field4b64:{field5bb78:'history'},field4b70:0,field4b74:0}};actor.execution.field4b1c=bowl;
 const world={...f.world,invokeNativeState37Virtual:(a,t,slot,...args)=>{
  if(a===bowl)return real.invoke(a,t,slot,...args);events.push([slot,...args.filter(x=>typeof x!=='object')]);
  if(slot===0x4a0){args[0].field0=0;return 0;}if(slot===0x318||slot===0xf8){args[0].field0=0;args[0].field4=0;return args[0];}if(slot===0x328){Object.assign(args[0],{fieldc:10});return args[0];}return 0;},
  recordNativePetInteractionHistory4ee5a0:()=>{}};
 const state=createNativePetState37(world);
 state.execute(actor,0,0);
 assert.equal(s.flag3c84,0);assert.equal(s.field3c6c,3);assert.equal(s.field3c70,4);assert.deepEqual(events.filter(e=>e[0]===0x84),[[0x84,0,5]]);assert.equal(events.some(e=>e[0]===0x730),true);
 const fresh=fixture().construct('Toyz/Red Cat Food Bowl.toy');assert.equal(real.invoke(fresh,fresh.execution.field0,0x250),100);
});
test('bowl teardown retires the relocated head and frees every allocation',()=>{
 for(const container of NATIVE_SPRITE_BOWL_MODULES){
  const f=fixture(),actor=f.construct(container),s=actor.execution,ref=constructNativeSpriteReference({});s.field3c24=null;ref.fieldc=actor;createNativeReferenceLink(f.world).link(ref,s.field3c88);
  createNativeActorDeletion(f.world).invoke(actor,s.field0,0,1);assert.equal(ref.fieldc,null);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
