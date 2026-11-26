import {createNativeApplicationUpdate} from '/petz/native-application-update.js';
import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
import {createNativePetSaveDeserialization} from '/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '/petz/native-petz-info-destruction.js';
import {createNativePetSaveWriting} from '/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '/petz/native-pet-save-output.js';
import {createNativeLivePetSave} from '/petz/native-live-pet-save.js';
import {TEST_PETS} from './test-pets.js';
// The check's cat is the test male cat built for the run, found by its name (Pet +3696) and its file <name>.pet: a
// built pet's ID is the one its adoption gave it.
const NAME=TEST_PETS.maleCat.name,FILE=NAME+'.pet',isCat=a=>{try{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)))===NAME;}catch{return false;}};
const check=(condition,message)=>{if(!condition)throw Error(message);};
export async function inspectApplicationPersistedPet(runtime){
 const {world,heap,manager}=runtime.owners,actors=manager.actors.slice(0,manager.actorCount).filter(a=>a&&isCat(a)&&!(a.execution.field39a8&0x200));check(actors.length===1,'one writable cat');const actor=actors[0],info=actor.execution.field4b64;
 const store=await openBrowserNativePetStorage();let file;try{const files=await store.loadFiles();file=files.find(f=>f.name===FILE);check(file,'durable cat filename');}finally{store.close();}
 const before=JSON.stringify(heap.diagnostics()),frames=heap.stackDiagnostics().frames,loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 check(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),'native durable-file deserialization');check(input.position===file.bytes.length,'complete durable-file consumption');check(loaded.field48===info.field48,'live synchronization timestamp');
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4],['writeIdentity',0x5bbb8],['writeIdentity',0x5bbbc]]){const first=heap.readPointer(info,offset),second=heap.readPointer(loaded,offset);check(first!==second,method+' fresh owner');const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](first,a);createNativePetSaveWriting(world)[method](second,b);check(equal(a.copyBytes(),b.copyBytes()),method+' preserved');}
 check(equal(heap.bytes(loaded,0x5bc44,64),heap.bytes(info,0x5bc44,64)),'opaque fields preserved');
 createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);check(JSON.stringify(heap.diagnostics())===before&&heap.stackDiagnostics().frames===frames,'fresh reload ownership balanced');
 return{saved:true,reloaded:true,filename:file.name,id:file.id,bytes:file.bytes.length,timestamp:info.field48,encoded:btoa(Array.from(file.bytes,b=>String.fromCharCode(b)).join(''))};
}

// Opt-in original-resource integration: real Host input -> embedded State6.
export async function exerciseApplicationMouseContact(runtime){
 runtime.stop();const {world,heap,manager}=runtime.owners,{NATIVE_MOUSE_SPRITE_TABLES}=await import('/petz/native-mouse-sprite-construction.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativeFrameGeometry}=await import('/petz/native-frame-geometry.js');
 const actor=manager.actors.slice(0,manager.actorCount).find(a=>a?.execution.field0===NATIVE_MOUSE_SPRITE_TABLES.root&&a.execution.field3d04!==1&&!a.execution.field3c38&&!a.execution.field3320);check(actor,'initialized native Mouse');const s=actor.execution,shell=world.getShlGlobals(),saved={};for(const k of ['field2f8','field2fc','flag2da','flag2db','flag2d0','flag2d1'])saved[k]=shell[k];
 const playback=world.stepStackCommands,trace=[];check(typeof playback==='function','actual stack playback provider');world.stepStackCommands=function(current,...args){const beforeFlag=current.execution.flag214,result=playback.call(this,current,...args);if(current===actor){const stack=current.stackReset.activeStack;trace.push({beforeFlag,afterFlag:s.flag214,atEnd:stack.field98>=stack.field90});}return result;};
 const traits=createNativeHeapRecordViews(heap,heap.readPointer(actor,0x3d4c)),trait=traits.record(44,44),before=trait.field4;
 check(!s.field3c38&&!s.field3320&&s.field3d04!==1,'Mouse available for native input '+JSON.stringify({state:s.field3d04,holder:Boolean(s.field3c38),script:Boolean(s.field3320)}));check(world.global66a088.fieldc===null&&world.global66a098.fieldc===null,'exclusive input references clear');
 Object.assign(shell,{field2f8:s.field140+Math.trunc((s.field148-s.field140)/2),field2fc:s.field144+Math.trunc((s.field14c-s.field144)/2),flag2da:0,flag2db:0,flag2d0:1,flag2d1:0});
 try{world.dispatchWorldSpriteUpdate(actor,s.field3430,0,s.field3430.field0);check(s.field3d04===6,'actual embedded transition completed State6');check(s.field3c38===world.global66a338&&s.field3d9c===world.global66a338,'actual holder and contact reference owners');check(world.global66a088.fieldc===actor,'actual global held reference');check(trace.length>0&&trace[0].beforeFlag===0,'State6 enables Aim before real script playback');check(s.flag214===trace.at(-1).afterFlag,'script completion preserves final Aim flag');check(s.field3358.fieldc===world.global66a338,'opcode10 resolves the queued signed cursor ID');check(world.global663238.field128===1,'State6 cursor endpoint');check(trait.field4===Math.min(100,before+(s.flag3d5c?100:45)+(trace[0].atEnd?5:0)),'State6 trait increment');const drift=actor.fudgers['0x1e0'].field74;check(drift>=-4&&drift<=-2,'State6 random drift');const rect={left:s.field140,top:s.field144,right:s.field148,bottom:s.field14c},point=createNativeFrameGeometry(actor,world).getGazeBallOffset(actor,s.field3080,0x31b8,rect,15);check(point.x===shell.field2f8&&point.y===shell.field2fc,'ball15 aligned to actual input');check(heap.stackDiagnostics().frames===0,'contact automatic storage balanced');return{state:s.field3d04,traitBefore:before,traitAfter:trait.field4,drift,point,playback:trace};}finally{world.stepStackCommands=playback;Object.assign(shell,saved);runtime.start();}
}

const encode=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
// The stored pet file as the browser's store holds it; needs no running game.
export async function readApplicationDurablePet(){const store=await openBrowserNativePetStorage();try{const file=(await store.loadFiles()).find(f=>f.name===FILE);check(file,'durable cat filename');return{id:file.id,encoded:encode(file.bytes)};}finally{store.close();}}
// The pet file in the game's own file system: what its loader reads.
export function readApplicationMountedPet(runtime){const bytes=runtime.owners.filesystem.fileBytes('C:\\Petz\\Adopted Petz\\'+FILE);check(bytes,'mounted cat file');return{tick:runtime.owners.world.getShlGlobals()?.field368??null,bytes:bytes.length,encoded:encode(bytes)};}
// Observation only: the pet destructor's live save (57f770) through its world hook, running the same body.
export function observeApplicationLivePetSaves(runtime,expectedActor){
 const {world,heap}=runtime.owners,saves=[];
 const expected=expectedActor===undefined?null:heap.owner(expectedActor);
 check(world.saveNativePet57f770===undefined,'unused live-save hook');
 world.saveNativePet57f770=function(actor){
  const s=actor.execution,row={tick:world.getShlGlobals().field368,id:s.field3694&65535,state:s.field3d04,departing:s.flag4b6c};
  if(expected!==null)row.sameActor=heap.owner(actor)===expected;
  saves.push(row);return createNativeLivePetSave(world).save(actor);
 };
 return{snapshot:()=>saves.slice()};
}

export async function inspectApplicationDurableHeads(){const store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(file=>({name:file.name,id:file.id,bytes:file.bytes.length,stat:file.stat}));}finally{store.close();}}

// Observation only: delegate each real update once, count only completed writable Pet Host+8 calls.
export function observeApplicationPetUpdates(runtime){const {world}=runtime.owners,original=world.dispatchWorldSpriteUpdateTask,owners=new Set(),applicationTimes=[];let count=0,lastLive=null;
 const applicationTask=world.updateNativeApplication402f30Task??function*(...args){if(world.updateNativeApplication402f30!==undefined)return world.updateNativeApplication402f30.apply(world,args);return yield*createNativeApplicationUpdate(world).updateNativeApplication402f30Task(...args);};world.updateNativeApplication402f30Task=function*(...args){const start=performance.now(),iterator=applicationTask.apply(this,args);let suspended=false;const observed={next(value){const result=iterator.next(value);if(!result.done)suspended=true;return result;},throw:error=>iterator.throw(error),return:value=>iterator.return(value),[Symbol.iterator](){return this;}};const result=yield*observed;if(!suspended)applicationTimes.push(performance.now()-start);return result;};
 const timing=()=>{const warm=applicationTimes.slice(3).sort((a,b)=>a-b);return{completedUnsuspendedUpdates:applicationTimes.length,warmSamples:warm.length,medianMs:warm.length?warm[Math.floor(warm.length/2)]:null,p95Ms:warm.length?warm[Math.min(warm.length-1,Math.floor(warm.length*.95))]:null};};world.dispatchWorldSpriteUpdateTask=function*(actor,host,slot,...args){const selected=slot===8&&isCat(actor)&&!(actor.execution.field39a8&0x200),result=yield* original.call(this,actor,host,slot,...args);if(selected){count++;owners.add(actor);const s=actor.execution;lastLive={state:s.field3d04,departing:s.flag4b6c,rect:[s.field140,s.field144,s.field148,s.field14c]};}return result;};return{snapshot:()=>({count,ownerInstances:owners.size,lastLive,applicationTiming:timing()})};}


// A departed actor has no live PetzInfo to compare; validate fresh native owners
// and full byte consumption, then let the independent editor verify identity/CRC.
export async function inspectApplicationDepartedPet(runtime){
 const {world,heap}=runtime.owners,store=await openBrowserNativePetStorage();let file;
 try{file=(await store.loadFiles()).find(f=>f.name===FILE);check(file,'departed durable cat filename');}finally{store.close();}
 const before=JSON.stringify(heap.diagnostics()),frames=heap.stackDiagnostics().frames,loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 check(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),'departed-file native deserialization');check(input.position===file.bytes.length,'complete departed-file consumption');
 createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);check(JSON.stringify(heap.diagnostics())===before&&heap.stackDiagnostics().frames===frames,'departed-file fresh owners balanced');
 return{name:file.name,id:file.id,bytes:file.bytes.length,stat:file.stat,nativeReloadVerified:true,encoded:btoa(Array.from(file.bytes,b=>String.fromCharCode(b)).join(''))};
}
// Deterministic reproduction of a freed pointer outside Oberon's active count.
// Stop only the update loop; the public page remains playing and Save pets
// still enters its ordinary task/persistence boundary.
export function injectApplicationFreedRegistryTail(runtime){
 runtime.stop();const {heap,manager}=runtime.owners,count=manager.actorCount,storage=manager.field4c,bytes=heap.bytes(storage),offset=count*4;
 check(offset+4<=bytes.length,'unused registry capacity for freed-tail regression');
 const raw=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),original=raw.getUint32(offset,true),before=heap.diagnostics(),temporary=heap.hostServices.allocateNativePetConstruction(4);
 heap.writePointer(storage,offset,temporary);const freedToken=raw.getUint32(offset,true);heap.hostServices.freeNativePetConstruction(temporary);
 let rejected=false;try{heap.readPointer(storage,offset);}catch(error){if(!error.message.includes('allocation that has not been freed'))throw error;rejected=true;}
 check(rejected,'injected registry tail resolves to freed storage');check(manager.actorCount===count,'active registry count unchanged');check(JSON.stringify(heap.diagnostics())===JSON.stringify(before),'temporary allocation already retired');
 return{evidence:{actorCount:count,capacity:bytes.length/4,offset,freedToken,rejected},restore(){const unchanged=manager.actorCount===count&&manager.field4c===storage;raw.setUint32(offset,original,true);check(unchanged,'registry stayed stable while saving stopped runtime');check(raw.getUint32(offset,true)===original,'raw unused registry token restored');}};
}
