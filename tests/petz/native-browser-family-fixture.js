import {createNativePetSaveWriting} from '/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '/petz/native-pet-save-output.js';
import {nativePetzInfoTraits} from '/petz/native-petz-info-storage.js';
import {isNativeBreedVtable} from '/petz/native-breed-startup-values.js';
import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
import {constructNativePetzInfo} from '/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '/petz/native-pet-save-input.js';
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),nil=p=>p===null||p===0;
function infoState(world,heap,info,children=true){
 const ancestry=info.field5bbb4,output=createNativePetSaveOutput();createNativePetSaveWriting(world).writeAncestry(ancestry,output);const ancestryTail=btoa(String.fromCharCode(...output.copyBytes().subarray(16))),traits=nativePetzInfoTraits(info.field9b0.field0);
 return{name:text(heap.bytes(ancestry.field8)),sex:heap.bytes(info,0x5bbb0,1)[0],ancestrySex:heap.bytes(ancestry,0x31,1)[0],ancestryTail,guid:[...heap.bytes(ancestry,0x1c,16)],age:traits[8].field4,dependent:heap.bytes(info,0x5bbb2,1)[0],offspringCount:info.field5bb8c,pregnant:!nil(info.field5bb90),conceptionTime:info.field5bb98,
 children:children?Array.from({length:4},(_,i)=>info['field'+(0x5bc10+i*16).toString(16)]).filter(p=>!nil(p)).map(p=>infoState(world,heap,p,false)):[]};
}
export function inspectFamily(runtime){
 const{world,heap,manager}=runtime.owners,registry=world.getNativePetRegistry(),s=world.getShlGlobals();
 return{tick:s.field368,mode:s.field274,unixTime:world.nextUnixTime(null),goalTime:world.getPettingGoalTime(),scene:text(heap.bytes(world.global66a820.field32a)),stack:heap.stackDiagnostics(),rows:registry.descriptorRows().slice(0,world.global66aa04).map((r,i)=>({id:r.field0,name:text(r.field2),flags:r.field314,descriptorGuid:[...r.field320],...infoState(world,heap,registry.infoRows()[i].fieldc)})),actors:manager.actors.slice(0,manager.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution?.field0)).map(a=>({id:a.execution.field3694,preview:Boolean(a.execution.field39a8&0x200),state:a.execution.field3d04,lifecycle:a.execution.field4bd0,petUpdates:a.execution.field3e1c,newborn:a.execution.flag4917,mother:a.execution.field4902,...infoState(world,heap,a.execution.field4b64)}))};
}
export async function durableFamily(runtime){
 const{world,heap}=runtime.owners,store=await openBrowserNativePetStorage(),files=await store.loadFiles();store.close();const result=[];
 for(const file of files){
  const before=JSON.stringify(heap.diagnostics()),frames=JSON.stringify(heap.stackDiagnostics()),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1))||input.position!==file.bytes.length)throw Error('Complete native family readback required');result.push({name:file.name,path:file.path,id:file.id,bytes:file.bytes.length,stat:file.stat,pet:infoState(world,heap,info)});}
  finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}
  if(before!==JSON.stringify(heap.diagnostics())||frames!==JSON.stringify(heap.stackDiagnostics()))throw Error('Fresh family readback owners must retire exactly');
 }
 return result;
}

// Read-only export of the public Save pets result for a fresh-context import: the file named name (the mother's).
export async function exportFamilyFile(name){const store=await openBrowserNativePetStorage();try{const file=(await store.loadFiles()).find(f=>f.name===name);if(!file)throw Error('Saved family file required');let value='';for(let i=0;i<file.bytes.length;i+=16384)value+=String.fromCharCode(...file.bytes.subarray(i,i+16384));return{base64:btoa(value),id:file.id,stat:file.stat};}finally{store.close();}}
