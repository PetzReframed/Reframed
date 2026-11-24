import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {evolveNaturalFamily} from './native-pet-natural-family-evolution-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {inspectPetAppearance,inspectPetHeader} from '../../../Petz5OnlineEditor/web/pet-save.js';

// A litter born through the Finish current pregnancy cheat is grown up with
// the Grow up cheat and compared with the same litter grown naturally (four
// next-day launches of the registry's age step, 4d93d0). Grow up writes only
// growth; HandleBiorhythms (51e410) rebuilds the size on the next update, and
// the mother's next restoration (4d1590) makes the kittens independent with
// notice 0x864 and their own files, as natural growth does. This is the reload
// path (the cheat here has no pet storage to bring the family out at once; the
// instant path is browser-cheat-grow-up-instant-original.test.mjs).
// The parents are the test cat pair; the mother's file is the female cat's.
const MALE=BUILT_PETS.maleCat,FEMALE=BUILT_PETS.femaleCat,motherFile=`\\Adopted Petz\\${FEMALE.name}.pet`;
const pair={primaryPet:MALE,companionName:FEMALE.name};
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const age=info=>nativePetzInfoTraits(info.field9b0.field0)[8].field4;
const serialized=(world,method,owner)=>{const out=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](owner,out);return out.copyBytes();};
// The fields of the natural evolution fixture's record (its snapshot()).
const record=(world,info)=>({name:text(info.field5bbb4.field8),sex:info.flag5bbb0,age:age(info),dependent:info.flag5bbb2,genome:serialized(world,'writeGenome',info.field5bb88),ancestry:serialized(world,'writeAncestry',info.field5bbb4)});
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
function stacks(world){for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);}
function resourcesPacket(){
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{encoding:'utf8',maxBuffer:64*1024*1024});
 assert.equal(result.status,0,result.stderr);return JSON.parse(result.stdout);
}
function windowFixture(jobs,box){return({world,heap})=>{box.messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,box.messages.hostServices);return box.messages.createWindow(()=>{});};}
function notices(messages){const raw=new Uint8Array(28),out=[];while(messages.hostServices.peekMessageA(raw,null,0,0,1))out.push(new DataView(raw.buffer).getUint32(4,true));return out;}
// The shared session services of one world: Nursery, stacks, platform time, writes, the live pets and the cheat API.
async function session(context,owners,resources,startSeconds,onWrite){
 const{world,heap,shell,filesystem}=owners;installNativeReproductionFixturePlatform(context,owners);stacks(world);
 const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;world.reportSoundPlaybackError=()=>{};
 let nowMs=startSeconds*1000;Object.assign(world,createBrowserSystemTime({now:()=>nowMs}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMs}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
 async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);assert.equal(step.value.kind,'write');assert.equal(inspectPetAppearance(step.value.bytes).payloadChecksumVerified,true);await onWrite(step.value,world.nextUnixTime());const now=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}return step.value;}
 const registry=world.global66a810,manager={get actors(){return heap.pointerWords(registry.field4c);},get actorCount(){return registry.field50;}};
 const pets=()=>heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(a=>a&&isNativeBreedVtable(a.execution?.field0));
 const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
 return{nursery,finish,update:createNativeWorldUpdate(shell,world),pets,live,advance:ms=>{nowMs+=ms;},api:createBrowserCheatPets(world,{pets:owners.petRegistry,manager})};
}
async function leave(owners,s){const{world,area}=owners;world.assignWorldSceneReference(world.global66a810.field14,area);await s.finish(s.update.transitionOrPauseTask());}
function readBack(world,heap,filesystem,relativePath,bytes){
 const baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput('C:\\Petz5'+relativePath,0xa1,world.getNativePetSaveFileOpenProtection(),1);
 try{assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,bytes.length);return{...record(world,fresh),children:[0,1,2,3].filter(i=>fresh['field'+(0x5bc10+i*16).toString(16)]).length};}
 finally{world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);}
}
// One later world of the family on the same calendar day (no 4d93d0 age step).
async function sameDay(context,family,resources,body){
 const jobs=new Map(),box={};let result=null;
 try{await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,companionName:FEMALE.name,companionSavedBytes:family.bytes,companionSavedStat:{mtime:family.savedAt,ctime:family.savedAt},createWindowHandle:windowFixture(jobs,box),afterLiveTicks:async owners=>{result=await body(owners,box.messages);let primaryLive=true;try{owners.heap.bytes(owners.actor);}catch{primaryLive=false;}return{commitNativeWrite:async()=>{},companionRetired:true,primaryRetired:!primaryLive};}});}
 finally{box.messages?.dispose();assert.equal(jobs.size,0);}
 return result;
}

test('Grow up takes a cheat-born litter to independence through the game, with the records of natural growth',async context=>{
 const resources=resourcesPacket(),directory=mkdtempSync(path.join(tmpdir(),'petz-cheat-grow-up-'));
 try{
  // 1. Birth: Finish current pregnancy on the generated (Mate 57f1b0) pregnancy, ordinary updates deliver in the Nursery.
  let family=null,descendants=null;const jobs=new Map(),box={};
  try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,completion)=>{
   const{world,companionActor:mother}=owners,info=mother.execution.field4b64;
   const s=await session(context,owners,resources,pregnancy.conceptionTime+3600,async(intent,now)=>{await completion.commitNativeWrite(intent);if(intent.relativePath===motherFile&&descendants)family={bytes:intent.bytes.slice(),savedAt:now};});
   const her=s.api.snapshot().find(r=>r.female);assert.match(s.api.apply({action:'finish-pregnancy',petId:her.id}),/now due/);
   let ticks=0;while(ticks<20&&(info.field5bb90||world.global66a810.field4.fieldc!==s.nursery.room)){await s.finish(s.update.updateTask());s.advance(100);ticks++;}assert.ok(ticks<20,'the due litter is born in the Nursery');
   const kittens=s.api.snapshot().filter(r=>r.dependent);assert.equal(kittens.length,info.field5bb8c);
   for(const k of kittens){assert.deepEqual([k.age,k.stage,k.mother,k.growUp.map(t=>t.value)],[0,'Newborn',FEMALE.name,[6,12]]);assert.throws(()=>s.api.apply({action:'set-age',petId:k.id,value:12}),/Use Grow up/);}
   const children=s.pets().filter(a=>a.execution.field4b64.flag5bbb2);descendants=children.map(a=>({name:text(a.execution.field4b64.field5bbb4.field8)}));
   for(const child of children)if(s.live(child))await s.finish(createNativePetDestruction(world).deletePetTask(child,1));assert.equal(s.live(mother),false);assert.ok(family,'retiring a newborn saves its mother with the litter');
   await leave(owners,s);context.diagnostic(JSON.stringify({birthUpdates:ticks,litter:descendants.map(d=>d.name),familyBytes:family.bytes.length}));
   return{commitNativeWrite:completion.commitNativeWrite,companionRetired:true,primaryRetired:true};
  },{createWindowHandle:windowFixture(jobs,box)});}finally{box.messages?.dispose();assert.equal(jobs.size,0);}
  if(!family)return;
  const born=family;family.children=descendants;

  console.error(`grow-up stage: born ${born.children.length}`);
  // 2. Same day: the family is restored dependent; Grow up writes growth 12 and nothing else.
  let grown=null;
  await sameDay(context,born,resources,async(owners,messages)=>{
   const{world,heap,companionActor:mother}=owners;let saved=null;
   const s=await session(context,owners,resources,born.savedAt,async(intent,now)=>{assert.ok([motherFile,`\\Adopted Petz\\${MALE.name}.pet`].includes(intent.relativePath),'a dependent has no file of its own');if(intent.relativePath===motherFile)saved={bytes:intent.bytes.slice(),savedAt:now};});
   let ticks=0;while(ticks<8&&(mother.execution.field4bd0!==-1||world.global66a810.field4.fieldc!==s.nursery.room)){await s.finish(s.update.updateTask());ticks++;}assert.ok(ticks<8);
   const children=s.pets().filter(a=>a.execution.field4b64.flag5bbb2);assert.equal(children.length,born.children.length);assert.ok(!notices(messages).includes(0x864));
   for(const child of children){
    const info=child.execution.field4b64,before=Uint8Array.from(heap.bytes(info)),row=s.api.snapshot().find(r=>r.name===text(info.field5bbb4.field8));assert.equal(row.age,0);
    assert.match(s.api.apply({action:'grow-up',petId:row.id,value:12}),new RegExp(`old enough to be independent \\(growth 12\\).*${FEMALE.name}'s family.*Save Petz`));
    const after=Uint8Array.from(heap.bytes(info));assert.equal(age(info),12);assert.equal(info.flag5bbb2,1);
    const changed=[];for(let i=0;i<after.length;i++)if(after[i]!==before[i])changed.push(i);assert.deepEqual(changed,[],'growth lives in the trait allocation; PetzInfo itself is unchanged');
    assert.notEqual(child.execution.field3e44,12,'the size waits for the game');
   }
   // Ordinary updates until each kitten's pet update has reached HandleBiorhythms.
   let resized=0;while(resized<60&&children.some(c=>c.execution.field3e44!==12)){await s.finish(s.update.updateTask());s.advance(100);resized++;}context.diagnostic('updates until every size was rebuilt: '+resized);
   for(const child of children){assert.equal(child.execution.field3e44,12,'HandleBiorhythms 51e410 noticed the growth and rebuilt the size');assert.equal(child.execution.field4b64.flag5bbb2,1,'still dependent until restoration');}
   assert.ok(!notices(messages).includes(0x864),'growth alone posts no independence notice');
   for(const child of children)if(s.live(child))await s.finish(createNativePetDestruction(world).deletePetTask(child,1));assert.ok(saved);
   assert.deepEqual(readBack(world,heap,owners.filesystem,motherFile,saved.bytes).children,born.children.length);
   grown={...saved,children:born.children};await leave(owners,s);
  });

  console.error("grow-up stage: grown, family saved");
  // 3. Same day again: the mother's restoration (4d1590) makes every kitten independent.
  const cheat=await sameDay(context,grown,resources,async(owners,messages)=>{
   const{world,heap,companionActor:mother}=owners,info=mother.execution.field4b64,files=new Map();
   const slots=grown.children.map((_,i)=>info['field'+(0x5bc10+i*16).toString(16)]);assert.deepEqual(slots.map(age),slots.map(()=>12),'same day: no registry age step');
   const s=await session(context,owners,resources,grown.savedAt,async(intent,now)=>{files.set(intent.relativePath,{bytes:intent.bytes.slice(),savedAt:now});});
   let ticks=0;while(ticks<8&&s.live(mother)&&(mother.execution.field4bd0!==-1||world.global66a810.field4.fieldc!==s.nursery.room)){await s.finish(s.update.updateTask());ticks++;}assert.ok(ticks<8);
   assert.ok(notices(messages).includes(0x864),'independence notice 0x864');
   const tokens=new Set(slots.map(c=>heap.token(c))),children=s.pets().filter(a=>tokens.has(heap.token(a.execution.field4b64)));assert.equal(children.length,grown.children.length);
   const out=[];for(const child of children){const ci=child.execution.field4b64;assert.equal(ci.flag5bbb2,0);out.push({record:record(world,ci),id:child.execution.field3694,guid:heap.bytes(ci.field5bbb4,0x1c,16).slice()});}
   if(s.live(mother))assert.deepEqual(grown.children.map((_,i)=>info['field'+(0x5bc10+i*16).toString(16)]).filter(Boolean),[]);
   for(const child of children)if(s.live(child))await s.finish(createNativePetDestruction(world).deletePetTask(child,1));
   for(const kid of out){const name='\\Adopted Petz\\'+kid.record.name+'.pet',file=files.get(name);assert.ok(file,'each independent kitten has its own file');assert.equal(inspectPetHeader(file.bytes).characterId,kid.id);assert.deepEqual(file.bytes.subarray(0x320,0x330),kid.guid);assert.deepEqual(readBack(world,heap,owners.filesystem,name,file.bytes),{...kid.record,children:0});}
   for(const a of s.pets())if(a!==owners.actor&&s.live(a))await s.finish(createNativePetDestruction(world).deletePetTask(a,1));await leave(owners,s);
   return{restorationUpdates:ticks,children:out,files:[...files.keys()]};
  });
  context.diagnostic('grow-up independence '+JSON.stringify({restorationUpdates:cheat.restorationUpdates,files:cheat.files,children:cheat.children.map(c=>({...c.record,genome:c.record.genome.length,ancestry:c.record.ancestry.length}))}));

  console.error("grow-up stage: independent through restoration");
  // 4. Natural growth of the same born family: four next-day launches.
  const natural=await evolveNaturalFamily(context,born,resources,directory,pair,stacks,{observe:false});
  assert.equal(natural.independentChildren.length,cheat.children.length);
  for(const kid of cheat.children){
   const reference=natural.independentChildren.find(c=>c.record.name===kid.record.name);assert.ok(reference,kid.record.name);
   // Sibling GUIDs come from the startup duplicate repair (4d9190) of each world; the rest of the ancestry is the same.
   const strip=r=>({...r,ancestry:r.ancestry.subarray(16)});assert.deepEqual(strip(kid.record),strip(reference.record),'same name, sex, growth 12, independence, genome and ancestry as natural growth');
   assert.equal(inspectPetHeader(reference.bytes).characterId,cheat.children.find(c=>c.record.name===kid.record.name).id);
  }
 }finally{assert.equal(path.dirname(directory),path.resolve(tmpdir()));rmSync(directory,{recursive:true,force:true});}
});
