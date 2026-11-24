import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';

// Original-bug fix (original-game/bug-fixes.md "A litter that becomes due in the room goes to
// an empty Nursery"). 4d1270 (4d12e6..4d1333) asks for the Nursery, sets +4bd0=1
// and returns; DoDrawFrame 4f3550 runs RunTransitions before the next update, so
// the Nursery restore 100023c0 sees the mother before 4d1390 delivers. The test
// female cat mother and test male cat father (pinned fixture pets) are restored
// with the generated pregnancy. In the room case both stay out in the Family Room
// for 40 updates before the pregnancy falls due; in the Door case the mother has
// just come out of the Case, and her second update inside Sprite_Door (5bace4,
// Host::RunUpdate 4c0c20) delivers before the scene change, as in the original.
const productionStackNames=[...readFileSync(new URL('../../web/petz/browser-native-application.js',import.meta.url),'utf8').matchAll(/for\(const name of \[([^\]]*)\]\)world\['getNative'\+name\+'StackBytes'\]/g)].flatMap(m=>m[1].match(/'([^']+)'/g).map(x=>x.slice(1,-1)));
let resources=null;
function nurseryResources(){
 if(resources)return resources;
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
 return resources=JSON.parse(result.stdout);
}
async function observe(context,roomUpdates){let messages,outcome=null;const jobs=new Map();try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,parentCompletion)=>{
 const{world,heap,shell,area,filesystem,companionActor:mother,actor:father}=owners,info=mother.execution.field4b64;
 const nursery=await installOriginalNurseryFixture({...owners,source:nurseryResources(),assert});
 for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 for(const name of productionStackNames)world['getNative'+name+'StackBytes']??=(...args)=>new Uint8Array(args.at(-1)).fill(0xa5);
 world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
 // As production: XSoundPlay's caught Exceptf failures are diagnostics, not stops.
 world.reportSoundPlaybackError=()=>{};
 const dueMs=(pregnancy.conceptionTime+172801)*1000;let nowMs=roomUpdates?(pregnancy.conceptionTime+1000)*1000:dueMs;
 Object.assign(world,createBrowserSystemTime({now:()=>nowMs}).hostServices,createBrowserCrtTime(heap,{now:()=>nowMs}).hostServices);
 world.getPettingGoalTime=()=>world.nextUnixTime();
 async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await parentCompletion.commitNativeWrite(step.value);const t=Math.floor(nowMs/1000);filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:t,ctime:t}});step=task.next(true);}return step.value;}
 const update=createNativeWorldUpdate(shell,world),manager=world.global66a810,live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
 const members=scene=>heap.pointerWords(scene.field110).slice(0,scene.field114);
 const children=()=>Array.from({length:pregnancy.offspringCount},(_,i)=>info['field'+(0x5bc10+i*16).toString(16)]).filter(p=>p!==null&&p!==0);
 for(let i=0;i<roomUpdates;i++){await finish(update.updateTask());nowMs+=50;}
 if(roomUpdates){
  assert.deepEqual([manager.field4.fieldc===area,members(area).includes(mother),members(area).includes(father),mother.execution.field4bd0],[true,true,true,0],'both cats are out in the Family Room, pregnancy not yet due');
  nowMs=dueMs;
 }
 const trace=[];
 for(let i=0;i<4&&live(mother);i++){
  await finish(update.updateTask());
  if(!live(mother)){trace.push({update:i,nursery:manager.field4.fieldc===nursery.room,putAway:true});break;}
  trace.push({update:i,nursery:manager.field4.fieldc===nursery.room,phase:mother.execution.field4bd0,children:children().length,pregnant:info.field5bb90!==null&&info.field5bb90!==0,inNursery:members(nursery.room).includes(mother)});
 }
 context.diagnostic(JSON.stringify(trace));
 // The original condition puts the pending mother away (see the room case's assertion).
 if(!live(mother)){outcome={trace,motherPutAway:true};world.assignWorldSceneReference(manager.field14,area);await finish(update.transitionOrPauseTask());return{commitNativeWrite:parentCompletion.commitNativeWrite,companionRetired:true,primaryRetired:true};}
 const newborns=children().map(childInfo=>heap.pointerWords(manager.field4c).slice(0,manager.field50).find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo)));
 // Newborns made in the Nursery walk in through its Sprite_Door host (5bace4), as admitted pets do.
 const inNursery=()=>newborns.filter(a=>a&&castNativeStartupArea(a.execution.field3b64,world)===nursery.room).length;
 let emerged=0;while(emerged<100&&newborns.some(a=>a&&!members(nursery.room).includes(a))){await finish(update.updateTask());emerged++;}
 outcome={trace,offspring:pregnancy.offspringCount,newborns:newborns.filter(Boolean).length,newbornsInNursery:inNursery(),emergeUpdates:emerged,newbornsMembers:newborns.filter(a=>a&&members(nursery.room).includes(a)).length};
 context.diagnostic(JSON.stringify({...outcome,trace:undefined}));
 for(const child of newborns)if(child&&live(child))await finish(createNativePetDestruction(world).deletePetTask(child,1));
 world.assignWorldSceneReference(manager.field14,area);await finish(update.transitionOrPauseTask());
 return{commitNativeWrite:parentCompletion.commitNativeWrite,companionRetired:!live(mother),primaryRetired:true};
},{createWindowHandle:({world,heap})=>{
 messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});
 Object.assign(world,messages.hostServices);return messages.createWindow(()=>{});
 }});
}finally{messages?.dispose();}return outcome;}

test('a litter that falls due while both cats are out in the Family Room is born in the Nursery',async context=>{
 const outcome=await observe(context,40);if(!outcome)return;
 assert.ok(!outcome.motherPutAway,'the Nursery receives the mother instead of putting her away: '+JSON.stringify(outcome.trace));
 // Update 0: 4d1270 asks for the Nursery (+4bd0=1); update 1: the scene change keeps the
 // pending mother; update 2: her first Nursery update delivers through 4d1390.
 assert.deepEqual(outcome.trace.slice(0,3).map(({nursery,phase,children,pregnant,inNursery})=>({nursery,phase,children,pregnant,inNursery})),[
  {nursery:false,phase:1,children:0,pregnant:true,inNursery:false},
  {nursery:true,phase:1,children:0,pregnant:true,inNursery:true},
  {nursery:true,phase:-1,children:outcome.offspring,pregnant:false,inNursery:true}]);
 assert.equal(outcome.newborns,outcome.offspring);assert.equal(outcome.newbornsInNursery,outcome.offspring);assert.equal(outcome.newbornsMembers,outcome.offspring,"the newborns come out into the Nursery");
});

test('a due mother just taken out of the Case still delivers before the Nursery entry (Door path unchanged)',async context=>{
 const outcome=await observe(context,0);if(!outcome)return;
 assert.ok(!outcome.motherPutAway,JSON.stringify(outcome.trace));
 assert.deepEqual(outcome.trace.slice(0,2).map(({nursery,phase,children,pregnant,inNursery})=>({nursery,phase,children,pregnant,inNursery})),[
  {nursery:false,phase:-1,children:outcome.offspring,pregnant:false,inNursery:false},
  {nursery:true,phase:-1,children:outcome.offspring,pregnant:false,inNursery:true}]);
 assert.equal(outcome.newborns,outcome.offspring);assert.equal(outcome.newbornsInNursery,outcome.offspring);assert.equal(outcome.newbornsMembers,outcome.offspring,"the newborns come out into the Nursery");
});
