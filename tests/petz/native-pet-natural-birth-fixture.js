import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {productionStackNames} from './native-production-stack-names.mjs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {evolveNaturalFamily} from './native-pet-natural-family-evolution-fixture.js';

// pair: the parents as runSavedPetWorldOriginal takes them, the male a built test pet (primaryPet) and the female by her
// name, breed and breed file (companionName, companionBreed, companionDefinitionPath), whose bytes each step gives.
const parentFiles=pair=>new RegExp(String.raw`^\\Adopted Petz\\(?:${pair.primaryPet.name}|${pair.companionName})\.pet$`);
const sameSpeciesDefinition=(pair,definitionPath)=>{assert.equal(path.win32.dirname(definitionPath),path.win32.dirname(pair.companionDefinitionPath));assert.equal(path.win32.extname(definitionPath),path.win32.extname(pair.companionDefinitionPath));};
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// A pet is deleted through its own slot 0, as the game deletes one (native-actor-deletion.js): a breed module's
// destructor releases its own members first, and the Pig, the Bunny and the Sheepdog keep their reference head past
// PetSprite's +4bd8, where the Pig and the Bunny keep a plan's registry index (native-breed-deletion.js).
const deletePet=(world,pet)=>createNativeActorDeletion(world).invokeTask(pet,pet.execution.field0,0,1);
function familyStackProviders(world){for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);}
function serialized(world,method,owner){const out=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](owner,out);return out.copyBytes();}
async function observeDependentFamily({world,heap,shell},mother,children,finish,advance,count){
 const pets=[mother,...children],before=pets.map(a=>a.execution.field3e1c),dispatches=pets.map(()=>0),seen=new Map(),dispatch=world.dispatchWorldSpriteUpdateTask,update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,slot,...args){const i=pets.indexOf(actor);if(i>=0&&slot===8)dispatches[i]++;return yield* dispatch.call(this,actor,receiver,slot,...args);};
 try{for(let tick=0;tick<count;tick++){advance();await finish(update.updateTask());assert.deepEqual(heap.stackDiagnostics(),baseline);for(const a of pets){heap.bytes(a);const g=a.execution.field3d50?.field14?.[0],key=text(a.execution.field4b64.field5bbb4.field8)+':'+g?.field4+'/'+g?.field44+':st'+a.execution.field3d04;seen.set(key,(seen.get(key)??0)+1);}for(let i=0;i<children.length;i++){const child=children[i],info=child.execution.field4b64;assert.equal(heap.token(mother.execution.field4b64['field'+(0x5bc10+i*16).toString(16)]),heap.token(info));assert.equal(info.flag5bbb2,1);assert.ok(nativePetzInfoTraits(info.field9b0.field0)[8].field4<12);assert.equal(child.execution.field4902&65535,mother.execution.field3694&65535);}}}
 finally{world.dispatchWorldSpriteUpdateTask=dispatch;}
 const petUpdates=pets.map((a,i)=>a.execution.field3e1c-before[i]);assert.deepEqual(petUpdates,dispatches);assert.ok(dispatches.every(n=>n>0),'mother and every newborn receive actual native updates');return{worldUpdates:count,petUpdates,dispatches,frequencies:[...seen]};
}
export function readBackNaturalPregnancyWrite(bytes){
 const directory=mkdtempSync(path.join(tmpdir(),'petz-natural-conception-'));
 try{const file=path.join(directory,'pregnancy.pet');writeFileSync(file,bytes,{flag:'wx'});const saved=new Uint8Array(readFileSync(file));assert.deepEqual(saved,bytes);return saved;}
 finally{assert.equal(path.dirname(directory),path.resolve(tmpdir()));rmSync(directory,{recursive:true,force:true});}
}
export function snapshotNaturalPregnancy(world,info,bytes){
 assert.ok(info.field5bb90);assert.ok(bytes instanceof Uint8Array);
 return{bytes:bytes.slice(),offspringCount:info.field5bb8c,conceptionTime:info.field5bb98,genome:serialized(world,'writeGenome',info.field5bb90),ancestry:serialized(world,'writeAncestry',info.field5bb94)};
}

// The input is the write emitted by ordinary mating, never a reconstructed
// pregnancy. Only resources, platform time, I/O and automatic storage are supplied.
export async function restoreNaturalPregnancyAndDeliver(context,pregnancy,pair){
 const directory=mkdtempSync(path.join(tmpdir(),'petz-natural-birth-')),jobs=new Map();let messages=null,family=null,resources=null;
 try{
  const pregnancyPath=path.join(directory,pair.companionName+'-pregnant.pet');writeFileSync(pregnancyPath,pregnancy.bytes,{flag:'wx'});assert.deepEqual(new Uint8Array(readFileSync(pregnancyPath)),pregnancy.bytes);
  await runSavedPetWorldOriginal(true,context,{...pair,tickCount:1,familyMode:2,companionSavedBytes:new Uint8Array(readFileSync(pregnancyPath)),companionSavedStat:{mtime:pregnancy.conceptionTime,ctime:pregnancy.conceptionTime},
   createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>assert.fail('Birth notices are inspected, not dispatched to a dialog fixture.'));},
   afterLiveTicks:async owners=>{
    const{world,heap,shell,area,filesystem,petRegistry,companionActor:mother}=owners,info=mother.execution.field4b64;
    installNativeReproductionFixturePlatform(context,owners);
    assert.equal(info.field5bb8c,pregnancy.offspringCount);assert.equal(info.field5bb98,pregnancy.conceptionTime);assert.ok(info.field5bb90);assert.ok(info.field5bb94);
    assert.deepEqual(serialized(world,'writeGenome',info.field5bb90),pregnancy.genome);assert.deepEqual(serialized(world,'writeAncestry',info.field5bb94),pregnancy.ancestry);
    const pending=[info.field5bb90,info.field5bb94];for(let i=0;i<pregnancy.offspringCount;i++){const child=info['field'+(0x5bba0+i*4).toString(16)];assert.ok(child);pending.push(child);}
    const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
    resources=JSON.parse(result.stdout);const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});familyStackProviders(world);
    world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
    const soundErrors=[];world.reportSoundPlaybackError=(_actor,code,detail)=>soundErrors.push([code,detail?.filename??detail?.message]);
    let nowMilliseconds=(pregnancy.conceptionTime+172801)*1000;Object.assign(world,createBrowserSystemTime({now:()=>nowMilliseconds}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMilliseconds}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
    const written=[],descendants=[];
    async function commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.match(intent.relativePath,parentFiles(pair),'dependent offspring have no separate save');assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);const destination=path.join(directory,path.win32.basename(intent.relativePath));writeFileSync(destination,intent.bytes);const bytes=new Uint8Array(readFileSync(destination));assert.deepEqual(bytes,intent.bytes);written.push(intent.relativePath);if(intent.relativePath==='\\Adopted Petz\\'+pair.companionName+'.pet'&&descendants.length)family={bytes,children:descendants,savedAt:world.nextUnixTime()};}
    async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);await commitNativeWrite(step.value);const timestamp=world.nextUnixTime();filesystem.mountFile({path:text(shell.field38)+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:timestamp,ctime:timestamp}});step=task.next(true);}return step.value;}
    const update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();let ticks=0;
    try{while(ticks<20&&(info.field5bb90||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;assert.deepEqual(heap.stackDiagnostics(),baseline);}}
    catch(error){context.diagnostic('Natural birth boundary after '+ticks+' updates, phase '+mother.execution.field4bd0);throw error;}
    assert.ok(ticks<20);assert.equal(info.field5bb90,null);assert.equal(info.field5bb94,null);for(let i=0;i<4;i++)assert.equal(info['field'+(0x5bba0+i*4).toString(16)],null);for(const owner of pending)assert.throws(()=>heap.bytes(owner),/freed/);
    assert.equal(world.global66a810.field4.fieldc,nursery.room);assert.throws(()=>heap.bytes(owners.actor),/freed/);assert.deepEqual(written,['\\Adopted Petz\\'+pair.primaryPet.name+'.pet']);
    const notice=new Uint8Array(28),notices=[];while(messages.hostServices.peekMessageA(notice,null,0,0,1))notices.push(new DataView(notice.buffer).getUint32(4,true));assert.ok(notices.includes(0x863));
    const children=[];for(let i=0;i<pregnancy.offspringCount;i++){
     const childInfo=info['field'+(0x5bc10+i*16).toString(16)],child=heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo));assert.ok(child);assert.equal(child.execution.field4902,mother.execution.field3694);assert.equal(childInfo.flag5bbb2,1);assert.equal(nativePetzInfoTraits(childInfo.field9b0.field0)[8].field4,0);children.push(child);
     const name=text(childInfo.field5bbb4.field8),row=petRegistry.descriptorRows().find(row=>text(row.field2)===name);assert.ok(row);sameSpeciesDefinition(pair,text(row.field202));descendants.push({name,genome:serialized(world,'writeGenome',childInfo.field5bb88),ancestry:serialized(world,'writeAncestry',childInfo.field5bbb4)});
    }
    assert.equal(new Set(descendants.map(c=>c.name)).size,pregnancy.offspringCount);
    const familyObservation=await observeDependentFamily(owners,mother,children,finish,()=>{nowMilliseconds+=100;},Number(process.env.PETZ_NATURAL_FAMILY_UPDATES??200));
    const childInfos=children.map(child=>child.execution.field4b64);
    for(const child of children){await finish(deletePet(world,child));assert.throws(()=>heap.bytes(child),/freed/);}assert.throws(()=>heap.bytes(mother),/freed/);assert.ok(family);
    for(let i=0;i<descendants.length;i++){const child=childInfos[i];descendants[i].biorhythms=nativePetzInfoTraits(child.field9b0.field0).map(t=>t.field4);descendants[i].relationships=serialized(world,'writeRelationships',child.field5bb7c);}
    // Read the exact committed family through a fresh native stream and owners.
    const before=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(text(shell.field38)+'\\Adopted Petz\\'+pair.companionName+'.pet',0xa1,world.getNativePetSaveFileOpenProtection(),1);
    assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,family.bytes.length);assert.equal(fresh.field5bb90,null);assert.equal(fresh.field5bb8c,pregnancy.offspringCount);
    for(let i=0;i<descendants.length;i++){const child=fresh['field'+(0x5bc10+i*16).toString(16)],expected=descendants[i];assert.ok(child);assert.equal(text(child.field5bbb4.field8),expected.name);assert.equal(child.flag5bbb2,1);assert.deepEqual(serialized(world,'writeGenome',child.field5bb88),expected.genome);assert.deepEqual(serialized(world,'writeAncestry',child.field5bbb4),expected.ancestry);assert.deepEqual(nativePetzInfoTraits(child.field9b0.field0).map(t=>t.field4),expected.biorhythms);assert.deepEqual(serialized(world,'writeRelationships',child.field5bb7c),expected.relationships);}
    world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);assert.equal(filesystem.diagnostics().openInputs,0);
    world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());assert.equal(world.global66a810.field4.fieldc,area);assert.equal(nursery.nursery.diagnostics().outstandingLoads,0);assert.equal(nursery.box.diagnostics().outstandingLoads,0);assert.deepEqual(heap.stackDiagnostics(),baseline);
    context.diagnostic(JSON.stringify({naturalBirthUpdates:ticks,offspring:descendants.map(c=>c.name),pregnancyBytes:pregnancy.bytes.length,familyBytes:family.bytes.length,familyObservation,written,soundErrors,scope:'natural conception; pregnancy readback; fresh native Case admission; platform time advance; ordinary birth and dependent-family updates; native family save and fresh owners'}));
    return{commitNativeWrite,companionRetired:true,primaryRetired:true};
   }});
  assert.ok(family);
  messages.dispose();messages=null;assert.equal(jobs.size,0);await restoreNaturalFamily(context,family,resources,directory,pair);await evolveNaturalFamily(context,family,resources,directory,pair,familyStackProviders);
 }finally{messages?.dispose();assert.equal(jobs.size,0);assert.equal(path.dirname(directory),path.resolve(tmpdir()));rmSync(directory,{recursive:true,force:true});}
}

async function restoreNaturalFamily(context,family,resources,directory,pair){
 const jobs=new Map();let messages=null;
 try{await runSavedPetWorldOriginal(true,context,{...pair,tickCount:1,familyMode:2,companionSavedBytes:family.bytes,companionSavedStat:{mtime:family.savedAt,ctime:family.savedAt},
  createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>assert.fail('Family restoration notices are inspected without dialog dispatch.'));},
  afterLiveTicks:async owners=>{
   const{world,heap,shell,area,filesystem,petRegistry,companionActor:mother}=owners,info=mother.execution.field4b64,slots=family.children.map((_,i)=>info['field'+(0x5bc10+i*16).toString(16)]);
   assert.equal(info.field5bb90,null);assert.equal(info.field5bb8c,family.children.length);
   // 57eb70 recursively clones the one pregnancy ancestry for every child;
   // 4d9190 repairs repeated GUIDs when 4d96ac registers the restored litter.
   const savedGuids=new Set(),restoredGuids=[];
   for(let i=0;i<slots.length;i++){const child=slots[i],expected=family.children[i];assert.ok(child);assert.equal(text(child.field5bbb4.field8),expected.name);assert.deepEqual(serialized(world,'writeGenome',child.field5bb88),expected.genome);const ancestry=serialized(world,'writeAncestry',child.field5bbb4),oldGuid=expected.ancestry.subarray(0,16),guid=ancestry.subarray(0,16),key=Array.from(oldGuid).join();assert.deepEqual(ancestry.subarray(16),expected.ancestry.subarray(16));if(savedGuids.has(key))assert.notDeepEqual(guid,oldGuid,'native startup repairs a duplicate sibling GUID');else assert.deepEqual(guid,oldGuid);savedGuids.add(key);restoredGuids.push(Array.from(guid).join());const index=petRegistry.descriptorRows().findIndex(row=>text(row.field2)===expected.name);assert.ok(index>=0);assert.equal(heap.token(petRegistry.infoRows()[index].fieldc),heap.token(child));assert.deepEqual(petRegistry.descriptorRows()[index].field320.slice(0,16),guid);}
   assert.equal(new Set(restoredGuids).size,slots.length,'restored sibling GUIDs are distinct after native reconciliation');
   installNativeReproductionFixturePlatform(context,owners);familyStackProviders(world);const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});
   const soundErrors=[];world.reportSoundPlaybackError=(_actor,code,detail)=>soundErrors.push([code,detail?.filename??detail?.message]);let nowMilliseconds=family.savedAt*1000;Object.assign(world,createBrowserSystemTime({now:()=>nowMilliseconds}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMilliseconds}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
   const written=[];async function commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.match(intent.relativePath,parentFiles(pair));assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);const destination=path.join(directory,'restored-'+path.win32.basename(intent.relativePath));writeFileSync(destination,intent.bytes);assert.deepEqual(new Uint8Array(readFileSync(destination)),intent.bytes);written.push(intent.relativePath);}
   async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);await commitNativeWrite(step.value);const timestamp=world.nextUnixTime();filesystem.mountFile({path:text(shell.field38)+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:timestamp,ctime:timestamp}});step=task.next(true);}return step.value;}
   const update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();let ticks=0;
   while(ticks<8&&(mother.execution.field4bd0!==-1||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;assert.deepEqual(heap.stackDiagnostics(),baseline);}assert.ok(ticks<8);assert.equal(world.global66a810.field4.fieldc,nursery.room);assert.throws(()=>heap.bytes(owners.actor),/freed/);
   const children=slots.map(childInfo=>{const child=heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo));assert.ok(child);assert.equal(childInfo.field5bbb4.flag31,childInfo.flag5bbb0,'native4d17d5 synchronizes ancestry sex after restoration');return child;});
   const observation=await observeDependentFamily(owners,mother,children,finish,()=>{nowMilliseconds+=100;},Number(process.env.PETZ_NATURAL_RESTORED_FAMILY_UPDATES??20));
   const raw=new Uint8Array(28),notices=[];while(messages.hostServices.peekMessageA(raw,null,0,0,1))notices.push(new DataView(raw.buffer).getUint32(4,true));assert.ok(!notices.includes(0x864),'dependent family restoration posts no independence notice');
   for(const child of children){await finish(deletePet(world,child));assert.throws(()=>heap.bytes(child),/freed/);}assert.throws(()=>heap.bytes(mother),/freed/);assert.ok(written.includes('\\Adopted Petz\\'+pair.companionName+'.pet'));
   world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());assert.equal(world.global66a810.field4.fieldc,area);assert.equal(nursery.nursery.diagnostics().outstandingLoads,0);assert.equal(nursery.box.diagnostics().outstandingLoads,0);assert.deepEqual(heap.stackDiagnostics(),baseline);assert.equal(filesystem.diagnostics().openInputs,0);
   context.diagnostic('restored natural family '+JSON.stringify({restorationUpdates:ticks,offspring:family.children.map(c=>c.name),observation,written,soundErrors,independence:false}));return{commitNativeWrite,companionRetired:true,primaryRetired:true};
  }});
 }finally{messages?.dispose();assert.equal(jobs.size,0);}
}
