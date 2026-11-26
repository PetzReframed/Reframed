import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {createNativePetMating} from '../../web/petz/native-pet-mating.js';
import {createNativePetGoalTargetInfo} from '../../web/petz/native-pet-goal-target-info.js';
import {createNativePetLifecycle} from '../../web/petz/native-pet-lifecycle.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';

// The built test male and female cats, launched one day after their session
// (both adults). One world conceives through PetSprite::Mate 57f1b0 as
// StateMate calls it; a second, identical world uses the Make pregnant cheat.
// GUIDs come from a fixed random source in both, so the durable pregnancy
// saves must be byte for byte the same.
const launchDay={currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()};
const retirement={async commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.ok([BUILT_PETS.maleCat,BUILT_PETS.femaleCat].map(pet=>`\\Adopted Petz\\${pet.name}.pet`).includes(intent.relativePath),intent.relativePath);}};
function prepare(context,owners){
 installNativeReproductionFixturePlatform(context,owners);Object.assign(owners.world,createBrowserUuidPlatform({crypto:{getRandomValues:bytes=>bytes.fill(0x5a)}}).hostServices);
 const {world}=owners,next=world.nextRandom;
 // The production Application supplies these automatic frames for every native user (browser-native-application.js).
 for(const name of ['PetSocialPair','PersonalityPairWrite','PetGoalTargetInfo'])world[`getNative${name}StackBytes`]??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);let draws=0;world.nextRandom=(...args)=>{draws++;return next(...args);};return()=>draws;
}
async function drive(iterator,writes){let step=iterator.next();while(!step.done){assert.equal(step.value.kind,'write');writes.push({path:step.value.relativePath,bytes:step.value.bytes.slice()});step=iterator.next(true);}return step.value;}
const fields=info=>({count:info.field5bb8c,sex:info.flag5bb9c,conceived:info.field5bb98});
function readSaved(world,heap,bytes,inspect){
 const before=heap.diagnostics(),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 try{assert.equal(createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,bytes.length);return inspect(info);}
 finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);}
}
// AssociationMatrix affinity row (36 bytes): GUID, base pair +16/+20, temporary pair +24/+28, selector +32.
function affinity(heap,info,guid){
 const manager=info.field5bb7c,m=heap.bytes(manager),d=new DataView(m.buffer,m.byteOffset,m.byteLength),rows=heap.readPointer(manager,60);
 for(let i=0;i<d.getInt32(64,true);i++){const r=heap.bytes(rows,i*36,36),v=new DataView(r.buffer,r.byteOffset,36);if(r.subarray(0,16).every((b,n)=>b===guid[n]))return{base:[v.getInt32(16,true),v.getInt32(20,true)],temporary:[v.getInt32(24,true),v.getInt32(28,true)],selected:r[32]};}
 return null;
}
test('Make pregnant equals natural conception for the same saved parents and random sequence; Love, Speed up and Finish then follow the native data',async context=>{
 let natural=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionPet:BUILT_PETS.femaleCat,launchDay,afterLiveTicks:async owners=>{
  const draws=prepare(context,owners),{world,actor,companionActor:mother}=owners,writes=[],start=draws();
  assert.equal(Number(await drive(createNativePetMating(world).mate(actor,mother),writes))&255,1);
  natural={writes,draws:draws()-start,...fields(mother.execution.field4b64)};context.diagnostic(JSON.stringify({natural:{...natural,writes:writes.map(w=>({path:w.path,bytes:w.bytes.length}))}}));return retirement;
 }});
 if(!natural)return;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionPet:BUILT_PETS.femaleCat,launchDay,afterLiveTicks:async owners=>{
  const draws=prepare(context,owners),{world,heap,actor:male,companionActor:female,petRegistry,descriptor}=owners,writes=[],start=draws();
  const api=createBrowserCheatPets(world,{pets:petRegistry,manager:{actors:[male,female],actorCount:2},drive:iterator=>drive(iterator,writes)});
  const rows=api.snapshot(),him=rows.find(r=>!r.female),her=rows.find(r=>r.female);
  assert.deepEqual([him.species,her.species,him.adult,her.adult,her.pregnant],['cat','cat',true,true,false]);
  assert.match(await api.apply({action:'make-pregnant',petId:him.id,partnerId:her.id}),/now pregnant/);
  const info=female.execution.field4b64,cheat={writes,draws:draws()-start,...fields(info)};
  assert.deepEqual({...cheat,writes:cheat.writes.map(w=>w.path)},{...natural,writes:natural.writes.map(w=>w.path)});
  assert.equal(cheat.writes.length,1);assert.deepEqual(cheat.writes[0].bytes,natural.writes[0].bytes,'durable pregnancy save is identical to natural conception');
  context.diagnostic(JSON.stringify({cheat:{count:cheat.count,draws:cheat.draws,bytes:cheat.writes[0].bytes.length}}));
  readSaved(world,heap,cheat.writes[0].bytes,copy=>{assert.equal(copy.field5bb8c,cheat.count);assert.ok(copy.field5bb90&&copy.field5bb94);assert.equal(copy.field5bb98,cheat.conceived);});
  await assert.rejects(api.apply({action:'make-pregnant',petId:him.id,partnerId:her.id}),/already pregnant/);
  // Love: the last courtship stage in both pets' relationships.
  const target=createNativePetGoalTargetInfo(world),guid=a=>heap.bytes(a,0x39b4,16).slice(),pair=(a,b)=>{const out={field0:0,field4:0};assert.equal(target.pair(a.execution.field3d44,guid(b),out),true);return[out.field0,out.field4];};
  assert.match(api.apply({action:'love',petId:him.id,partnerId:her.id}),/in love/);
  assert.deepEqual([pair(male,female),pair(female,male)],[[2,4],[2,4]]);
  for(const pet of [male,female]){assert.deepEqual(nativePetzInfoTraits(pet.execution.field4b64.field9b0.field0).slice(0,2).map(t=>t.field4),[80,80]);assert.notEqual(pet.execution.field4b64.field5bbd0,0);}
  // Speed up keeps the pregnancy short of due; Finish makes it due; the real lifecycle then starts delivery.
  // The startup fixture's time() for 57eb30 is a constant 123; production reads the same clock as the conception time.
  world.getPettingGoalTime=()=>world.nextUnixTime(null);
  const row=api.snapshot().find(r=>r.female);assert.equal(row.canFinishPregnancy,true);const elapsed=row.pregnancy.elapsedSeconds;
  api.apply({action:'speed-up-pregnancy',petId:row.id,seconds:86400});assert.equal(info.field5bb98,(cheat.conceived-86400)|0);
  createNativePetLifecycle(female,world).updatePetLifecycle();assert.equal(female.execution.field4bd0,0,'not due after one day');
  assert.throws(()=>api.apply({action:'speed-up-pregnancy',petId:row.id,seconds:86400}),/Finish/);
  // Save the female with the native framing and read it back: love and the moved conception time are kept.
  createNativePetSaveSynchronization(world).synchronize(female,1);const framed=createNativePetSaveFraming(world).frame(owners.companionHeader,info);assert.equal(framed.success,true);
  readSaved(world,heap,framed.bytes,copy=>{assert.deepEqual(affinity(heap,copy,guid(male)),{...affinity(heap,info,guid(male))});assert.deepEqual(affinity(heap,copy,guid(male)).temporary,[2,4]);assert.equal(copy.field5bb98,info.field5bb98);});
  api.apply({action:'finish-pregnancy',petId:row.id});createNativePetLifecycle(female,world).updatePetLifecycle();assert.equal(female.execution.field4bd0,1,'delivery begins through the native lifecycle');
  context.diagnostic(JSON.stringify({elapsedBeforeSpeedUp:elapsed,offspring:info.field5bb8c,descriptor:Boolean(descriptor)}));
  return retirement;
 }});
});


test('Stop pregnancy and Swap sex retire real conception owners and persist both sex fields through native save/readback',async context=>{
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionPet:BUILT_PETS.femaleCat,launchDay,afterLiveTicks:async owners=>{
  const draws=prepare(context,owners),{world,heap,actor:male,companionActor:female,petRegistry}=owners,writes=[];
  const api=createBrowserCheatPets(world,{pets:petRegistry,manager:{actors:[male,female],actorCount:2},drive:iterator=>drive(iterator,writes)}),rows=api.snapshot(),him=rows.find(r=>!r.female),her=rows.find(r=>r.female),info=female.execution.field4b64;
  const own=info.field5bbb4,ancestry=heap.bytes(own).slice(),genome=heap.bytes(info.field5bb88).slice(),spay=info.flag5bbb1;
  const unborn=()=>[info.field5bb90,info.field5bb94,...[0,1,2,3].map(i=>info['field'+(0x5bba0+i*4).toString(16)])].filter(p=>p!==0&&p!==null);
  const retired=owners=>{for(const p of owners)assert.throws(()=>heap.bytes(p),/has not been freed/);assert.deepEqual([info.field5bb90,info.field5bb94,info.field5bba0,info.field5bba4,info.field5bba8,info.field5bbac],[null,null,null,null,null,null]);assert.deepEqual([info.field5bb8c,info.field5bb98,info.flag5bb9c,female.execution.flag4bcd,female.execution.field4bd0],[0,0,0,0,0]);};
  const saveRead=()=>{createNativePetSaveSynchronization(world).synchronize(female,1);const frame=createNativePetSaveFraming(world).frame(owners.companionHeader,info);assert.equal(frame.success,true);readSaved(world,heap,frame.bytes,copy=>{assert.equal(copy.field5bb90,null);assert.equal(copy.field5bb8c,0);assert.equal(copy.flag5bbb0,info.flag5bbb0);assert.equal(copy.field5bbb4.flag31,info.flag5bbb0);assert.equal(copy.flag5bbb1,spay);assert.deepEqual(heap.bytes(copy.field5bbb4,28,16),heap.bytes(own,28,16));});};
  await api.apply({action:'make-pregnant',petId:him.id,partnerId:her.id});const first=unborn(),n=draws();assert.equal(api.snapshot().find(r=>r.id===her.id).canStopPregnancy,true);api.apply({action:'stop-pregnancy',petId:her.id});assert.equal(draws(),n);retired(first);saveRead();
  await api.apply({action:'make-pregnant',petId:him.id,partnerId:her.id});const second=unborn(),beforeSwap=draws();api.apply({action:'swap-sex',petId:her.id});assert.equal(draws(),beforeSwap);retired(second);assert.deepEqual([info.flag5bbb0,own.flag31],[0,0]);saveRead();
  api.apply({action:'swap-sex',petId:him.id});assert.deepEqual([male.execution.field4b64.flag5bbb0,male.execution.field4b64.field5bbb4.flag31],[1,1]);
  const after=heap.bytes(own).slice();after[49]=ancestry[49];assert.deepEqual(Uint8Array.from(after),Uint8Array.from(ancestry));assert.deepEqual(Uint8Array.from(heap.bytes(info.field5bb88)),Uint8Array.from(genome));assert.equal(info.flag5bbb1,spay);
  context.diagnostic(JSON.stringify({stoppedOwners:first.length,swappedPregnancyOwners:second.length,nativeSaveReadback:true,sexMirrors:[info.flag5bbb0,own.flag31],noCheatRng:true}));return retirement;
 }});
});

test('chosen litter sizes save and deserialize precisely the constructed unborn owners',async context=>{
 for(const litterSize of[1,2,3,4])await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionPet:BUILT_PETS.femaleCat,launchDay,afterLiveTicks:async owners=>{
  prepare(context,owners);const {world,heap,actor:male,companionActor:female,petRegistry}=owners,writes=[];
  const api=createBrowserCheatPets(world,{pets:petRegistry,manager:{actors:[male,female],actorCount:2},drive:iterator=>drive(iterator,writes)}),rows=api.snapshot(),him=rows.find(r=>!r.female),her=rows.find(r=>r.female);
  await api.apply({action:'make-pregnant',petId:him.id,partnerId:her.id,litterSize});const info=female.execution.field4b64;
  assert.equal(info.field5bb8c,litterSize);assert.ok(writes.length>0);
  readSaved(world,heap,writes.at(-1).bytes,copy=>{assert.equal(copy.field5bb8c,litterSize);assert.ok(copy.field5bb90);assert.ok(copy.field5bb94);
   for(let i=0;i<4;i++){const key='field'+(0x5bba0+i*4).toString(16);assert.equal(Boolean(copy[key]),i<litterSize);if(i<litterSize)assert.notEqual(copy[key],info[key]);}
  });
  const genome=info.field5bb90,children=[info.field5bba0,info.field5bba4,info.field5bba8,info.field5bbac];
  await assert.rejects(api.apply({action:'make-pregnant',petId:him.id,partnerId:her.id,litterSize:1}),/already pregnant/);
  assert.equal(info.field5bb90,genome);assert.deepEqual([info.field5bba0,info.field5bba4,info.field5bba8,info.field5bbac],children);return retirement;
 }});
});
