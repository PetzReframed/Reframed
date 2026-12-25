import assert from 'node:assert/strict';
import {writeFileSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {nativeLoadInfoRows} from '../../web/petz/native-breed-load-info.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {inspectPetAppearance,inspectPetHeader} from '../../web/petz/pet-save.js';

const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
// A pet is deleted through its own slot 0, as the game deletes one (native-actor-deletion.js; see
// native-pet-natural-birth-fixture.js): the Pig's, the Bunny's and the Sheepdog's reference head is not PetSprite's.
const deletePet=(world,pet)=>createNativeActorDeletion(world).invokeTask(pet,pet.execution.field0,0,1);
const age=info=>nativePetzInfoTraits(info.field9b0.field0)[8].field4;
const serialized=(world,method,owner)=>{const out=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](owner,out);return out.copyBytes();};
const snapshot=(world,info)=>({name:text(info.field5bbb4.field8),sex:info.flag5bbb0,age:age(info),dependent:info.flag5bbb2,genome:serialized(world,'writeGenome',info.field5bb88),ancestry:serialized(world,'writeAncestry',info.field5bbb4)});
function verify(world,heap,filesystem,filename,bytes,expected,behavior=null){
 const baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(text(world.getShlGlobals().field38)+filename,0xa1,world.getNativePetSaveFileOpenProtection(),1);
 assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,bytes.length);
 if(Array.isArray(expected)){assert.equal(fresh.field5bb8c,expected.length);for(let i=0;i<expected.length;i++)assert.deepEqual(snapshot(world,fresh['field'+(0x5bc10+i*16).toString(16)]),expected[i]);}
 else assert.deepEqual(snapshot(world,fresh),expected);
 if(behavior){assert.deepEqual(nativePetzInfoTraits(fresh.field9b0.field0).map(t=>t.field4),behavior.traits);assert.deepEqual(serialized(world,'writeRelationships',fresh.field5bb7c),behavior.relationships);}
 world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(filesystem.diagnostics().openInputs,0);
}

// Exact emitted family input; only launch calendar time changes. Registry
// normalization4d93d0 adds3 at young ages, and restoration4d1590 detaches at12.
export async function evolveNaturalFamily(context,initial,resources,directory,pair,installStacks,{observe=true}={}){
 let family=initial;const history=[],independentChildren=[];
 for(let day=1;day<=4;day++){
  const jobs=new Map(),writes=new Map();let messages=null,next=null,summary=null;
  try{await runSavedPetWorldOriginal(true,context,{...pair,tickCount:1,familyMode:2,companionSavedBytes:family.bytes,companionSavedStat:{mtime:family.savedAt,ctime:family.savedAt},launchDay:{currentMilliseconds:(family.savedAt+86400)*1000,previousMilliseconds:family.savedAt*1000},
   createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>assert.fail('Independence notices are observed without a modal UI fixture.'));},
   afterLiveTicks:async owners=>{
    const{world,heap,shell,area,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64,slots=family.children.map((_,i)=>info['field'+(0x5bc10+i*16).toString(16)]),ages=slots.map(age);
    assert.deepEqual(ages,slots.map(()=>day*3));assert.equal(slots.length,initial.children.length);
    installNativeReproductionFixturePlatform(context,owners);installStacks(world);const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert}),soundErrors=[];world.reportSoundPlaybackError=(_a,code,detail)=>soundErrors.push([code,detail?.filename??detail?.message]);
    const live=a=>{try{heap.bytes(a);return true;}catch{return false;}},pets=()=>heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).filter(a=>a&&isNativeBreedVtable(a.execution?.field0));
    async function commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);const name=inspectPetHeader(intent.bytes).name;assert.ok([pair.primaryPet.name,pair.companionName,...family.children.map(c=>c.name)].includes(name));const file=path.join(directory,'day'+day+'-'+path.win32.basename(intent.relativePath));writeFileSync(file,intent.bytes);const bytes=new Uint8Array(readFileSync(file));assert.deepEqual(bytes,intent.bytes);writes.set(intent.relativePath,bytes);if(name===pair.companionName)next={...family,bytes,savedAt:world.nextUnixTime()};}
    async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=16);await commitNativeWrite(step.value);const now=world.nextUnixTime();filesystem.mountFile({path:text(shell.field38)+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}return step.value;}
    const update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();let ticks=0;
    while(ticks<8&&live(mother)&&mother.execution.field4bd0!==-1){await finish(update.updateTask());ticks++;assert.deepEqual(heap.stackDiagnostics(),baseline);}assert.ok(ticks<8);
    const tokens=new Set(slots.map(c=>heap.token(c))),children=pets().filter(a=>tokens.has(heap.token(a.execution.field4b64)));assert.equal(children.length,day<4?slots.length:0);
    const raw=new Uint8Array(28),notices=[];while(messages.hostServices.peekMessageA(raw,null,0,0,1))notices.push(new DataView(raw.buffer).getUint32(4,true));const independent=notices.includes(0x864);assert.equal(independent,day===4);
    for(const saved of slots){assert.equal(saved.flag5bbb2,Number(day<4));assert.equal(saved.field5bbb4.flag31,saved.flag5bbb0,'original4d17d5 synchronizes ancestry sex');}
    const remaining=slots.map((_,i)=>info['field'+(0x5bc10+i*16).toString(16)]).filter(Boolean).length;assert.equal(remaining,day===4?0:slots.length);
    const rows=nativeLoadInfoRows(world.global66aa00),idOf=c=>rows[Array.from({length:world.global66aa04},(_,i)=>i).find(i=>heap.token(heap.readPointer(world.global66aa10,i*16+12))===heap.token(c))].field0&65535;
    const expected=slots.map(c=>({record:snapshot(world,c),id:idOf(c),guid:heap.bytes(c.field5bbb4,0x1c,16).slice()}));
    const motherLive=live(mother);for(const child of children)if(live(child))await finish(deletePet(world,child));if(live(mother))await finish(deletePet(world,mother));
    if(day<4){assert.ok(next);assert.deepEqual([...writes.keys()].sort(),[pair.primaryPet.name,pair.companionName].map(n=>'\\Adopted Petz\\'+n+'.pet').sort());verify(world,heap,filesystem,'\\Adopted Petz\\'+pair.companionName+'.pet',next.bytes,expected.map(x=>x.record));}
    else for(const child of expected){const filename='\\Adopted Petz\\'+child.record.name+'.pet',bytes=writes.get(filename);assert.ok(bytes,'independent child emits its own native file');assert.equal(inspectPetHeader(bytes).characterId,child.id);assert.deepEqual(bytes.subarray(0x320,0x330),child.guid);verify(world,heap,filesystem,filename,bytes,child.record);independentChildren.push({bytes,savedAt:world.nextUnixTime(),record:child.record});}
    for(const a of pets())if(a!==owners.actor&&live(a))await finish(deletePet(world,a));world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());assert.equal(nursery.nursery.diagnostics().outstandingLoads,0);assert.equal(nursery.box.diagnostics().outstandingLoads,0);assert.deepEqual(heap.stackDiagnostics(),baseline);
    summary={day,ages,restorationUpdates:ticks,independent,motherLive,remainingSlots:remaining,offspring:expected.map(x=>({name:x.record.name,sex:x.record.sex,age:x.record.age,dependent:x.record.dependent})),writes:[...writes].map(([path,bytes])=>({path,bytes:bytes.length})),soundErrors};context.diagnostic('natural family calendar evolution '+JSON.stringify(summary));return{commitNativeWrite,companionRetired:true,primaryRetired:!live(owners.actor)};
   }});
  }finally{messages?.dispose();assert.equal(jobs.size,0);}
  history.push(summary);if(day<4){assert.ok(next);family=next;}
 }
 assert.equal(history.at(-1).independent,true);assert.equal(independentChildren.length,initial.children.length);
 if(observe)for(const child of independentChildren)await observeIndependentNaturalOffspring(context,child,directory,pair,installStacks);
 return Object.assign(history,{independentChildren});
}

// Every source is the exact write emitted on day4 above. Case startup controls
// admission, and ordinary world updates control entrance and later behavior.
async function observeIndependentNaturalOffspring(context,saved,directory,pair,installStacks){
 const header=inspectPetHeader(saved.bytes),name=header.name;let outcome=null;
 await runSavedPetWorldOriginal(true,context,{...pair,tickCount:1,familyMode:2,companionName:name,companionBreed:header.breedName,companionDefinitionPath:header.definitionPath,companionSavedBytes:saved.bytes,companionSavedStat:{mtime:saved.savedAt,ctime:saved.savedAt},
  afterLiveTicks:async owners=>{
   const{world,heap,shell,filesystem,companionActor:child}=owners,info=child.execution.field4b64;
   installNativeReproductionFixturePlatform(context,owners);installStacks(world);
   assert.deepEqual(snapshot(world,info),saved.record);assert.equal(info.flag5bbb2,0);assert.equal(age(info),12);assert.equal(child.execution.field4902,-1);
   const soundErrors=[];world.reportSoundPlaybackError=(_actor,code,detail)=>soundErrors.push([code,detail?.filename??detail?.message]);
   let nowMs=saved.savedAt*1000;const now=()=>nowMs;Object.assign(world,createBrowserSystemTime({now}).hostServices,createBrowserCrtTime(heap,{now}).hostServices);world.getPettingGoalTime=()=>world.nextUnixTime();
   const written=[];let retired=null;
   async function commitNativeWrite(intent){
    assert.equal(intent.kind,'write');const after=inspectPetHeader(intent.bytes);assert.ok([pair.primaryPet.name,name].includes(after.name));assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);
    const destination=path.join(directory,'independent-'+name+'-'+path.win32.basename(intent.relativePath));writeFileSync(destination,intent.bytes);const bytes=new Uint8Array(readFileSync(destination));assert.deepEqual(bytes,intent.bytes);written.push(intent.relativePath);
    if(after.name===name){for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(after[key],header[key]);retired=bytes;}
   }
   async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12);await commitNativeWrite(step.value);const now=world.nextUnixTime();filesystem.mountFile({path:text(shell.field38)+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}return step.value;}
   const baseline=heap.stackDiagnostics(),update=createNativeWorldUpdate(shell,world),before=child.execution.field3e1c,entranceFlag=child.execution.flag4917,seen=new Map(),dispatch=world.dispatchWorldSpriteUpdateTask;let dispatches=0;
   world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,slot,...args){if(actor===child&&slot===8)dispatches++;return yield* dispatch.call(this,actor,receiver,slot,...args);};
   try{for(let tick=0;tick<200;tick++){nowMs+=100;await finish(update.updateTask());heap.bytes(child);assert.deepEqual(heap.stackDiagnostics(),baseline);assert.equal(child.execution.field4902,-1);assert.equal(info.flag5bbb2,0);const goal=child.execution.field3d50?.field14?.[0],key=goal?.field4+'/'+goal?.field44+':st'+child.execution.field3d04;seen.set(key,(seen.get(key)??0)+1);}}
   finally{world.dispatchWorldSpriteUpdateTask=dispatch;}
   const petUpdates=child.execution.field3e1c-before;assert.ok(dispatches>0);assert.equal(petUpdates,dispatches);
   const expected=snapshot(world,info),behavior={traits:nativePetzInfoTraits(info.field9b0.field0).map(t=>t.field4),relationships:serialized(world,'writeRelationships',info.field5bb7c)},finalEntranceFlag=child.execution.flag4917;
   await finish(deletePet(world,child));assert.throws(()=>heap.bytes(child),/freed/);assert.ok(retired);
   verify(world,heap,filesystem,'\\Adopted Petz\\'+name+'.pet',retired,expected,behavior);assert.deepEqual(heap.stackDiagnostics(),baseline);
   outcome={name,worldUpdates:200,petUpdates,dispatches,age:expected.age,dependent:expected.dependent,entranceFlag,finalEntranceFlag,frequencies:[...seen],retirementBytes:retired.length,written,soundErrors};context.diagnostic('independent natural offspring '+JSON.stringify(outcome));return{commitNativeWrite,companionRetired:true};
  }});
 assert.ok(outcome,'fresh independent offspring admission and ordinary session completed');
}
