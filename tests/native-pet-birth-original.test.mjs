import {createBrowserMessagePlatform} from '../web/browser-message-platform.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../web/browser-system-time.js';
import {createNativeWorldUpdate} from '../web/native-world-update.js';
import {createNativePetDestruction} from '../web/native-pet-destruction.js';
import {inspectPetState,inspectPetAppearance} from '../../Petz5OnlineEditor/web/pet-save.js';

// Advance only platform time after restoring a real generated pregnancy.
// World traversal, Nursery selection, child construction and saves use defaults.
test('original saved pregnancy delivers children through native world updates and Nursery',async context=>{let messages;const jobs=new Map();try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,parentCompletion)=>{
 const{world,heap,shell,area,filesystem,companionActor:mother}=owners,info=mother.execution.field4b64;
 const result=spawnSync('.venv/Scripts/python.exe',['-c',`import json
from petz.import_assets import load_project_assets
from petz.native_nursery_resources import native_nursery_resource_packet
from petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
 const nursery=await installOriginalNurseryFixture({...owners,source:JSON.parse(result.stdout),assert});
 for(const breed of['B+W Shorthair.cat','Siamese.cat']){const module=world.loadLibraryA('C:\\Petz5\\Resource\\Catz\\'+breed);assert.ok(module,'Nursery installation retains original breed module dispatch');world.freeLibrary(module);}
 for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 for(const name of['PetSavePreparation','PetRegistryIdentity'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
 context.diagnostic('Before clock advance: maternal phase '+mother.execution.field4bd0+', conception time '+pregnancy.conceptionTime+', platform time '+world.getPettingGoalTime(mother));
 const nowSeconds=pregnancy.conceptionTime+172801;
 Object.assign(world,createBrowserSystemTime({now:()=>nowSeconds*1000}).hostServices,createBrowserCrtTime(heap,{now:()=>nowSeconds*1000}).hostServices);
 world.getPettingGoalTime=()=>world.nextUnixTime();
 assert.equal(info.field5bb98,pregnancy.conceptionTime);assert.ok(Math.trunc((world.getPettingGoalTime()-info.field5bb98)*1.1574074074074073e-5)>=2);
 const savedChildren=[];
 async function commitNativeWrite(intent){
  assert.equal(intent.kind,'write');assert.match(intent.relativePath,/^\\Adopted Petz\\[^\\]+\.pet$/);
  if(/^\\Adopted Petz\\(?:Pouncer|Jeep)\.pet$/.test(intent.relativePath))return parentCompletion.commitNativeWrite(intent);
  const parsed=inspectPetState(intent.bytes);assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);
  const directory=await mkdtemp(path.join(tmpdir(),'petz-original-child-'));
  try{const file=path.join(directory,path.win32.basename(intent.relativePath));await writeFile(file,intent.bytes,{flag:'wx'});assert.deepEqual(new Uint8Array(await readFile(file)),intent.bytes);savedChildren.push({name:parsed.name,bytes:intent.bytes.length});}
  finally{assert.equal(path.dirname(directory),path.resolve(tmpdir()));await rm(directory,{recursive:true,force:true});}
 }
 async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:nowSeconds,ctime:nowSeconds}});step=task.next(true);}return step.value;}
 const update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();let ticks=0;
 try{while(ticks<20&&((info.field5bb90!==null&&info.field5bb90!==0)||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;assert.deepEqual(heap.stackDiagnostics(),baseline);}}
 catch(error){context.diagnostic('Birth boundary after '+ticks+' completed updates; maternal lifecycle phase '+mother.execution.field4bd0);throw error;}
 assert.ok(ticks<20,'native birth must finish within the bounded update window');assert.ok(info.field5bb90===null||info.field5bb90===0);assert.equal(world.global66a810.field4.fieldc,nursery.room);
 const noticeBytes=new Uint8Array(28),notices=[];while(messages.hostServices.peekMessageA(noticeBytes,null,0,0,1))notices.push(new DataView(noticeBytes.buffer).getUint32(4,true));assert.ok(notices.includes(0x863),'birth notification is posted to the actual owned message window');
 const children=[];for(let i=0;i<pregnancy.offspringCount;i++){
  const childInfo=info['field'+(0x5bc10+i*16).toString(16)];assert.ok(childInfo);
  const child=heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).find(a=>a?.execution?.field4b64&&heap.token(a.execution.field4b64)===heap.token(childInfo));assert.ok(child);assert.equal(child.execution.field4902,mother.execution.field3694);assert.equal(childInfo.flag5bbb2,1);children.push(child);
 }
 for(const child of children){await finish(createNativePetDestruction(world).deletePetTask(child,1));assert.throws(()=>heap.bytes(child),/freed/);}
 assert.equal(new Set(savedChildren.map(row=>row.name)).size,pregnancy.offspringCount);
 world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());assert.equal(world.global66a810.field4.fieldc,area);assert.equal(nursery.room.fieldc6c,null);assert.equal(nursery.room.fieldc70,null);assert.equal(nursery.nursery.diagnostics().outstandingLoads,0);assert.equal(nursery.box.diagnostics().outstandingLoads,0);
 context.diagnostic(JSON.stringify({birthUpdates:ticks,children:savedChildren,scope:'actual saved pregnancy; platform time advanced; no biological field overrides'}));return{commitNativeWrite};
},{createWindowHandle:({world,heap})=>{
 messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});
 Object.assign(world,messages.hostServices);return messages.createWindow(()=>assert.fail('Birth notification dialog is outside this fixture; posted messages are inspected through PeekMessage.'));
 }});}finally{messages?.dispose();assert.equal(jobs.size,0);}});
