import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,isNativeFamilyRoomToyPlainRemoval} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeToyResourceInitialization,isNativePillowFilmstripTable} from '../../web/petz/native-toy-resource-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
import {createNativeTextureBitmapStorage} from '../../web/petz/native-texture-bitmap.js';

function fixture(name){
 const module=inventory.find(row=>row.container===`Toyz/${name}.toy`);
 assert.ok(module,'Run with --experimental-loader ./tests/petz/fixtures/pillow-post-candidates/loader.mjs');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module);
 return{heap,world,actor,module};
}

test('pillow variants retain original colors, six shared random draws and distinct Case removal',()=>{
 for(const [name,color,plain]of [['Red Pillow',2,false],['Red Round Pillow',2,true],['Satin Pillow',5,false]]){
  const {world,actor}=fixture(name);let draws=0;world.nextRandom=()=>++draws*4;
  const api=createNativeFamilyRoomToyInitialization(world);api.properties(actor,actor.execution.field0,1,null);
  for(const [index,value]of Object.entries({2:22,6:color,7:10,8:100,9:36,10:32,19:78,23:94,24:20,26:21}))assert.equal(actor.execution[`field${(0x3ac4+Number(index)*4).toString(16)}`],value,`${name}:${index}`);
  assert.equal(draws,6);assert.equal(isNativeFamilyRoomToyPlainRemoval(actor.execution.field0),plain);
  api.properties(actor,actor.execution.field0,256,null);assert.equal(draws,6,'restoration does not reroll adjectives');
 }
});

test('Burlap Post retains brown color and original large size with Wool shared random distribution',()=>{
 const {world,actor}=fixture('Burlap Scratching Post');let draws=0;world.nextRandom=()=>++draws*4;
 const api=createNativeFamilyRoomToyInitialization(world);api.properties(actor,actor.execution.field0,1,null);
 for(const [index,value]of Object.entries({2:23,6:9,7:12,8:100,9:91,10:30,19:38,23:19,24:60,26:16}))assert.equal(actor.execution[`field${(0x3ac4+Number(index)*4).toString(16)}`],value,`Burlap:${index}`);
 assert.equal(draws,6);api.properties(actor,actor.execution.field0,0,null);assert.equal(draws,6);
});

test('both scratching posts use actual film hold geometry through the shared toy dispatcher',()=>{
 for(const name of ['Wool Scratching Post','Burlap Scratching Post']){
  const {heap,world,actor}=fixture(name),s=actor.execution,call=createNativeToyUpdateVirtuals(world);
  const film=createNativeTextureBitmapStorage(world.allocateNativePetConstruction(0x150));film.fieldc=2;film.field11c.field4=100;film.field11c.field0=80;film.field112=0;s.field3c24=film;
  Object.assign(s,{field140:10,field148:110,field144:20,field14c:100});
  const point={field0:0x5a5a5a5a,field4:0x5a5a5a5a};
  assert.equal(call(actor,s.field0,0x3c,point),point);
  assert.deepEqual(point,{x:138,y:110,field0:138,field4:110});
  s.field3c24=null;s.field3310=-1;
  assert.equal(call(actor,s.field0,0x40,point,200,300),point);
  assert.deepEqual(point,{x:200,y:300,field0:200,field4:300});
  assert.deepEqual([s.field140,s.field144,s.field148,s.field14c],[150,260,250,340]);
  assert.equal(heap.stackDiagnostics().frames,0);
  assert.throws(()=>call(actor,{...s.field0},0x40,{},0,0),/invokeUnknownNativeToyUpdateVirtual/);
 }
});

test('each pillow uses its original static banner, both canonical filmstrip tables and no sound loader',()=>{
 for(const [name,suffix]of [['Red Pillow','R1'],['Red Round Pillow','R2'],['Satin Pillow','H1']]){
  const {heap,world,actor,module}=fixture(name),paths=[];
  Object.assign(world,{global663324:[module],getNativeStarterToyAssetsScratch:(_actor,n)=>new Uint8Array(n),loadNativeStarterToyString:(_module,id,out)=>{assert.equal(id,1002);out.set(Buffer.from('DifferentName\0'));},constructNativePetz5Filmstrip:()=>({discarded:true}),loadNativePetz5Filmstrip:(film,path)=>{assert.equal(film.field0.module,module);assert.equal(film.field0.rva,0x2490);assert.equal(film.field8.rva,0x246c);assert.equal(isNativePillowFilmstripTable(film.field0),true);assert.equal(isNativePillowFilmstripTable({...film.field0}),false);paths.push(Buffer.from(path.subarray(0,path.indexOf(0))).toString());},loadNativeStarterToySounds:()=>assert.fail('Pillow has no sound load'),loadNativeStarterToyBanner:(_actor,_module,_type,path)=>paths.push(path)});
  createNativeToyResourceInitialization(world).pillow(actor,actor.execution.field0);
  assert.deepEqual(paths,['\\Art\\Sprites\\Toyz\\DifferentName\\DifferentName.spr','\\Art\\Sprites\\Toyz\\DifferentName\\DifferentName_Away.spr',`\\Art\\Sprites\\Toyz\\Pill_${suffix}\\BEvent_Pill_${suffix}.txt`]);
  assert.equal(heap.stackDiagnostics().frames,0);
 }
});
