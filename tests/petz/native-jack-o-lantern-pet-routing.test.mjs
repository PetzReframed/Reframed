import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import {register} from 'node:module';
register('./fixtures/jack-o-lantern-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeActorStorage}=await import('../../web/petz/native-actor-storage.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {createNativeBreedStartupValues}=await import('../../web/petz/native-breed-startup-values.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
// Owner report RF-D77E6A72: the Jack's reaction +2ec, reached through the toy
// update router (PlayFoleySound +2a8 -> +2ec), sent every live pet candidate's
// +10 to that router, which has no pet-table route. Real Jack factory actor,
// real breed module table identities, the real scene snapshot and the real pet
// bodies (+10 4cfdb0, +18 4b9230/4fa790/Bunny 11f0/Pig 1f40, +47c 4cfdf0->4db1a0
// age gate, +3a0 4b6ee0, +410 4b8b40, +414 4b8ca0). Only the Goal/Emotion
// managers' +10/+14 inserts are recorded instead of run.
const GAME=process.env.PETZ_GAME_DIR??'D:\\Others\\Petz 5';
const BREEDS=['Catz/Russian Blue.cat','Catz/Alley Cat.cat','Catz/Siamese.cat','Catz/Bunny.cat','Dogz/Chihuahua.dog','Dogz/Bulldog.dog','Dogz/Dalmatian.dog','Dogz/Pig.dog'];
const DOGS=new Set(['Dogz/Chihuahua.dog','Dogz/Bulldog.dog','Dogz/Dalmatian.dog']); //Pig 1f40 and Bunny 11f0 are xor al,al
const available=BREEDS.every(x=>existsSync(`${GAME}/Resource/${x}`));
const jack=inventory.find(x=>x.container==="Toyz/Jack O'Lantern.toy");
const owners=new Map(BREEDS.map(x=>[x,{container:x}])),modules=new Map(available?BREEDS.map(x=>[x,new Uint8Array(readFileSync(`${GAME}/Resource/${x}`))]):[]);
async function fixture(seed,{scare=0,trait=null,age=20}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),records=[],breeds=new Map();let state=seed>>>0;
 const scene={field114:0,field110:[],field10c:0,flag109:0};
 const world={...heap.hostServices,getNativeJackOLanternStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),global66a094:null,global66acf8:null,global66a810:{field4c:null,field50:0,field4:{fieldc:scene}},getShlGlobals:()=>({flag2d:1}),resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)],
  nextRandom:()=>{state=(Math.imul(state,214013)+2531011)>>>0;return(state>>>16)&0x7fff;}, //MSVCRT rand
  getPetStartupPersonality:actor=>breeds.get(actor.execution.field0).getPetStartupPersonality(actor), //shared-world actor service, per live root
  invokeNativeJackManagerVirtual:(pet,manager,table,slot,token)=>{const row=rows.find(r=>r.pet===pet);records.push(slot===0x10?{container:row.container,goal:[token.field4,token.field38,token.field28,token.field2c,token.field30]}:{container:row.container,emotion:[token.field4,token.field2c]});}};
 const info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);
 const toy=createNativeFamilyRoomToyFactory(world,heap).getSprite(jack,info,null);world.freeNativePetConstruction(info);toy.execution.flag3c6c=scare;
 const rows=[];
 for(const container of BREEDS){
  const breed=await createNativeBreedStartupValues(owners.get(container),modules.get(container),world);breeds.set(breed.vtable,breed);
  const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),p=pet.execution;
  p.field0=breed.vtable;p.flag1c8=0;p.flag3e0c=0;p.field4900=-1;p.field32fc=null;
  p.field3d50={field0:{address:0x5bf1ec},flag20:1,field14:[{field38:98}]};p.field3d54={field0:{address:0x5be078}};p.field3d44={field14:pet};
  const attitude={field0:0x5b68a0,field4:trait,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0};
  p.field4b64={field5bb84:trait===null?null:{field4:[null,null,null,attitude]},field9b0:{field0:Object.assign([],{8:{field0:{address:0x5a95bc},field4:age}})}};
  rows.push({container,pet});
 }
 scene.field110=[toy,...rows.map(r=>r.pet)];scene.field114=scene.field110.length;
 return{heap,world,toy,rows,records,react:()=>createNativeToyUpdateVirtuals(world)(toy,toy.execution.field0,0x2ec)};
}
const skip=available?false:'original breed modules required';
test('router-reached Jack reaction routes +10 of a Russian Blue module table to its class body',{skip},async()=>{
 const f=await fixture(7);assert.equal(nativeFamilyRoomToyKind(f.toy.execution.field0),'jackolantern');
 assert.equal(f.rows[0].pet.execution.field0.rva,0x3d10);
 f.react();
 assert.deepEqual([...new Set(f.records.map(r=>r.container))].sort(),[...BREEDS].sort());
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('seeded reactions reach all five goal arms and both emotion arms across cat and dog modules',{skip},async()=>{
 const arms=new Set(),dogGoals=new Set();
 for(const options of[{},{trait:80},{scare:1}])for(let seed=1;seed<=12;seed++){
  const f=await fixture(seed,options);f.react();
  for(const r of f.records){
   if(r.goal){const[id,rank,a,b,c]=r.goal;arms.add(id===92?`92/${a}`:String(id));
    if(id===9){assert.ok(DOGS.has(r.container),r.container);dogGoals.add(r.container);assert.deepEqual([rank,a,b,c],[98,-1,-1,-1]);}
    if(id===28)assert.deepEqual([rank,a,b,c],[98,150,1,0]);
    if(id===105||id===47)assert.deepEqual([rank,a,b,c],[98,-1,-1,-1]);
    if(id===92)assert.deepEqual([rank,b,c],[100,0,-1]);}
   else arms.add(`emotion${r.emotion[0]}/${r.emotion[1]}`);
  }
  assert.equal(f.heap.stackDiagnostics().frames,0);
 }
 assert.deepEqual([...arms].sort(),['105','28','47','9','92/473','92/510','emotion4/100','emotion6/100','emotion6/99']);
 assert.ok(dogGoals.size>0);
});
test('real +47c age gate excludes infant pets of every module',{skip},async()=>{
 const f=await fixture(3,{age:5});f.react();assert.deepEqual(f.records,[]);
});
// A dog's reaction goal can leave the Jack in its mouth (+32fc). The pet's
// ShiftSprite update 47f4a0 then calls the Jack's +28 and the pet's +48/+44;
// Sprite_Jack_X1 44f0 keeps the EXE bodies (+10c 47f510, +28 420c10, +3c 4a8180,
// +40 4a82b0, +44 420840, +48 4207b0; tests/petz/test_native_jack_o_lantern_pet_slots.py).
test('a pet holding the real Jack runs its ShiftSprite update through the inherited bodies',{skip},async()=>{
 const {createNativeShiftSpriteUpdate}=await import('../../web/petz/native-shift-sprite-update.js');
 const f=await fixture(5),dog=f.rows.find(r=>r.container==='Dogz/Chihuahua.dog').pet,s=dog.execution;s.field330c=null;s.field32fc=f.toy;s.field3b64=null;f.toy.execution.field3b64=null;f.world.getNativeRegionAddStackBytes=n=>new Uint8Array(n);
 createNativeShiftSpriteUpdate(f.world).updateShiftSprite(dog);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(s.field32fc,f.toy);
});
// The player pulling at the Jack in a pet's mouth: UserTugging 51e910 asks the
// pet's +26c of the held Jack, whose +10 is the inherited IsPet 4b2670 (false).
test('user tugging a held real Jack reads its inherited IsPet',{skip},async()=>{
 const {createNativePetUserTugging}=await import('../../web/petz/native-pet-user-tugging.js');
 const f=await fixture(5),dog=f.rows.find(r=>r.container==='Dogz/Bulldog.dog').pet,s=dog.execution;s.flag496c=0;s.field32fc=f.toy;let shell=0;
 f.world.getScriptCallbackGlobals=()=>{shell++;return{flag2da:0,flag2db:0};};
 createNativePetUserTugging(f.world).handleUserTugging(dog);assert.equal(shell,1);
});
