import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind,isNativeFamilyRoomToyDrinkableTable} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeFamilyRoomToyFactory} from '../../web/petz/native-family-room-toy-factory.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteHotC,NATIVE_SPRITE_HOTC_MODULES,nativeSpriteHotCDrinkable,nativeSpriteHotCEatOffset} from '../../web/petz/native-sprite-hotc.js';
import {createNativePetState37,NATIVE_STATE37_CAST_TYPES} from '../../web/petz/native-pet-state37.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

// Sprite_HotC 49c6a0..49ca46 with its SpriteDrinkable subobject at 3c68, in the
// Hearts, Stars and Striped Mug modules, with hooked rand. Expected values are
// written out from the original module and EXE bodies.
const row=container=>inventory.find(r=>r.container===container);
const adj=(actor,i)=>actor.execution[`field${(0x3ac4+4*i).toString(16)}`];
const mod=name=>{const r=row(`Toyz/${name}.toy`);return{container:r.container,sha256:r.sha256};};
function fixture({draws=[0],name='Hearts Mug'}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),rolls=[...draws],used=[],shell={flag2c:0,flag2d:1,field30:1,field2f8:-1,field2fc:-1};
 const world={...heap.hostServices,getShlGlobals:()=>shell,getNativeShellGlobalStorage:()=>({global668a84:{flag10:0}}),global66a094:null,global66a810:{field4c:null,field50:0},global66a338:{cursor:true},nextRandom:()=>{const value=rolls.length>1?rolls.shift():rolls[0];used.push(value);return value;}};
 const module=mod(name),make=()=>{const raw=world.allocateNativePetConstruction(0x3c84);heap.bytes(raw).fill(0);return createNativeFamilyRoomToyConstruction(world).construct(raw,module);};
 return{heap,world,used,make,module};
}
test('the three mugs construct Sprite_HotC with module tables, a SpriteDrinkable subobject at 3c68 and a full mug',()=>{
 assert.deepEqual(NATIVE_SPRITE_HOTC_MODULES,['Toyz/Hearts Mug.toy','Toyz/Stars Mug.toy','Toyz/Striped Mug.toy']);
 for(const name of ['Hearts Mug','Stars Mug','Striped Mug']){
  const f=fixture({name}),mug=f.make(),s=mug.execution,drink=nativeSpriteHotCDrinkable(mug);
  assert.equal(nativeFamilyRoomToyKind(s.field0),'hotc');assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'hotc');assert.equal(s.field0.rva,0x24c0);
  assert.equal(s.field3c78.field4,s.field3c78);assert.equal(s.field130.field4,0x3c78-0x130);
  assert.equal(drink.field0.rva,0x2470);assert.ok(isNativeFamilyRoomToyDrinkableTable(drink.field0));assert.ok(!isNativeFamilyRoomToyDrinkableTable(s.field0));
  assert.equal(drink.field4,0);assert.equal(s.field3c6c,0);
  assert.deepEqual([s.flag365c,s.flag365d,s.flag365e,s.flag3660,s.field366c],[1,1,1,1,5]);assert.deepEqual(f.used,[]);
 }
});
test('module +2e4 writes the mug adjectives in rand order; only adjective 6 differs between modules',()=>{
 const draws=[0,4,8,12,16,20,24];
 for(const [name,six] of [['Hearts Mug',10],['Stars Mug',5],['Striped Mug',3]]){
  const f=fixture({draws:[...draws],name}),mug=f.make();
  createNativeFamilyRoomToyInitialization(f.world).invoke(mug,mug.execution.field0,0x2e4,1,null);
  // rand>>2 = 0..6 for the seven drawn rows: 8, 9, 10, 11, 12, 13 and 26.
  assert.deepEqual([2,6,7,8,9,10,11,12,13,26].map(i=>adj(mug,i)),[5,six,4,55,71,28,93,79,10,21]);assert.equal(f.used.length,7);
 }
 const f=fixture({draws:[8]}),later=f.make();createNativeFamilyRoomToyInitialization(f.world).invoke(later,later.execution.field0,0x2e4,0,null);
 assert.equal(adj(later,2),-1);assert.equal(f.used.length,0);
});
test('DoDrink shows DrinkA once and empties the mug; IsMoreToDrink is true only while full',()=>{
 const f=fixture(),mug=f.make(),drink=nativeSpriteHotCDrinkable(mug),seen=[];mug.execution.field3c24={strip:true};
 f.world.selectNativeToyFilmstrip4351a0=(film,name)=>seen.push([film===mug.execution.field3c24,name]);
 const api=createNativeSpriteHotC(f.world);
 assert.equal(api.invoke(drink,drink.field0,4),1);
 api.invoke(drink,drink.field0,0,{pet:true});assert.deepEqual(seen,[[true,'DrinkA']]);assert.equal(drink.field4,1);
 assert.equal(api.invoke(drink,drink.field0,4),0);
 api.invoke(drink,drink.field0,0,{pet:true});assert.equal(seen.length,1);
});
test('grab, drop and SetUsed play the A groups while full and the E groups once drunk',()=>{
 for(const drunk of [0,1]){
  const f=fixture(),mug=f.make(),s=mug.execution,seen=[];nativeSpriteHotCDrinkable(mug).field4=drunk;
  s.flag3666=1;s.field3c24={field114:{field90:5,field98:5}};s.field3654=0;
  Object.assign(f.world,{notifyNativeToyPickup:()=>{},resetNativeToyPickupFilmstrip:(film,value)=>seen.push(['reset',value]),selectNativeToyPickupFilmstrip:(film,name)=>seen.push(['select',name]),selectNativeToyFilmstrip4351a0:(film,name)=>seen.push(['push',name])});
  const dispatch=(actor,table,slot,...args)=>{if(slot===0x18c)return -1;if(slot===0x2a8){seen.push(['foley',...args]);return;}if(slot===0x1f8)return;return createNativeSpriteHotC(f.world,dispatch).invoke(actor,table,slot,...args);};
  // ToySprite pickup and release add their own foley (events 0 and 1).
  dispatch(mug,s.field0,0x198,null);dispatch(mug,s.field0,0x19c,'DroppedA','RestingA');
  const e=drunk?'E':'A';
  assert.deepEqual(seen.filter(x=>x[0]!=='foley'),[['reset',1],['select','Grabbed'+e],['reset',0],['select','Dropped'+e],['select','Resting'+e]]);
  seen.length=0;dispatch(mug,s.field0,0x274,null);assert.deepEqual(seen,[['push','Animate'+e],['push','Resting'+e],['foley',1,-1]]);
  // A sequence still playing skips the groups but not the foley.
  seen.length=0;s.field3c24.field114.field90=6;dispatch(mug,s.field0,0x274,null);assert.deepEqual(seen,[['foley',1,-1]]);
 }
});
test('GetEatOffset clamps the facing to 20 before the quarter step',()=>{
 assert.deepEqual([[0],[7],[-7],[19],[50],[-50]].map(([a])=>{const o=nativeSpriteHotCEatOffset({},a);return[o.field0,o.field4];}),[[0,-5],[-1,-5],[1,-5],[-4,-5],[-5,-5],[5,-5]]);
});
test('State37 casts a mug to its SpriteDrinkable subobject, drinks with 0x19d and calls DoDrink and IsMoreToDrink on it',()=>{
 const f=fixture(),mug=f.make(),drink=nativeSpriteHotCDrinkable(mug),events=[];
 const actor={kind:'pet',execution:{field0:{address:0x5b88c0},field3068:1<<17,field4b30:0x19d,field4b68:0,field4b70:10,field4b74:20,field3d50:{field0:{address:0x5bf1ec}},field4b1c:mug}};
 const world={...f.world,invokeNativeState37Virtual:(a,t,slot,...args)=>{
  events.push([a===drink?'D':a===mug?'M':'A',slot,t===drink.field0?'drinkable':'']);
  if(a===drink)return createNativeSpriteHotC(f.world).invoke(a,t,slot,...args);
  if(slot===0x18c)return 5;if(slot===0x318){args[0].field0=10;args[0].field4=20;return args[0];}
  if(slot===0xf8){args[0].field0=0;args[0].field4=0;return args[0];}if(slot===0x328){args[0].fieldc=10;return args[0];}
  if(slot===0x4a0){args[0].field0=0;return 0;}return 0;}};
 f.world.selectNativeToyFilmstrip4351a0=()=>{};mug.execution.field3c24={strip:true};
 createNativePetState37(world).execute(actor,0,0);
 // +18c(2) is 5, but a mug is no Sprite_Bowl; the drink branch then empties it and resets with (0,5).
 const drinkCalls=events.filter(e=>e[0]==='D');assert.deepEqual(drinkCalls,[['D',0,'drinkable'],['D',4,'drinkable']]);
 assert.equal(drink.field4,1);assert.ok(events.some(e=>e[0]==='A'&&e[1]===0x84));
 const entry={kind:'pet',execution:{...actor.execution,field4b30:0}};
 const enter={...world,invokeNativeState37Virtual:(a,t,slot,...args)=>{if(slot===0x18c)return 4;if(slot===0x374)return 100;if(slot===0x318){args[0].field0=0;args[0].field4=0;return args[0];}return 0;}};
 createNativePetState37(enter).execute(entry,1,1);assert.equal(entry.execution.field4b30,0x19d);
 assert.equal(NATIVE_STATE37_CAST_TYPES.drinkable,0x6462e8);
});
test('factory builds each mug at selector 0, GetFilmstrip names it, and teardown releases the 3c78 head',()=>{
 for(const name of ['Hearts Mug','Stars Mug','Striped Mug']){
  const f=fixture({name}),factory=createNativeFamilyRoomToyFactory(f.world,f.heap),library={},module=row(`Toyz/${name}.toy`);
  const info=selector=>{const raw=f.world.allocateNativePetConstruction(0x430);const v=f.heap.bytes(raw);v.fill(0);new DataView(v.buffer,v.byteOffset,v.length).setUint32(0x308,selector,true);return Object.assign(raw,{field308:selector});};
  const mug=factory.getSprite(module,info(0),library),aux=factory.getSprite(module,info(1),library);
  assert.equal(nativeFamilyRoomToyKind(mug.execution.field0),'hotc');assert.equal(aux.field0.rva,0x2454);
  assert.equal(factory.castDownload(mug),mug);assert.equal(factory.castDownload(aux),null);
  const s=mug.execution;s.field4=null;const ref=constructNativeSpriteReference({});ref.fieldc=mug;createNativeReferenceLink(f.world).link(ref,s.field3c78);
  createNativeActorDeletion(f.world).invoke(mug,s.field0,0,1);assert.equal(ref.fieldc,null);assert.equal(f.heap.stackDiagnostics().frames,0);
  const paths=[];let stack;f.world.getNativeDownloadFilmstripStackBytes=n=>stack=new Uint8Array(n);
  f.world.allocateNativePetConstruction=()=>{paths.push(Buffer.from(stack).toString('latin1').split('\0')[0]);throw Error('stop');};
  assert.throws(()=>factory.invokeExport(module,factory.getProcAddress(module,'GetFilmstrip'),{field308:0},library),/stop/);
  const code={'Hearts Mug':'H1','Stars Mug':'S1','Striped Mug':'S2'}[name];
  assert.deepEqual(paths,[`\\Art\\Sprites\\Toyz\\HotC_${code}\\HotC_${code}_Away.spr`]);
 }
});
