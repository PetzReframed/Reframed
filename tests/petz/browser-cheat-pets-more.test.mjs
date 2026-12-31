import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveOutput,nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeRelationshipReading} from '../../web/petz/native-relationship-reading.js';
import {createNativePersonalityGoalScoring} from '../../web/petz/native-personality-goal-scoring.js';
import {createNativeRelationshipManager} from '../../web/petz/native-relationship-manager.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePersonalityPairWriting} from '../../web/petz/native-personality-pair-writing.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {TEST_PETS} from './test-pets.js';
// The fixture's pets are named after the test pets of their roles: the male cat and, where a dog is added, the male dog.
const CAT=TEST_PETS.maleCat.name,DOG=TEST_PETS.maleDog.name;
// Needs, personality, spay, certificate, mini-game, pregnancy-speed and pair
// cheats on native PetzInfo storage (the original-resource checks of Love and
// Make pregnant are in browser-cheat-pairs-original.test.mjs).
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction;
 const descriptors=[],manager={actors:[],actorCount:0},world={nextUnixTime:()=>200000};
 const f={heap,alloc,descriptors,manager,world};f.api=createBrowserCheatPets(world,{pets:{descriptorRows:()=>descriptors},manager});
 Object.assign(f,addPet(f,{id:3000,name:CAT,female:false}));return f;
}
function addPet(f,{id,name,female,age=60,table=0x5b88c0}){
 const actor=f.alloc(0x4b68),info=prepareNativePetzInfoStorage(f.heap,f.alloc(0x5bc88)),raw=f.alloc(396),values=nativePetzInfoTraits(raw);
 info.field9b0.field0=raw;for(const t of values){t.field0={address:0x5a95bc};t.field4=60;t.field1c=1;}values[8].field4=age;info.flag5bbb0=female?1:0;
 actor.execution={field0:{address:table},field3694:id,field39a8:0,field4b64:info,field4bd0:0,field4900:-1,field3080:{},field3e44:age};
 f.descriptors.push({field0:id,field2:new TextEncoder().encode(name+'\0')});f.manager.actors.push(actor);f.manager.actorCount++;
 return{actor,info,values,id:()=>f.api.snapshot().find(r=>r.name===name).id};
}
function personality(f,info){
 const owner=f.alloc(16),values=f.alloc(22*32),d=new DataView(f.heap.bytes(owner).buffer,f.heap.bytes(owner).byteOffset,16),v=new DataView(f.heap.bytes(values).buffer,f.heap.bytes(values).byteOffset,22*32);
 f.heap.writePointer(owner,4,values);d.setInt32(8,22,true);d.setInt32(12,22,true);for(let i=0;i<22;i++){v.setInt32(i*32+4,10+i,true);v.setInt32(i*32+0x14,3,true);}f.heap.bytes(values)[21*32+0x12]=1;info.field5bb84=owner;return v;
}
// Give each live actor its own identity, personality and native AssociationMatrix.
function socialPets(){
 const f=fixture(),other=addPet(f,{id:3001,name:DOG,female:false,table:0x5b92d8}),third=addPet(f,{id:3002,name:TEST_PETS.femaleCat.name,female:true});
 Object.assign(f.world,f.heap.hostServices,{uuidEqual:(a,b)=>Number(a.every((v,i)=>v===b[i])),getNativePersonalityPairWriteStackBytes:n=>new Uint8Array(n),resolveReferenceLinkHead:actor=>actor.links});
 for(const [i,{actor,info}] of [f,other,third].entries()){
  const p=f.alloc(24);f.heap.writePointer(p,20,actor);
  actor.execution.field3d44=p;actor.execution.field3692=100+i;
  actor.execution.field39b4=f.heap.bytes(actor,0x39b4,16).fill(i+1);
  actor.field130={field4:0};actor.links={};actor.links.field4=actor.links.field8=actor.links;
  info.field5bb7c=f.alloc(72);
 }
 const pair=(a,b)=>f.api.snapshot().find(r=>r.id===a.id()).affinities.find(p=>p.id===b.id());
 const edit=(action,value,mutual=false)=>f.api.apply({action,petId:f.id(),partnerId:other.id(),value,mutual});
 return {f,other,third,pair,edit};
}
test('Pet Manager edits numeric affinity independently of a buddy pair and the other pet',()=>{
 const {f,other,third,pair,edit}=socialPets();
 assert.deepEqual(pair(f,other),{id:other.id(),value:50,relationship:1,stage:0});
 assert.deepEqual(f.api.snapshot()[0].affinities.map(p=>p.id),[other.id(),third.id()]);
 assert.equal(f.info.field5bb7c.every(x=>x===0),true);
 edit('set-affinity',85);
 assert.equal(pair(f,other).value,85);assert.equal(pair(other,f).value,50);assert.equal(pair(f,third).value,50);
 assert.equal(other.actor.links.field4,other.actor.links);
 edit('set-relationship',2,true);
 assert.equal(pair(f,other).relationship,2);assert.equal(pair(other,f).relationship,2);
 assert.equal(pair(f,third).relationship,1);
 const guid=f.heap.bytes(other.actor,0x39b4,16);
 createNativePersonalityPairWriting(f.world).setTemporary(f.actor.execution.field3d44,guid,{field0:2,field4:3});
 edit('set-affinity',0,true);assert.equal(pair(other,f).value,0);assert.equal(pair(f,other).stage,3);
 edit('set-relationship',0);assert.equal(pair(f,other).relationship,0);assert.equal(pair(f,other).stage,0);
 assert.equal(pair(other,f).relationship,2);assert.equal(pair(f,other).value,0);
 edit('set-affinity',100);assert.equal(pair(f,other).value,100);assert.equal(pair(other,f).value,0);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('the game reads the requested affinity and relationship after a native stream round trip',()=>{
 const {f,other,third,pair,edit}=socialPets(),world=f.world;
 Object.assign(world,nativePetSaveInputHostServices,nativePetSaveOutputHostServices,{getNativePetSaveStackBytes:n=>new Uint8Array(n)});
 const matrix=f.info.field5bb7c,peer=other.actor;
 // Two learned categories near opposite limits force the adjustment to distribute the remainder.
 for(const [category,score] of [[17,95],[18,-95]]){
  const ref=constructNativeSpriteReference({});
  createNativeReferenceLink(world).assign(ref,peer);
  createNativeRelationshipManager(world).add(matrix,ref,category,score,{isPet:()=>true,identifier:t=>t.execution.field3692,guid:t=>t.execution.field39b4,equal:world.uuidEqual});
 }
 f.api.apply({action:'set-affinity',petId:f.id(),partnerId:third.id(),value:17});
 edit('set-affinity',95);edit('set-relationship',2);
 const output=createNativePetSaveOutput();createNativePetSaveWriting(world).writeRelationships(matrix,output);
 const reader=createNativeRelationshipReading(world),loaded=reader.construct();
 reader.read(loaded,createNativePetSaveInput(output.copyBytes()));
 f.info.field5bb7c=loaded;
 assert.equal(createNativePersonalityGoalScoring(world).lookup(loaded,{fieldc:peer},{}),45);
 assert.deepEqual(pair(f,other),{id:other.id(),value:95,relationship:2,stage:0});
 assert.equal(pair(f,third).value,17);
 edit('set-affinity',5);assert.equal(createNativePersonalityGoalScoring(world).lookup(loaded,{fieldc:peer},{}),-45);
 assert.equal(pair(f,third).value,17);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('two siblings still sharing a GUID cannot receive an ambiguous affinity edit',()=>{
 const {f,other,third,edit}=socialPets();
 other.actor.execution.field39b4.set(third.actor.execution.field39b4);
 assert.deepEqual(f.api.snapshot()[0].affinities,[]);
 assert.throws(()=>edit('set-affinity',80,true));
 assert.equal(f.info.field5bb7c.every(x=>x===0),true);
});
test('invalid or stale pet pair changes never create social records',()=>{
 const {f,other,edit}=socialPets();
 for(const value of [-1,101,1.5])assert.throws(()=>edit('set-affinity',value));
 assert.throws(()=>edit('set-relationship',3));
 for(const partnerId of [f.id(),'stale'])assert.throws(()=>f.api.apply({action:'set-affinity',petId:f.id(),partnerId,value:80,mutual:true}));
 const id=other.id();other.actor.execution.field39a8=0x200;
 assert.throws(()=>f.api.apply({action:'set-relationship',petId:f.id(),partnerId:id,value:2,mutual:true}));
 assert.equal(f.info.field5bb7c.every(x=>x===0),true);
 assert.equal(other.info.field5bb7c.every(x=>x===0),true);
});
const scores=info=>new DataView(info.field5bc44.buffer,info.field5bc44.byteOffset,40);
test('snapshot reports the native needs, sex, species, spay, certificate, personality and mini-game fields without mutation',()=>{
 const f=fixture(),traits=personality(f,f.info);f.info.flag5bbb1=1;f.info.flag5bc80=1;scores(f.info).setInt32(8,7,true);
 const before=Uint8Array.from(f.heap.bytes(f.info)),row=f.api.snapshot()[0];
 assert.deepEqual([row.species,row.female,row.spayed,row.certificate,row.adult,row.raisingLitter],['cat',false,true,true,true,false]);assert.deepEqual(row.needs,[60,60,60,60,60,60,60,60]);
 assert.equal(row.personality.length,22);assert.deepEqual(row.personality[0],{name:'Liveliness',value:10,categorical:false});assert.equal(row.personality[21].categorical,true);
 assert.deepEqual(row.miniGames[1],{name:'Mr Bonez',wins:7,played:0});assert.deepEqual(Uint8Array.from(f.heap.bytes(f.info)),before);assert.equal(traits.getInt32(4,true),10);
});
test('set need writes one biorhythm through the native setter; age and out-of-range values are refused',()=>{
 const f=fixture();for(let need=0;need<8;need++){f.api.apply({action:'set-need',petId:f.id(),need,value:need*10});assert.equal(f.values[need].field4,need*10);}
 for(const [need,value]of [[8,10],[-1,10],[0,101],[0,-1],[0,1.5]])assert.throws(()=>f.api.apply({action:'set-need',petId:f.id(),need,value}),/whole number/);assert.equal(f.values[8].field4,60);
});
test('set personality trait writes only the DataValue base and refuses categorical traits',()=>{
 const f=fixture(),v=personality(f,f.info);f.api.apply({action:'set-trait',petId:f.id(),trait:3,value:95});assert.equal(v.getInt32(3*32+4,true),95);assert.equal(v.getInt32(3*32+0x14,true),3,'modifier kept');
 assert.throws(()=>f.api.apply({action:'set-trait',petId:f.id(),trait:21,value:50}),/category/);assert.throws(()=>f.api.apply({action:'set-trait',petId:f.id(),trait:3,value:101}),/whole number/);assert.equal(v.getInt32(21*32+4,true),31);
});
test('spay follows DoSpayPetDialog refusals; reverse, certificate and mini-game results write their PetzInfo fields',()=>{
 const f=fixture();f.info.field5bb90=f.alloc(4);assert.throws(()=>f.api.apply({action:'spay',petId:f.id()}),/pregnant/);f.info.field5bb90=0;
 f.api.apply({action:'spay',petId:f.id()});assert.equal(f.info.flag5bbb1,1);assert.throws(()=>f.api.apply({action:'spay',petId:f.id()}),/already/);
 f.api.apply({action:'unspay',petId:f.id()});assert.equal(f.info.flag5bbb1,0);assert.throws(()=>f.api.apply({action:'unspay',petId:f.id()}),/not neutered/);
 f.api.apply({action:'award-certificate',petId:f.id()});assert.equal(f.info.flag5bc80,1);assert.throws(()=>f.api.apply({action:'award-certificate',petId:f.id()}),/already/);
 f.api.apply({action:'revoke-certificate',petId:f.id()});assert.equal(f.info.flag5bc80,0);assert.throws(()=>f.api.apply({action:'revoke-certificate',petId:f.id()}),/no Happy/);
 f.api.apply({action:'set-mini-game',petId:f.id(),game:2,wins:3,played:5});assert.deepEqual([scores(f.info).getInt32(16,true),scores(f.info).getInt32(20,true)],[3,5]);
 assert.throws(()=>f.api.apply({action:'set-mini-game',petId:f.id(),game:0,wins:6,played:5}),/Wins/);assert.throws(()=>f.api.apply({action:'set-mini-game',petId:f.id(),game:5,wins:0,played:0}),/game/);
 assert.deepEqual(Array.from({length:10},(_,i)=>scores(f.info).getInt32(i*4,true)),[0,0,0,0,3,5,0,0,0,0]);
});
test('speed up pregnancy moves only the conception time and never makes the litter due',()=>{
 const f=fixture();f.info.flag5bbb0=1;f.info.field5bb90=f.alloc(16);f.info.field5bb94=f.alloc(16);f.info.field5bb8c=1;f.info.field5bba0=f.alloc(16);f.info.field5bb98=200000-3600;
 assert.deepEqual(f.api.snapshot()[0].pregnancy,{elapsedSeconds:3600,dueSeconds:172800});const before=Uint8Array.from(f.heap.bytes(f.info));
 assert.match(f.api.apply({action:'speed-up-pregnancy',petId:f.id(),seconds:86400}).message,/23 h 0 min from due/);assert.equal(f.info.field5bb98,200000-3600-86400);
 const after=Uint8Array.from(f.heap.bytes(f.info));before.fill(0,0x5bb98,0x5bb9c);after.fill(0,0x5bb98,0x5bb9c);assert.deepEqual(after,before);
 assert.throws(()=>f.api.apply({action:'speed-up-pregnancy',petId:f.id(),seconds:86400}),/Finish current pregnancy/);assert.throws(()=>f.api.apply({action:'speed-up-pregnancy',petId:f.id(),seconds:100}),/Choose how far/);assert.equal(f.info.field5bb98,200000-3600-86400);
 f.api.apply({action:'speed-up-pregnancy',petId:f.id(),seconds:43200});assert.equal(f.info.field5bb98,200000-3600-86400-43200);
 f.info.field5bb90=0;assert.throws(()=>f.api.apply({action:'speed-up-pregnancy',petId:f.id(),seconds:3600}),/pregnant pet/);
});
test('pair cheats refuse pairs the original courtship and Mate never accept, before any native call',async()=>{
 const f=fixture();let drives=0;f.api=createBrowserCheatPets(f.world,{pets:{descriptorRows:()=>f.descriptors},manager:f.manager,drive:()=>{drives++;return 1;}});
 const male=addPet(f,{id:3001,name:'Male',female:false}),kit=addPet(f,{id:3002,name:'Kit',female:true,age:12}),dog=addPet(f,{id:3003,name:'Dog',female:true,table:0x5b92d8}),female=addPet(f,{id:3004,name:'Female',female:true});
 const id=f.id(),before=Uint8Array.from(f.heap.bytes(female.info));
 for(const [partnerId,pattern]of [[id,/different/],[male.id(),/female and a male/],[kit.id(),/not an adult/],[dog.id(),/cats or both dogs/],['stale',/partner/]])for(const action of ['love','make-pregnant'])await assert.rejects(async()=>f.api.apply({action,petId:id,partnerId}),pattern);
 f.info.flag5bbb1=1;for(const action of ['love','make-pregnant'])await assert.rejects(async()=>f.api.apply({action,petId:id,partnerId:female.id()}),/spayed/);f.info.flag5bbb1=0;
 female.info.field5bb90=f.alloc(4);await assert.rejects(f.api.apply({action:'make-pregnant',petId:id,partnerId:female.id()}),/already pregnant/);female.info.field5bb90=0;
 female.actor.execution.field4900=3009;await assert.rejects(f.api.apply({action:'make-pregnant',petId:id,partnerId:female.id()}),/raising a litter/);female.actor.execution.field4900=-1;
 const none=createBrowserCheatPets(f.world,{pets:{descriptorRows:()=>f.descriptors},manager:f.manager});await assert.rejects(none.apply({action:'make-pregnant',petId:id,partnerId:female.id()}),/pet storage/);
 assert.equal(drives,0);assert.deepEqual(Uint8Array.from(f.heap.bytes(female.info)),before);
});
test('grow up names the species stage: kitten for a cat, puppy for a dog',()=>{
 const f=fixture(),dog=addPet(f,{id:3001,name:DOG,female:false,age:12,table:0x5b92d8});f.values[8].field4=7;
 const rows=f.api.snapshot(),cat=rows.find(r=>r.name===CAT),pup=rows.find(r=>r.name===DOG);
 assert.deepEqual([cat.species,cat.stage,cat.growUp.map(t=>t.stage)],['cat','Infant',['Kitten','Adult']]);assert.deepEqual([pup.species,pup.stage,pup.growUp.map(t=>t.stage)],['dog','Puppy',['Adult']]);
 assert.match(f.api.apply({action:'grow-up',petId:cat.id,value:12}).message,/now a kitten \(growth 12\)/);assert.equal(f.values[8].field4,12);assert.equal(dog.values[8].field4,12);
});
