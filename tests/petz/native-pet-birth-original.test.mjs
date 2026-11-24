import {createBrowserMessagePlatform} from '../../web/petz/browser-message-platform.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {installNativeReproductionFixturePlatform} from './native-pet-conception-fixture.js';
// The parents are the test cat pair: their files are the only ones written while the newborns are in the mother's.
const FATHER_FILE=`\\Adopted Petz\\${BUILT_PETS.maleCat.name}.pet`,MOTHER_FILE=`\\Adopted Petz\\${BUILT_PETS.femaleCat.name}.pet`;
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {installOriginalNurseryFixture} from './native-nursery-fixture.js';
import {createBrowserSystemTime,createBrowserCrtTime} from '../../web/shared/browser-system-time.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {createNativePetDestruction} from '../../web/petz/native-pet-destruction.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {inspectPetAppearance} from '../../../Petz5OnlineEditor/web/pet-save.js';

// Advance only platform time after restoring a real generated pregnancy.
// World traversal, Nursery selection, child construction and saves use defaults.
test('original saved pregnancy delivers children through native world updates and Nursery',async context=>{let messages,family=null,resources=null;const jobs=new Map();try{await runNativeOriginalPregnancyReload(context,async(owners,pregnancy,parentCompletion)=>{
 const{world,heap,shell,area,filesystem,petRegistry,companionActor:mother}=owners,info=mother.execution.field4b64;
 const ansi=value=>{const bytes=value instanceof Uint8Array?value:heap.bytes(value);return String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));};
 const result=spawnSync(process.env.PETZ_TEST_PYTHON??(process.platform==='win32'?'.venv/Scripts/python.exe':'.venv/bin/python'),['-c',`import json
from server.petz.import_assets import load_project_assets
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet,native_enchanted_box_file_sources
a=load_project_assets();print(json.dumps(dict(nursery=native_nursery_resource_packet(a),box=native_enchanted_box_resource_packet(a),boxFiles=native_enchanted_box_file_sources(a))))`],{encoding:'utf8',maxBuffer:64*1024*1024});assert.equal(result.status,0,result.stderr);
 resources=JSON.parse(result.stdout);const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});
 for(const breed of['B+W Shorthair.cat','Siamese.cat']){const module=world.loadLibraryA('C:\\Petz5\\Resource\\Catz\\'+breed);assert.ok(module,'Nursery installation retains original breed module dispatch');world.freeLibrary(module);}
 for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=n=>new Uint8Array(n).fill(0xa5);
 world.fopen=filesystem.hostServices.fopen;world.fclose=filesystem.hostServices.fclose;
 context.diagnostic('Before clock advance: maternal phase '+mother.execution.field4bd0+', conception time '+pregnancy.conceptionTime+', platform time '+world.getPettingGoalTime(mother));
 const nowSeconds=pregnancy.conceptionTime+172801;
 Object.assign(world,createBrowserSystemTime({now:()=>nowSeconds*1000}).hostServices,createBrowserCrtTime(heap,{now:()=>nowSeconds*1000}).hostServices);
 world.getPettingGoalTime=()=>world.nextUnixTime();
 assert.equal(info.field5bb98,pregnancy.conceptionTime);assert.ok(Math.trunc((world.getPettingGoalTime()-info.field5bb98)*1.1574074074074073e-5)>=2);
 // Newborns keep PetzInfo.flag5bbb2: 4d0220 and save-all 4da0f0 write no
 // separate file. The mother's PetzInfo writer embeds them (5bc10 children).
 const descendants=[],written=[];
 async function commitNativeWrite(intent){
  assert.equal(intent.kind,'write');assert.ok([FATHER_FILE,MOTHER_FILE].includes(intent.relativePath),'only parents are written while newborns remain in maternal care');written.push(intent.relativePath);
  if(intent.relativePath===MOTHER_FILE&&descendants.length){assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);family={bytes:intent.bytes.slice(),savedAt:nowSeconds,children:descendants.map(row=>({...row,guid:row.guid.slice()}))};}
  return parentCompletion.commitNativeWrite(intent);
 }
 async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:nowSeconds,ctime:nowSeconds}});step=task.next(true);}return step.value;}
 const update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();let ticks=0;
 try{while(ticks<20&&((info.field5bb90!==null&&info.field5bb90!==0)||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;assert.deepEqual(heap.stackDiagnostics(),baseline);}}
 catch(error){context.diagnostic('Birth boundary after '+ticks+' completed updates; maternal lifecycle phase '+mother.execution.field4bd0);throw error;}
 const unborn=[0,1,2,3].map(i=>info['field'+(0x5bba0+i*4).toString(16)]);
 assert.ok(ticks<20,'native birth must finish within the bounded update window');
 // Leak correction after 4d1270: copied pregnancy owners are retired, not abandoned.
 assert.deepEqual(unborn,[null,null,null,null]);assert.equal(info.field5bb94,null);assert.ok(info.field5bb90===null||info.field5bb90===0);assert.equal(world.global66a810.field4.fieldc,nursery.room);
 // Nursery pet transfer departs (virtual 0x6c) pets without children or newborn status.
 assert.throws(()=>heap.bytes(owners.actor),/freed/);assert.deepEqual(written,[FATHER_FILE]);
 const noticeBytes=new Uint8Array(28),notices=[];while(messages.hostServices.peekMessageA(noticeBytes,null,0,0,1))notices.push(new DataView(noticeBytes.buffer).getUint32(4,true));assert.ok(notices.includes(0x863),'birth notification is posted to the actual owned message window');
 const children=[];for(let i=0;i<pregnancy.offspringCount;i++){
  const childInfo=info['field'+(0x5bc10+i*16).toString(16)];assert.ok(childInfo);
  const child=heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).find(a=>a&&isNativeBreedVtable(a.execution?.field0)&&heap.token(a.execution.field4b64)===heap.token(childInfo));assert.ok(child);assert.equal(child.execution.field4902,mother.execution.field3694);assert.equal(childInfo.flag5bbb2,1);children.push(child);
 }
 const names=petRegistry.descriptorRows().map(row=>ansi(row.field2));
 for(const child of children){const ancestry=child.execution.field4b64.field5bbb4,name=ansi(ancestry.field8);assert.ok(names.includes(name),'child descriptor is appended to the native pet registry');descendants.push({name,guid:new Uint8Array(heap.bytes(ancestry,0x1c,16))});}
 assert.equal(new Set(descendants.map(row=>row.name)).size,pregnancy.offspringCount);
 // 4d0220's prelude deletes the pet named by field4902: retiring the first
 // newborn retires and saves its mother; the second finds no live mother.
 const motherId=mother.execution.field3694;for(const child of children)assert.equal(child.execution.flag3b68,1);
 await finish(createNativePetDestruction(world).deletePetTask(children[0],1));assert.throws(()=>heap.bytes(children[0]),/freed/);assert.throws(()=>heap.bytes(mother),/freed/);assert.ok(family,'mother retirement writes the delivered litter through her PetzInfo');
 assert.ok(!heap.pointerWords(world.global66a85c).slice(0,world.global66a860).some(a=>a&&(a.execution??a).field3694===motherId));
 await finish(createNativePetDestruction(world).deletePetTask(children[1],1));assert.throws(()=>heap.bytes(children[1]),/freed/);
 world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());assert.equal(world.global66a810.field4.fieldc,area);assert.equal(nursery.room.fieldc6c,null);assert.equal(nursery.room.fieldc70,null);assert.equal(nursery.nursery.diagnostics().outstandingLoads,0);assert.equal(nursery.box.diagnostics().outstandingLoads,0);
 context.diagnostic(JSON.stringify({birthUpdates:ticks,children:descendants.map(row=>row.name),scope:'actual saved pregnancy; platform time advanced; no biological field overrides'}));return{commitNativeWrite,companionRetired:true,primaryRetired:true};
},{createWindowHandle:({world,heap})=>{
 messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});
 Object.assign(world,messages.hostServices);return messages.createWindow(()=>assert.fail('Birth notification dialog is outside this fixture; posted messages are inspected through PeekMessage.'));
 }});
 assert.ok(family,'mother retirement writes the delivered litter through her PetzInfo');context.diagnostic('Family save: '+family.bytes.length+' bytes with '+family.children.map(row=>row.name).join(', '));
 await restoreOriginalFamily(context,family,resources);
}finally{messages?.dispose();assert.equal(jobs.size,0);}});

// A fresh catalog reads the family file: 4dbd3a reads the embedded children,
// 4d96ac registers their rows, and the mother's first update restores them
// in the Nursery through 4d1590. Only resources and stack providers are installed.
async function restoreOriginalFamily(context,family,resources){let messages=null;const jobs=new Map(),written=[];try{
 await runSavedPetWorldOriginal(true,context,{tickCount:1,familyMode:2,companionName:BUILT_PETS.femaleCat.name,companionSavedBytes:family.bytes,companionSavedStat:{mtime:family.savedAt,ctime:family.savedAt},
  createWindowHandle:({world,heap})=>{messages=createBrowserMessagePlatform(heap,{now:()=>123,getCursorPosition:()=>({x:0,y:0}),schedule:(fn,ms)=>{const id={};jobs.set(id,{fn,ms});return id;},cancel:id=>jobs.delete(id)});Object.assign(world,messages.hostServices);return messages.createWindow(()=>assert.fail('No dialog is expected during family restoration.'));},
  afterLiveTicks:async owners=>{
   const{world,heap,shell,area,filesystem,petRegistry,companionActor:mother,companionHeader}=owners,info=mother.execution.field4b64,n=family.children.length;
   const text=v=>{const b=v instanceof Uint8Array?v:heap.bytes(v);return String.fromCharCode(...b.subarray(0,b.indexOf(0)));},slot=i=>info['field'+(0x5bc10+i*16).toString(16)];
   const rows=petRegistry.descriptorRows(),infos=petRegistry.infoRows();
   assert.equal(info.field5bb8c,n);assert.ok(info.field5bb90===null||info.field5bb90===0,'family file carries no pregnancy');
   const childInfos=family.children.map((expected,i)=>{const index=rows.findIndex(row=>text(row.field2)===expected.name);assert.ok(index>=0,expected.name+' is registered from the mother file');
    const row=rows[index],childInfo=infos[index].fieldc;assert.equal(heap.token(childInfo),heap.token(slot(i)),'registry row shares the mother-owned child PetzInfo');assert.equal(childInfo.flag5bbb2,1);assert.equal(text(childInfo.field5bbb4.field8),expected.name);
    assert.deepEqual(Array.from(row.field320.slice(0,16)),Array.from(heap.bytes(childInfo.field5bbb4,0x1c,16)));assert.match(text(row.field202),/^\\Resource\\Catz\\[^\\]+\.cat$/);assert.equal(row.field310,companionHeader.field310);return childInfo;});
   const guids=childInfos.map(c=>Array.from(heap.bytes(c.field5bbb4,0x1c,16)).join());assert.equal(new Set(guids).size,n,'registry identity keeps distinct offspring GUIDs');
   const pets=()=>heap.pointerWords(world.global66a810.field4c).slice(0,world.global66a810.field50).filter(a=>a&&isNativeBreedVtable(a.execution?.field0));
   assert.ok(!pets().some(a=>childInfos.some(c=>heap.token(c)===heap.token(a.execution.field4b64))),'Case admission does not admit offspring');
   installNativeReproductionFixturePlatform(context,owners);const nursery=await installOriginalNurseryFixture({...owners,source:resources,assert});
   for(const name of['PetChildFactory','PetChildRestoration','PetDelivery','PetUpdate'])world['getNative'+name+'StackBytes']??=(_actor,size)=>new Uint8Array(size).fill(0xa5);
   for(const name of['PetSavePreparation','PetRegistryIdentity','PetHistorySnapshot'])world['getNative'+name+'StackBytes']??=size=>new Uint8Array(size).fill(0xa5);
   async function commitNativeWrite(intent){assert.equal(intent.kind,'write');assert.ok([FATHER_FILE,MOTHER_FILE].includes(intent.relativePath),'restored newborns write no separate file');assert.equal(inspectPetAppearance(intent.bytes).payloadChecksumVerified,true);written.push(intent.relativePath);}
   async function finish(task){let step=task.next(),count=0;while(!step.done){assert.ok(++count<=12,'bounded native writes per operation');await commitNativeWrite(step.value);const now=world.nextUnixTime();filesystem.mountFile({path:'C:\\Petz5'+step.value.relativePath,bytes:step.value.bytes,stat:{mtime:now,ctime:now}});step=task.next(true);}return step.value;}
   const update=createNativeWorldUpdate(shell,world),baseline=heap.stackDiagnostics();let ticks=0;
   try{while(ticks<8&&(mother.execution.field4bd0!==-1||world.global66a810.field4.fieldc!==nursery.room)){await finish(update.updateTask());ticks++;assert.deepEqual(heap.stackDiagnostics(),baseline);}}
   catch(error){context.diagnostic('Family restoration boundary after '+ticks+' updates; maternal phase '+mother.execution.field4bd0);throw error;}
   assert.ok(ticks<8,'saved children restore within the bounded update window');assert.equal(world.global66a810.field4.fieldc,nursery.room);assert.throws(()=>heap.bytes(owners.actor),/freed/);assert.deepEqual(written,[FATHER_FILE]);
   const children=childInfos.map(childInfo=>{const child=pets().find(a=>heap.token(a.execution.field4b64)===heap.token(childInfo));assert.ok(child,'child actor is restored from the family file');
    assert.equal(child.execution.field4902&65535,mother.execution.field3694&65535);assert.equal(childInfo.flag5bbb2,1);assert.equal(child.execution.flag4917,1);assert.ok(nativePetzInfoTraits(childInfo.field9b0.field0)[8].field4<12,'dependent newborn branch');return child;});
   const noticeBytes=new Uint8Array(28),notices=[];while(messages.hostServices.peekMessageA(noticeBytes,null,0,0,1))notices.push(new DataView(noticeBytes.buffer).getUint32(4,true));assert.ok(!notices.includes(0x864),'no independence notice for dependent newborns');
   const freed=p=>{try{heap.bytes(p);return false;}catch{return true;}},destruction=createNativePetDestruction(world);
   await finish(destruction.deletePetTask(children[0],1));assert.ok(freed(children[0]));if(!freed(mother))await finish(destruction.deletePetTask(mother,1));assert.ok(freed(mother));assert.ok(written.includes(MOTHER_FILE));
   for(const child of children.slice(1)){await finish(destruction.deletePetTask(child,1));assert.ok(freed(child));}
   world.assignWorldSceneReference(world.global66a810.field14,area);await finish(update.transitionOrPauseTask());assert.equal(world.global66a810.field4.fieldc,area);assert.equal(nursery.nursery.diagnostics().outstandingLoads,0);assert.equal(nursery.box.diagnostics().outstandingLoads,0);
   context.diagnostic(JSON.stringify({restorationUpdates:ticks,restored:family.children.map(row=>row.name),writes:written,scope:'fresh catalog from native family save; no field overrides'}));
   return{commitNativeWrite,companionRetired:true,primaryRetired:true};
  }});
}finally{messages?.dispose();assert.equal(jobs.size,0);}}
