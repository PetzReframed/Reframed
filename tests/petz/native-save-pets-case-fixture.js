import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
import {createNativePetSaveDeserialization} from '/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '/petz/native-petz-info-destruction.js';
import {createNativePetSaveWriting} from '/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '/petz/native-pet-save-output.js';
const check=(condition,message)=>{if(!condition)throw Error(message);};
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
const encode=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
// Every durable head: name, content id, stat and bytes.
export async function inspectDurableHeads(){const store=await openBrowserNativePetStorage();try{return(await store.loadFiles()).map(file=>({name:file.name,id:file.id,stat:file.stat,encoded:encode(file.bytes)}));}finally{store.close();}}
// The registry roster SaveAdoptedPets 4da0f0 walks: name, whether the pet is out, dependent byte.
export function inspectRegistry(runtime){
 const {world,heap,manager}=runtime.owners,registry=world.getNativePetRegistry(),infos=registry.infoRows();
 return registry.descriptorRows().map((row,index)=>{const info=infos[index]?.fieldc??null,live=manager.actors.slice(0,manager.actorCount).some(a=>a&&a.execution.field3694>=3000&&a.execution.field3694<=3999&&a.execution.field4b64===info&&!(a.execution.field39a8&0x200));return{name:text(row.field2),id:row.field0&65535,info:!!info,dependent:info?heap.bytes(info,0x5bbb2,1)[0]:null,live};});
}
// The stored file read into fresh native owners equals the registry PetzInfo it was written from.
export async function inspectStoredRegistryPet(runtime,name){
 const {world,heap}=runtime.owners,registry=world.getNativePetRegistry(),index=registry.descriptorRows().findIndex(row=>text(row.field2)===name);check(index>=0,'registry row');const info=registry.infoRows()[index].fieldc;check(info,'registry PetzInfo');
 const store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name===name+'.pet');check(file,'durable file');}finally{store.close();}
 const before=JSON.stringify(heap.diagnostics()),frames=heap.stackDiagnostics().frames,loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 check(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),'native durable-file deserialization');check(input.position===file.bytes.length,'complete durable-file consumption');check(loaded.field48===info.field48,'registry timestamp');
 const equal=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 for(const[method,offset]of[['writeGenome',0x5bb88],['writeAttitudes',0x5bb80],['writeAttitudes',0x5bb84],['writeRelationships',0x5bb7c],['writeAncestry',0x5bbb4],['writeIdentity',0x5bbb8],['writeIdentity',0x5bbbc]]){const a=createNativePetSaveOutput(),b=createNativePetSaveOutput();createNativePetSaveWriting(world)[method](heap.readPointer(info,offset),a);createNativePetSaveWriting(world)[method](heap.readPointer(loaded,offset),b);check(equal(a.copyBytes(),b.copyBytes()),method+' preserved');}
 check(equal(heap.bytes(loaded,0x5bc44,64),heap.bytes(info,0x5bc44,64)),'opaque fields preserved');
 createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);check(JSON.stringify(heap.diagnostics())===before&&heap.stackDiagnostics().frames===frames,'fresh reload ownership balanced');
 return{name,id:file.id,bytes:file.bytes.length};
}
