import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {evolveNaturalFamily} from './native-pet-natural-family-evolution-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {inspectPetAppearance,inspectPetHeader} from '../../../Petz5OnlineEditor/web/pet-save.js';

// The instant Grow up: a litter born in this session through the Finish current
// pregnancy cheat is grown to the Juvenile age, and the cheat runs the family's
// Case round trip at once (Nursery HidePetz +6c(1), scene changes 4ce070, the
// Case's WM_COMMAND through 4ce4b0, her lifecycle step 4d1270 restoring her
// children with 4d1590, the Nursery entry's put away of the independent
// kittens): notice 0x864 and every kitten saved on its own. The same born family grown
// naturally (four next-day launches) gives the same records; the in-session
// sibling GUIDs get the new GUIDs the first launch's repair (4d9190) gives.
// The parents are the test cat pair; the mother's file is the female cat's.
const MALE=BUILT_PETS.maleCat,FEMALE=BUILT_PETS.femaleCat,motherFile=`\\Adopted Petz\\${FEMALE.name}.pet`;
const pair={primaryPet:MALE,companionName:FEMALE.name};
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const age=info=>nativePetzInfoTraits(info.field9b0.field0)[8].field4;
const hex=b=>Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');
const serialized=(world,method,owner)=>{const out=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](owner,out);return out.copyBytes();};
const record=(world,info)=>({name:text(info.field5bbb4.field8),sex:info.flag5bbb0,age:age(info),dependent:info.flag5bbb2,genome:serialized(world,'writeGenome',info.field5bb88),ancestry:serialized(world,'writeAncestry',info.field5bbb4)});
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
function stacks(world){for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot','ApplicationCaseMessage','CasePetAdmission','PetSaveCoordinator'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);}
function resourcesPacket(){
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{encoding:'utf8',maxBuffer:64*1024*1024});
 assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);
}
function windowFixture(jobs,box){return({world,heap})=>{box.messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,box.messages.hostServices);return box.messages.createWindow(()=>{});};}
// Drain the posted messages: [message, wParam, lParam].
function drain(messages){const raw=new Uint8Array(28),view=new DataView(raw.buffer),out=[];while(messages.hostServices.peekMessageA(raw,null,0,0,1))out.push([view.getUint32(4,true),view.getUint32(8,true),view.getInt32(12,true)]);return out;}
function readBack(world,heap,relativePath,bytes){
 const baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput('C:\\Petz5'+relativePath,0xa1,world.getNativePetSaveFileOpenProtection(),1);
 try{assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,bytes.length);return{...record(world,fresh),children:[0,1,2,3].filter(i=>fresh['field'+(0x5bc10+i*16).toString(16)]).length};}
 finally{world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);}
}

test('instant Grow up makes a litter born in this session independent through the family round trip, with the records of natural growth and unique GUIDs',async context=>{
 const resources=resourcesPacket(),directory=mkdtempSync(path.join(tmpdir(),'petz-cheat-grow-instant-'));
 try{
  let born=null,instant=null;const jobs=new Map(),box={};
  try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,completion)=>{
   const{world,heap,shell,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64,files=new Map();
   installNativeReproductionFixturePlatform(context,owners);stacks(world);
   const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;world.reportSoundPlaybackError=()=>{};
   let nowMs=(pregnancy.conceptionTime+3600)*1000;Object.assign(world,createBrowserSystemTime({now:()=>nowMs}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMs}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
   let finish=async function(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);if(step.value.kind==='dialog'){step=task.next(world.dialogBoxParamA(step.value.module,step.value.id,step.value.parent,step.value.procedure,step.value.param));continue;}assert.equal(step.value.kind,'write');assert.equal(inspectPetAppearance(step.value.bytes).payloadChecksumVerified,true);if([`\\Adopted Petz\\${MALE.name}.pet`,motherFile].includes(step.value.relativePath))await completion.commitNativeWrite(step.value);const now=world.nextUnixTime();files.set(step.value.relativePath,{bytes:step.value.bytes.slice(),savedAt:now});filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}return step.value;}
   const registry=world.global66a810,manager={get actors(){return heap.pointerWords(registry.field4c);},get actorCount(){return registry.field50;}};
   const pets=()=>heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(a=>a&&isNativeBreedVtable(a.execution?.field0)),live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
   const update=createNativeWorldUpdate(shell,world),api=createBrowserCheatPets(world,{pets:owners.petRegistry,manager,drive:task=>finish(task)}),motherId=mother.execution.field3694&65535;
   // 1. Birth: Finish current pregnancy, then ordinary updates deliver the litter in the Nursery.
   const her=api.snapshot().find(r=>r.female);assert.match(api.apply({action:'finish-pregnancy',petId:her.id}),/now due/);
   let ticks=0;while(ticks<20&&(info.field5bb90||registry.field4.fieldc!==nursery.room)){await finish(update.updateTask());nowMs+=100;ticks++;}assert.ok(ticks<20,'the due litter is born in the Nursery');
   const slots=[0,1,2,3].map(i=>info['field'+(0x5bc10+i*16).toString(16)]).filter(Boolean),names=slots.map(c=>text(c.field5bbb4.field8));assert.equal(slots.length,info.field5bb8c);assert.ok(slots.length>=2,'a litter of siblings');
   const guids=slots.map(c=>hex(heap.bytes(c.field5bbb4,0x1c,16)));assert.equal(new Set(guids).size,1,'child creation (57eb70) gives the litter one GUID until the next launch');
   // The born family as Save pets writes it (4d9d20): the start of natural growth.
   const header=owners.petRegistry.descriptorRows().find(r=>(r.field0&65535)===motherId);assert.equal(await finish(createNativePetSaveCoordinator(world).save(header,info,1)),true);born={...files.get(motherFile),children:names.map(name=>({name}))};
   drain(box.messages);
   // 2. Grow up every kitten to 12: the family comes out again only once the whole litter is of age.
   const kittens=api.snapshot().filter(r=>r.dependent);assert.deepEqual(kittens.map(k=>k.name).sort(),[...names].sort());
   for(const k of kittens.slice(0,-1)){assert.deepEqual(k.growUp.map(t=>t.value),[6,12]);assert.match(api.apply({action:'grow-up',petId:k.id,value:12}),/Grow up .* too: when the whole litter is old enough/);}
   assert.equal(pets().filter(a=>a===mother||(a.execution.field4902&65535)===motherId).length,slots.length+1,'growth alone changes nobody\'s sprite');
   const writes=[],tracked=finish;finish=async task=>{const seen=[];const result=await tracked({next:v=>{const step=task.next(v);if(!step.done)seen.push(step.value.relativePath);return step;}});writes.push(...seen);return result;};
   const last=kittens.at(-1),message=await api.apply({action:'grow-up',petId:last.id,value:12});
   assert.match(message,new RegExp(`${FEMALE.name}'s family went back into the Case and ${FEMALE.name} came out again.*${names.join('.*')}.* grew up, went into the Case and were saved.*${slots.length-1} newborn${slots.length===2?'':'s'} of the litter got ${slots.length===2?'its':'their'} own GUID`,'s'));
   // 1. Put away with her litter (4ce070, 4d0220); 2.-3. out of the Case, restored (4d1590); 4. the grown kittens put away and saved.
   assert.equal(writes[0],motherFile);assert.deepEqual(writes.slice(1).sort(),[motherFile,...names.map(n=>'\\Adopted Petz\\'+n+'.pet')].sort());
   assert.equal(live(mother),false);assert.ok(pets().every(a=>a===owners.actor),'the family is in the Case, as after the Nursery entry');
   const notices=drain(box.messages).map(m=>m[0]);assert.ok(notices.includes(0x864),'independence notice 0x864 (command 411770, the Growing Up dialog)');assert.ok(!notices.includes(0x111),'the Case command was dispatched, not left queued');
   assert.deepEqual(slots.map(age),slots.map(()=>12));assert.deepEqual(slots.map(c=>c.flag5bbb2),slots.map(()=>0),'independent');assert.deepEqual([0,1,2,3].map(i=>info['field'+(0x5bc10+i*16).toString(16)]).filter(Boolean),[],'her child slots are clear');
   const repaired=slots.map(c=>hex(heap.bytes(c.field5bbb4,0x1c,16)));assert.equal(repaired[0],guids[0],'the first sibling keeps the birth GUID');assert.equal(new Set(repaired).size,slots.length,'every sibling has its own GUID');
   const rows=nativeLoadInfoRows(world.global66aa00),rowOf=c=>Array.from({length:world.global66aa04},(_,i)=>i).find(i=>heap.token(heap.readPointer(world.global66aa10,i*16+12))===heap.token(c));
   for(const c of slots)assert.equal(hex(rows[rowOf(c)].field320),hex(heap.bytes(c.field5bbb4,0x1c,16)),'registry row and ancestry carry the same GUID');
   const kids=slots.map(c=>({record:record(world,c),id:rows[rowOf(c)].field0&65535,guid:heap.bytes(c.field5bbb4,0x1c,16).slice()}));
   assert.equal(readBack(world,heap,motherFile,files.get(motherFile).bytes).children,0);
   for(const kid of kids){const name='\\Adopted Petz\\'+kid.record.name+'.pet',file=files.get(name);assert.ok(file,'each independent kitten has its own file');assert.equal(inspectPetHeader(file.bytes).characterId,kid.id);assert.deepEqual(file.bytes.subarray(0x320,0x330),kid.guid);assert.deepEqual(readBack(world,heap,name,file.bytes),{...kid.record,children:0});}
   world.assignWorldSceneReference(registry.field14,owners.area);await finish(update.transitionOrPauseTask());
   instant={writes,kids,files:[...files.keys()]};
   return{commitNativeWrite:completion.commitNativeWrite,companionRetired:true,primaryRetired:!live(owners.actor)};
  },{createWindowHandle:windowFixture(jobs,box)});}finally{box.messages?.dispose();assert.equal(jobs.size,0);}
  if(!born)return;
  context.diagnostic('instant grow-up '+JSON.stringify({writes:instant.writes,files:instant.files,kids:instant.kids.map(k=>({name:k.record.name,sex:k.record.sex,id:k.id,guid:hex(k.guid)}))}));
  assert.equal(new Set(instant.kids.map(k=>hex(k.guid))).size,instant.kids.length,'no duplicate GUIDs are left');
  // 5. Natural growth of the same born family: four next-day launches.
  const natural=await evolveNaturalFamily(context,born,resources,directory,pair,stacks,{observe:false});
  assert.equal(natural.independentChildren.length,instant.kids.length);
  for(const kid of instant.kids){
   const reference=natural.independentChildren.find(c=>c.record.name===kid.record.name);assert.ok(reference,kid.record.name);
   // The new GUIDs are drawn (46cfa0) where launch draws them; the rest of the ancestry is the same.
   const strip=r=>({...r,ancestry:r.ancestry.subarray(16)});assert.deepEqual(strip(kid.record),strip(reference.record),'same name, sex, growth 12, independence, genome and ancestry as natural growth');
   assert.equal(inspectPetHeader(reference.bytes).characterId,kid.id,'same character ID');
  }
 }finally{assert.equal(path.dirname(directory),path.resolve(tmpdir()));rmSync(directory,{recursive:true,force:true});}
});
