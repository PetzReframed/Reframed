import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeSpriteSeed} from '../../web/petz/native-sprite-seed.js';
import {createNativeSpriteTreatBox} from '../../web/petz/native-sprite-treat-box.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';

const variants=[['Carnation Seeds','C2',5],['Rose Seeds','R1',-1],['Violet Seeds','V1',5]];
function fixture(name){
 const module=inventory.find(r=>r.container===`Toyz/${name}.toy`);assert.ok(module,'Use the flower-seed-candidates loader');
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},construction=createNativeFamilyRoomToyConstruction(world);
 const box=construction.construct(world.allocateNativePetConstruction(0x3c84),module),seed=construction.construct(world.allocateNativePetConstruction(name==='Carrot Seeds'?0x3ca4:0x3c9c),module,true);
 return{heap,world,module,box,seed};
}
test('all three flower modules construct the exact SBox/Seed classes and select their own seed artwork',()=>{
 for(const [name,code]of variants){
  const {world,box,seed}=fixture(name),s=seed.execution;
  assert.equal(nativeFamilyRoomToyKind(box.execution.field0),'tbox');assert.equal(box.execution.field0.rva,0x38c0);assert.equal(box.execution.field3c78.field0.rva,0x386c);
  assert.equal(nativeFamilyRoomToyKind(s.field0),'seed');assert.equal(s.field0.rva,0x355c);assert.equal(s.field3c90.field0.rva,0x3508);
  assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c6c,s.field3c74,s.field3c78,s.field3c7c,s.field3c80,s.field3c84,s.field3c88],[1,0,0,5,5,1,0,160,10]);
  const resource=createNativeSpriteTreatBox(world).seedModule(seed),folder=`\\Art\\Sprites\\Toyz\\SBox_${code}\\`;
  assert.equal(resource.film,`${folder}Seed_${code}.spr`);assert.equal(resource.away,`${folder}Seed_${code}_Away.spr`);assert.equal(resource.banner,`${folder}BEvent_Seed_${code}.txt`);
 }
});
test('Carnation and Violet retain adjective17 while all flowers consume the exact five property draws',()=>{
 for(const [name,,seventeen]of variants){
  const {world,seed}=fixture(name),s=seed.execution;let draws=0;world.nextRandom=()=>++draws*4;
  createNativeSpriteSeed(world).adjectives(seed,1,null);
  const adj=i=>s[`field${(0x3ac4+i*4).toString(16)}`];
  assert.deepEqual([adj(2),adj(6),adj(7),adj(8),adj(9),adj(10),adj(11),adj(12),adj(17),adj(26),adj(28)],[31,3,27,11,12,31,29,1,seventeen,20,100]);assert.equal(draws,5);
 }
});

test('seed properties capture rand once and each pre-random table while fixed setters reload the live table',()=>{
 for(const [name,,extra]of variants){
  const {world,seed}=fixture(name),original=seed.execution.field0,trace=[],tables=[original];let draws=0;
  world.nextRandom=()=>{draws++;world.nextRandom=()=>assert.fail('original import is captured once');const replacement={draw:draws};tables.push(replacement);seed.execution.field0=replacement;return draws*4;};
  const api=createNativeSpriteSeed(world,(a,t,slot,index,value)=>{assert.equal(a,seed);assert.equal(slot,0x190);trace.push({t,index,value});});
  api.adjectives(seed,1,null,original);
  assert.deepEqual(trace.map(r=>r.index),extra===5?[2,6,7,8,9,10,11,12,17,26,28]:[2,6,7,8,9,10,11,12,26,28]);
  assert.equal(draws,5);for(const [i,index]of[8,9,10,11,26].entries())assert.equal(trace.find(r=>r.index===index).t,tables[i]);
  assert.equal(trace.find(r=>r.index===12).t,tables[4]);assert.equal(trace.at(-1).t,tables[5]);
  if(extra===5)assert.equal(trace.find(r=>r.index===17).t,tables[4]);
 }
});

test('restored flower seeds resume live through direct and family initialization without rerolling adjectives',()=>{
 for(const entry of ['direct','family'])for(const [name]of variants){
  const {world,seed}=fixture(name),s=seed.execution,groups=[];s.field3c24={field114:{field90:0,field98:0}};s.field3c6c=2;s.field3c80=99;s.field3b08=42;
  let draws=0;world.nextRandom=()=>{draws++;return 28;};world.selectNativeToyFilmstrip4351a0=(_film,group)=>groups.push(group);
  if(entry==='direct')createNativeSpriteSeed(world).adjectives(seed,256,null);
  else createNativeFamilyRoomToyInitialization(world).properties(seed,s.field0,256,null);
  assert.deepEqual([s.flag3c68,s.flag3c70,s.field3c78,s.field3c7c,s.field3c80,s.field3c84],[0,1,1,80,0,1287]);
  assert.deepEqual(groups,['UsedCB']);assert.equal(draws,1);assert.equal(s.field3b08,42,'restoration preserves the stored adjective17');
 }
});

test('missing Carnation/Violet/Carrot bloom groups use existing mature planted stills; other flowers keep Bloom',()=>{
 for(const name of ['Carnation Seeds','Rose Seeds','Violet Seeds','Daisy Seeds','Tulip Seeds','Carrot Seeds'])for(let variety=0;variety<(name==='Carrot Seeds'?1:3);variety++){
  const {world,seed}=fixture(name),s=seed.execution,played=[];let draws=0;
  world.nextRandom=()=>{draws++;return 28;};world.selectNativeToyFilmstrip4351a0=(_film,group)=>played.push(group);
  const api=createNativeSpriteSeed(world);api.setLive(seed);s.field3c24={field114:{field90:0,field98:0}};s.field3c6c=variety;s.field3c78=1;s.field3c84=1;
  api.afterHistory(seed);
  const prefix=['Carnation Seeds','Violet Seeds','Carrot Seeds'].includes(name)?'Planted':'Bloom';
  assert.deepEqual(played,[prefix+'ABC'[variety]+'A']);assert.equal(draws,1);
  assert.deepEqual([s.field3c78,s.field3c7c,s.flag3667,s.field3c84],[0,100,1,1287]);
 }
});
