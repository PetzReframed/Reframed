import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {createBrowserUuidPlatform} from '../../web/petz/browser-uuid-platform.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';

// Retake pictures on the built test male and female cats out in the Family
// Room. One world retakes them with the cheat (CreateHeadShot 4d3620, then the
// Save pets save 4d9d20); an identical second world puts the male away, which
// takes his picture the game's own way (~PetSprite 4d0220: CreateHeadShot,
// SavePetzInfo, SavePetToDisk). The pictures are the same, and a picture with
// the black background of the port before 2026-11-01 gets palette index 4 again.
const launchDay={currentMilliseconds:new Date(2026,9,26,12).getTime(),previousMilliseconds:new Date(2026,9,25,12).getTime()};
const MARK=Uint8Array.from('PFMAGICPETZIII\0',c=>c.charCodeAt(0)),W=108,H=80;
function prepare(context,owners){installNativeReproductionFixturePlatform(context,owners);Object.assign(owners.world,createBrowserUuidPlatform({crypto:{getRandomValues:bytes=>bytes.fill(0x5a)}}).hostServices);}
async function drive(iterator,writes){let step=iterator.next();while(!step.done){assert.equal(step.value.kind,'write');writes.push({path:step.value.relativePath,bytes:step.value.bytes.slice()});step=iterator.next(true);}return step.value;}
function live(world,heap,info){const x=heap.readPointer(info,0x1404),h=heap.readPointer(x,4),b=world.globalLock(h),copy=Uint8Array.from(b);world.globalUnlock(h);return copy;}
function stored(bytes){let at=-1;for(let i=bytes.length-MARK.length;i>=0&&at<0;i--)if(MARK.every((c,k)=>bytes[i+k]===c))at=i;assert.ok(at>=0);const size=new DataView(bytes.buffer,bytes.byteOffset+at+MARK.length,4).getUint32(0,true);return bytes.slice(at+MARK.length+4,at+MARK.length+4+size);}
const pixel=(dib,x,row)=>Array.from(dib.subarray(40+(row*W+x)*3,43+(row*W+x)*3));
const corners=dib=>[[0,0],[W-1,0],[0,H-1],[W-1,H-1]].map(([x,y])=>pixel(dib,x,y));
const navy=world=>[16,17,18].map(i=>world.global662cd8[i]);
// The test cat pair's files.
const MALE_FILE=`\\Adopted Petz\\${BUILT_PETS.maleCat.name}.pet`,FEMALE_FILE=`\\Adopted Petz\\${BUILT_PETS.femaleCat.name}.pet`;

test('Retake pictures takes the picture the game takes when a pet is put away, saves it, and replaces a black background',async context=>{
 let natural=null;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionPet:BUILT_PETS.femaleCat,launchDay,afterLiveTicks:async owners=>{
  prepare(context,owners);const{world,heap,actor:male}=owners,writes=[];
  await drive(createNativePetDestruction(world).deletePetTask(male,1),writes);
  const file=writes.find(w=>w.path===MALE_FILE);assert.ok(file,'putting a pet away saves it');natural=stored(file.bytes);
  return{async commitNativeWrite(){},primaryRetired:true};
 }});
 if(!natural)return;
 await runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,companionPet:BUILT_PETS.femaleCat,launchDay,afterLiveTicks:async owners=>{
  prepare(context,owners);const{world,heap,actor:male,companionActor:female,petRegistry}=owners,writes=[];
  assert.deepEqual(navy(world),[0x80,0,0]);
  const api=createBrowserCheatPets(world,{pets:petRegistry,manager:{actors:[male,female],actorCount:2},drive:iterator=>drive(iterator,writes)});
  // The black background of a picture the port saved while its XFillRect read zeros.
  for(const actor of [male,female]){const x=heap.readPointer(actor.execution.field4b64,0x1404),h=heap.readPointer(x,4),b=world.globalLock(h);assert.ok(b.length>=40+W*H*3);for(let i=40;i<40+W*H*3;i+=3)if(b[i]===0x80&&b[i+1]===0&&b[i+2]===0)b[i]=0;world.globalUnlock(h);}
  assert.deepEqual(corners(live(world,heap,male.execution.field4b64)),corners(live(world,heap,male.execution.field4b64)).map(()=>[0,0,0]));
  const him=api.snapshot().find(r=>!r.female);
  assert.match((await api.apply({action:'retake-picture',petId:him.id})).message,/Retook 1 picture and saved 1 pet/);
  assert.deepEqual(writes.map(w=>w.path),[MALE_FILE]);
  const retaken=live(world,heap,male.execution.field4b64);for(const c of corners(retaken))assert.deepEqual(c,[0x80,0,0],'palette index 4 background');
  assert.deepEqual(stored(writes[0].bytes),retaken,'the saved file holds the new picture');
  assert.deepEqual(retaken,natural,'the same picture the game takes when the pet is put away (4d0220)');
  assert.match((await api.apply({action:'retake-pictures'})).message,/Retook 2 pictures and saved 2 pets/);
  assert.deepEqual(writes.slice(1).map(w=>w.path).sort(),[FEMALE_FILE,MALE_FILE].sort());
  for(const c of corners(live(world,heap,female.execution.field4b64)))assert.deepEqual(c,[0x80,0,0]);
  context.diagnostic(JSON.stringify({writes:writes.map(w=>({path:w.path,bytes:w.bytes.length}))}));
  return{async commitNativeWrite(intent){assert.equal(intent.kind,'write');}};
 }});
});
