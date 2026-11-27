import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeCaseSlots} from '../../web/petz/native-case-slots.js';
import {createNativeCaseButtonFrames,NATIVE_CASE_BUTTON_NAMES} from '../../web/petz/native-case-button-frames.js';
import {NATIVE_ALPO_CONSTRUCTION_VTABLES} from '../../web/petz/native-alpo-construction.js';
import {readFileSync} from 'node:fs';import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {admitNativeBreedChild,createNativeBreedStartupValues,NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
function setup(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom:()=>0},actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));actor.execution.field3c24={field148:{field88:10,field84:NATIVE_CASE_BUTTON_NAMES.map((name,i)=>({field10:name,field14:i}))}};return{heap,world,actor,api:createNativeCaseButtonFrames(world)};}
test('authored Case button frames: actual Case storage and original frame names preserve full DWORD offset arithmetic',()=>{const f=setup(),s=f.actor.execution;for(let i=0;i<10;i++)s[`field${(0x3d3c+i*4).toString(16)}`]=65536;assert.equal(f.api.frame(f.actor,2),65538);assert.equal(f.api.frame(f.actor,5),65543);s.field3d98.fieldc={};assert.equal(f.api.frame(f.actor,0),65538);});
test('authored Case button frames: species callback captures table but icon reloads live target info and offset',()=>{const f=setup(),s=f.actor.execution,table={address:123},first={execution:{field0:table}},second={execution:{field4b64:{flag5bbb0:0}}};s.field3d98.fieldc=first;f.world.invokeNativeCaseButtonTargetVirtual=(a,t,slot)=>{assert.equal(a,first);assert.equal(t,table);assert.equal(slot,20);s.field3d98.fieldc=second;s.field3d5c=100;return 256;};assert.equal(f.api.frame(f.actor,8),114);});
test('authored Case button frames: missing frame returns signed sentinel before inspecting target',()=>{const f=setup();f.actor.execution.field3c24.field148.field88=0;f.actor.execution.field3d98.fieldc={};assert.equal(f.api.frame(f.actor,8),-1);});

test('authored Case button frames: retiring pet icon uses captured Alpo false species virtual while info remains roster owned',()=>{const f=setup(),s=f.actor.execution,target={execution:{field0:NATIVE_ALPO_CONSTRUCTION_VTABLES.root,field4b64:{flag5bbb0:1}}};s.field3d98.fieldc=target;s.field3d5c=10;assert.equal(f.api.frame(f.actor,8),20);target.execution.field0={...NATIVE_ALPO_CONSTRUCTION_VTABLES.root};assert.throws(()=>f.api.frame(f.actor,8),/invokeNativeCaseButtonTargetVirtual/);});

test('authored Case button frames: original negative reset indices retain SizeBB offset and NULL early return ordering',()=>{const f=setup(),s=f.actor.execution,shared=s.field3c24.field148;shared.field84.push({field10:'SizeBB',field14:20});shared.field88++;s.field3d34=65530;assert.equal(f.api.frame(f.actor,-2),65550);Object.defineProperty(s,'field3d38',{configurable:true,get(){throw Error('NULL-name must return before offset read');}});assert.equal(f.api.frame(f.actor,-1),-1);shared.field88=0;Object.defineProperty(s,'field3d34',{configurable:true,get(){throw Error('missing SizeBB must return before offset read');}});assert.equal(f.api.frame(f.actor,-2),-1);assert.throws(()=>f.api.frame(f.actor,-3),/original table index/);});

// Port addition: a pig's or bunny's Case name-tag icon is its own CaseIcon film
// (F/M by +5bbb0, NormA plus the pressed offset); cats, dogs and empty slots keep 4e3fd0's skin frame.
const film=()=>({field148:{field88:2,field84:[{field10:'NormA',field14:0},{field10:'PushA',field14:1}]}});

function authoredBreed(path){
 const bytes=new TextEncoder().encode(`Case button frame identity fixture for ${path}`);
 const digest=createHash('sha256').update(bytes).digest('hex');
 const name=path.split('/').at(-1),parent=NATIVE_BREED_STARTUP_EVIDENCE.find(row=>row.name===name);
 assert.ok(parent,name);
 // The Case consumes breed evidence after admission. Register the fixture
 // identity explicitly so startup and redraw share the production vtable.
 admitNativeBreedChild(digest,parent.sha256);
 return bytes;
}

async function casePet(f,path,readBreed){
 const module=await createNativeBreedStartupValues({},readBreed(path),f.world);
 const pet=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x4d00),'pet');
 pet.execution.field0=module.vtable;
 pet.execution.field4b64={flag5bbb0:1};
 return pet;
}

async function checkRedraw(readBreed){
 const f=setup(),actors=[];
 for(const path of ['Dogz/Bulldog.dog','Dogz/Pig.dog'])actors.push(await casePet(f,path,readBreed));
 const pigFilm=film();f.heap.writePointer(actors[1],0x4bf4,pigFilm);
 const find=Array.prototype.find,frames=[];let scans=0;
 Array.prototype.find=function(...args){if(this===NATIVE_BREED_STARTUP_EVIDENCE)scans++;return find.apply(this,args);};
 try{
  for(const pet of [actors[0],actors[1],actors[1],actors[0]]){
   f.actor.execution.field3da8.fieldc=pet;
   const icon=f.api.icon(f.actor,9);
   frames.push(icon??f.api.frame(f.actor,9));
  }
 }finally{Array.prototype.find=find;}
 assert.deepEqual(frames,[11,{film:pigFilm,frame:0},{film:pigFilm,frame:0},11]);
 assert.equal(scans,0,'verified modules retain the evidence resolved at load');
}

async function checkNameTags(readBreed){
 for(const [path,kind,base] of [['Catz/Bunny.cat','bunny',0x4bdc],['Dogz/Pig.dog','pig',0x4bf4],['Catz/Alley Cat.cat','cat',0],['Dogz/Bulldog.dog','dog',0]]){
  const f=setup(),s=f.actor.execution,pet=await casePet(f,path,readBreed),films=[film(),film()];
  if(base){f.heap.writePointer(pet,base,films[0]);f.heap.writePointer(pet,base+4,films[1]);}
  assert.equal(f.api.icon(f.actor,9),null,'empty slot');s.field3da8.fieldc=pet;
  if(!base){assert.equal(f.api.icon(f.actor,9),null,kind);assert.equal(f.api.frame(f.actor,9),kind==='cat'?9:11);continue;}
  assert.deepEqual(f.api.icon(f.actor,9),{film:films[0],frame:0},kind+' F');s.field3d60=1;pet.execution.field4b64.flag5bbb0=0;
  assert.deepEqual(f.api.icon(f.actor,9),{film:films[1],frame:1},kind+' M pressed');assert.equal(f.api.icon(f.actor,8),null,'other tag');assert.equal(f.api.icon(f.actor,0),null,'slot button');
  f.heap.writePointer(pet,base+4,null);assert.equal(f.api.icon(f.actor,9),null,'missing film');
 }
}

test('authored Case button frames: Case redraw reuses breed evidence when a pig replaces a dog',()=>checkRedraw(authoredBreed));
test('authored Case button frames: admitted pig and bunny name tags select their F/M CaseIcon film',()=>checkNameTags(authoredBreed));

function installedTest(name,check){
 if(process.env.PETZ_VERIFY_RETAIL!=='1')return;
 test(name,async()=>{
  const directory=process.env.PETZ_GAME_DIR;
  assert.ok(directory,'PETZ_GAME_DIR must name the local installation');
  await check(path=>readFileSync(join(directory,'Resource',...path.split('/'))));
 });
}

installedTest('Case redraw reuses verified breed evidence when a pig replaces a dog',checkRedraw);
installedTest('pig and bunny name tags draw their own F/M CaseIcon film; cats and dogs keep the skin frame',checkNameTags);

test('paging the Case moves a pet icon between the two buttons and clears the empty row',async()=>{
 const f=setup(),s=f.actor.execution,slots=createNativeCaseSlots(f.world,4);
 f.world.nativeCaseSlots=slots;
 const dog=await casePet(f,'Dogz/Bulldog.dog',authoredBreed);
 const bunny=await casePet(f,'Catz/Bunny.cat',authoredBreed);
 const cat=await casePet(f,'Catz/Alley Cat.cat',authoredBreed);
 const maleFilm=film();
 bunny.execution.field4b64.flag5bbb0=0;
 f.heap.writePointer(bunny,0x4be0,maleFilm);
 for(const [index,pet] of [dog,bunny,cat].entries())slots.ref(s,index).fieldc=pet;
 slots.run(f.actor);
 s.field3d5c=1; // upper name tag pressed
 s.field3d60=0; // lower name tag released
 const button=index=>f.api.icon(f.actor,index)??f.api.frame(f.actor,index);
 assert.deepEqual([button(8),button(9)],[11,{film:maleFilm,frame:0}]);
 assert.equal(slots.scroll(f.actor,1),true);
 assert.deepEqual([button(8),button(9)],[{film:maleFilm,frame:1},9]);
 assert.equal(slots.scroll(f.actor,1),true);
 assert.deepEqual([button(8),button(9)],[9,9]);
 assert.equal(f.api.frame(f.actor,1),1,'empty row shows Pick a Pet');
 assert.equal(slots.scroll(f.actor,-1),true);
 assert.deepEqual(button(8),{film:maleFilm,frame:1});
});
