import {readPeerRelationships} from '/tests/native-two-pet-relationships.js';
import {createNativeApplicationUpdate} from '/native-application-update.js';
import {openBrowserNativePetStorage} from '/browser-native-pet-storage.js';
import {createNativePetSaveDeserialization} from '/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '/native-pet-save-input.js';
import {constructNativePetzInfo} from '/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '/native-petz-info-destruction.js';
import {createNativePetSaveWriting} from '/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '/native-pet-save-output.js';
const check=(condition,message)=>{if(!condition)throw Error(message);};
export async function inspectApplicationPersistedPet(runtime,{id,filename}){
 const {world,heap,manager}=runtime.owners,actors=manager.actors.slice(0,manager.actorCount).filter(a=>a&&(a.execution.field3694&65535)===id&&!(a.execution.field39a8&0x200));check(actors.length===1,'one writable requested pet');const actor=actors[0],info=actor.execution.field4b64;
 const store=await openBrowserNativePetStorage();let file;try{const files=await store.loadFiles();file=files.find(f=>f.name===filename);check(file,'durable requested filename');}finally{store.close();}
 const before=JSON.stringify(heap.diagnostics()),frames=heap.stackDiagnostics().frames,loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 check(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),'native durable-file deserialization');check(input.position===file.bytes.length,'complete durable-file consumption');check(loaded.field48===info.field48,'live synchronization timestamp');
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4],['writeIdentity',0x5bbb8],['writeIdentity',0x5bbbc]]){const first=heap.readPointer(info,offset),second=heap.readPointer(loaded,offset);check(first!==second,method+' fresh owner');const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](first,a);createNativePetSaveWriting(world)[method](second,b);check(equal(a.copyBytes(),b.copyBytes()),method+' preserved');}
 check(equal(heap.bytes(loaded,0x5bc44,64),heap.bytes(info,0x5bc44,64)),'opaque fields preserved');
 createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);check(JSON.stringify(heap.diagnostics())===before&&heap.stackDiagnostics().frames===frames,'fresh reload ownership balanced');
 return{saved:true,reloaded:true,filename:file.name,id:file.id,bytes:file.bytes.length,timestamp:info.field48,encoded:btoa(Array.from(file.bytes,b=>String.fromCharCode(b)).join(''))};
}


export function observeTwoPets(runtime,ids){const counts=new Map(ids.map(id=>[id,0])),original=runtime.owners.world.dispatchWorldSpriteUpdate;runtime.owners.world.dispatchWorldSpriteUpdate=function(actor,host,slot,...args){const id=actor.execution.field3694&65535,selected=slot===8&&counts.has(id)&&!(actor.execution.field39a8&0x200),result=original.call(this,actor,host,slot,...args);if(selected)counts.set(id,counts.get(id)+1);return result;};return()=>Object.fromEntries(counts);}
export function inspectTwoPets(runtime,ids){const {world,manager}=runtime.owners,c=world.global66ab54.execution;return ids.map(id=>{const matches=manager.actors.slice(0,manager.actorCount).filter(a=>a&&(a.execution.field3694&65535)===id&&!(a.execution.field39a8&0x200));check(matches.length<=1,'unique live pet identity');const actor=matches[0];return{id,live:!!actor,writable:!!actor?.execution.field4b64,inCase:!!actor&&[c.field3d98.fieldc,c.field3da8.fieldc].includes(actor),state:actor?.execution.field3d04,goal:actor?.execution.field3d50?.field14?.[0]?.field4,plan:actor?.execution.field3d50?.field14?.[0]?.field44,planPhase:actor?.execution.field3d50?.field14?.[0]?.field78};});}

export function inspectPeerRelationships(runtime,ids){const {heap,manager}=runtime.owners,actors=ids.map(id=>manager.actors.slice(0,manager.actorCount).find(a=>a&&(a.execution.field3694&65535)===id&&!(a.execution.field39a8&0x200)));check(actors.every(Boolean),'both live pets for peer relationship observation');return actors.map((actor,i)=>{const peer=actors[1-i];return{owner:ids[i],peer:ids[1-i],values:readPeerRelationships(heap,heap.readPointer(actor.execution.field4b64,0x5bb7c),peer.execution.field3692&65535,heap.bytes(peer,0x39b4,16))};});}
