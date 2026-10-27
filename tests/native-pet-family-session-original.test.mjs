import {createBrowserMessagePlatform} from '../web/browser-message-platform.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativePetDestruction} from '../web/native-pet-destruction.js';
import {isNativeBreedVtable} from '../web/native-breed-startup-values.js';
import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
import {nativePetzInfoTraits} from '../web/native-petz-info-storage.js';

// Observation of a family session: the generated pregnancy (test female cat
// mother) is restored, delivered through ordinary updates, and the mother and
// newborn kittens then keep running ordinary world updates while only platform
// time advances. No goal, plan, state or trait is assigned. The run stops at the
// window end or the first unrecovered native dependency.
const launches=Number(process.env.PETZ_FAMILY_LAUNCHES??6);
const updates=Number(process.env.PETZ_FAMILY_UPDATES??4000),stepMs=Number(process.env.PETZ_FAMILY_STEP_MS??100);
const productionStackNames=[...readFileSync(new URL('../web/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
test('family session: mother and newborns run ordinary updates after native birth',async context=>{let messages,outcome=null,family=null,resources=null;const jobs=new Map();try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,parentCompletion)=>{
 const{world,heap,shell,area,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64;
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from petz.import_assets import load_project_assets
from petz.native_nursery_resources import native_nursery_resource_packet
from petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
 resources=JSON.parse(result.stdout);const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});
 for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 for(const name of['invokeUnknownNativeSSBringPropOwnerVirtual','invokeUnknownNativePetLocomotionVirtual'])world[name]??=(_a,t,slot)=>{throw Error(`${name} reached slot 0x${slot.toString(16)} on table 0x${(t?.address??0).toString(16)}`);};
 world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
 // As production: XSoundPlay's caught Exceptf failures are diagnostics, not stops
 // (the Nursery's ambient id 240 names a Beach wave that Nursery.env does not ship).
 const soundErrors=new Map();world.reportSoundPlaybackError=(_actor,code,detail)=>{const k=code+':'+(detail?.filename??detail?.message??'');soundErrors.set(k,(soundErrors.get(k)??0)+1);};
 let nowMs=(pregnancy.conceptionTime+172801)*1000;
 Object.assign(world,createBrowserSystemTime({now:()=>nowMs}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMs}).hostServices);
 world.getPettingGoalTime=()=>world.nextUnixTime();
 const written=[];
 async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');written.push(step.value.relativePath);if(/Jeep\.pet$/.test(step.value.relativePath))family={bytes:step.value.bytes.slice(),savedAt:Math.floor(nowMs/1000)};await parentCompletion.commitNativeWrite(step.value);const t=Math.floor(nowMs/1000);filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
 const update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();let ticks=0,failure=null;
 // Birth exactly as the birth observation: ordinary updates until delivery and Nursery entry.
 while(ticks<20&&((info.field5bb90!==null&&info.field5bb90!==0)||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;}
 assert.ok(ticks<20,'native birth finishes before the family window');
 const children=[];for(let i=0;i<pregnancy.offspringCount;i++){const childInfo=info['field'+(0x5bc10+i*16).toString(16)];const child=heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo));assert.ok(child,'newborn is a live actor');children.push(child);}
 const live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
 const label=a=>{if(!live(a))return 'retired';const s=a.execution,g=s.field3d50?.field14?.[0];return `${g?g.field4+'/'+g.field44:'-'}:st${s.field3d04}`;};
 const pets=[['mother',mother],...children.map((c,i)=>['newborn'+i,c])],seen=new Map(),trace=[];let familyTicks=0;
 try{for(;familyTicks<updates;familyTicks++){
  await finish(update.updateTask());nowMs+=stepMs;
  for(const[who,a]of pets){const k=who+':'+label(a);seen.set(k,(seen.get(k)??0)+1);}
  if(familyTicks%500===0)trace.push(`${familyTicks}:${pets.map(([w,a])=>label(a)).join(',')}`);
  if(!pets.every(([,a])=>live(a)))break;
  assert.deepEqual(heap.stackDiagnostics(),baseline);
 }}catch(error){failure=error;}
 outcome={birthUpdates:ticks,familyTicks,offspring:children.length,written,soundErrors:[...soundErrors],failure:failure?String(failure.message).slice(0,300):null};
 context.diagnostic(JSON.stringify(outcome));context.diagnostic('trace '+trace.join(' '));
 context.diagnostic('frequencies '+JSON.stringify([...seen].sort((a,b)=>b[1]-a[1]).slice(0,40)));
 if(failure)context.diagnostic(failure.stack.split('\n').slice(0,30).join(' | '));
 for(const child of children)if(live(child))await finish(createNativePetDestruction(world).deletePetTask(child,1));
 world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());
 return{commitNativeWrite:parentCompletion.commitNativeWrite,companionRetired:!live(mother),primaryRetired:true};
},{createWindowHandle:({world,heap})=>{
 messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});
 Object.assign(world,messages.hostServices);return messages.createWindow(()=>{});
 }});
}finally{messages?.dispose();}
 assert.equal(outcome?.failure,null,'no native boundary is reached during the family window');
 // Later launches: each new-day launch ages every registry row (+3 while 12 or less,
 // then +6; 4d93d0 normalization), and the mother's first updates run 4d1590,
 // whose age>=12 branch makes a child independent and posts 0x864.
 assert.ok(family,'the mother save carries the litter');const history=[];
 for(let day=1;day<=launches;day++){const next=await relaunchFamily(context,family,resources,day);history.push(next.summary);if(next.summary.independent||!next.family)break;family=next.family;}
 context.diagnostic('launches '+JSON.stringify(history));
 if(launches>=4){assert.deepEqual(history.map(h=>h.ages),[[3,3],[6,6],[9,9],[12,12]]);assert.ok(history.slice(0,3).every(h=>!h.independent&&h.remainingSlots===2));const last=history[3];assert.ok(last.independent,'age-12 children post 0x864');assert.equal(last.remainingSlots,0);assert.equal(last.motherLive,false);}
});

async function relaunchFamily(context,family,resources,day){let messages=null,summary=null,next=null;const jobs=new Map(),written=[];try{
 const current=(family.savedAt+86400)*1000;
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,companionName:'Jeep',companionSavedBytes:family.bytes,companionSavedStat:{mtime:family.savedAt,ctime:family.savedAt},launchDay:{currentMilliseconds:current,previousMilliseconds:family.savedAt*1000},
  createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>{});},
  afterLiveTicks:async owners=>{
   const{world,heap,shell,area,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64,n=info.field5bb8c;
   const slots=[...Array(n)].map((_,i)=>info['field'+(0x5bc10+i*16).toString(16)]),age=c=>nativePetzInfoTraits(c.field9b0.field0)[8].field4,ages=slots.map(c=>c?age(c):null);
   installNativeReproductionFixturePlatform(context,owners);const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});
   for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,size)=>new Uint8Array(size).fill(0xa5);
   for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=size=>new Uint8Array(size).fill(0xa5);
   for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
   world.reportSoundPlaybackError=()=>{};
   let saved=null;
   async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');written.push(step.value.relativePath);const now=world.nextUnixTime();if(/Jeep\.pet$/.test(step.value.relativePath))saved={bytes:step.value.bytes.slice(),savedAt:now};filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}return step.value;}
   const update=createNativeWorldUpdate(shell,world);let ticks=0;
   const live=a=>{try{heap.bytes(a);return true;}catch{return false;}},destruction=createNativePetDestruction(world);
   while(ticks<8&&live(mother)&&(mother.execution.field4bd0!==-1||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;}
   const pets=()=>heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).filter(a=>a&&isNativeBreedVtable(a.execution?.field0));
   const children=pets().filter(a=>a!==mother&&a!==owners.actor);
   const noticeBytes=new Uint8Array(28),notices=[];while(messages.hostServices.peekMessageA(noticeBytes,null,0,0,1))notices.push(new DataView(noticeBytes.buffer).getUint32(4,true));
   const after=live(mother)?[...Array(n)].map((_,i)=>info['field'+(0x5bc10+i*16).toString(16)]):[];
   summary={day,ages,restorationUpdates:ticks,motherLive:live(mother),children:children.map(a=>({name:(b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))))(heap.bytes(a.execution.field4b64.field5bbb4.field8)),info:heap.token(a.execution.field4b64),actor:heap.token(a),newborn:a.execution.flag4917,mother:a.execution.field4902&65535,age:age(a.execution.field4b64)})),remainingSlots:after.filter(c=>c!==null&&c!==0).length,independent:notices.includes(0x864),notices:notices.map(x=>'0x'+x.toString(16)),written:[...written]};
   for(const child of children)if(live(child))await finish(destruction.deletePetTask(child,1));if(live(mother))await finish(destruction.deletePetTask(mother,1));
   for(const a of pets())if(a!==owners.actor&&live(a))await finish(destruction.deletePetTask(a,1));
   world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());
   summary.writes=written;next=saved;
   context.diagnostic('launch world '+JSON.stringify(summary));
   return{commitNativeWrite:async()=>{},companionRetired:true,primaryRetired:!live(owners.actor)};
  }});
}finally{messages?.dispose();}
 return{summary,family:next};}
