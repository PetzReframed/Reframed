import {nativePetzInfoTraits} from '/petz/native-petz-info-storage.js';
import {isNativeBreedVtable} from '/petz/native-breed-startup-values.js';
import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
import {constructNativePetzInfo} from '/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '/petz/native-petz-info-destruction.js';
import {createNativePetSaveDeserialization} from '/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '/petz/native-pet-save-input.js';
// Read-only views of the PetzInfo fields the Cheat Options change, for live
// pets and for durable files read through a fresh native deserializer.
const text=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0))),nil=p=>p===null||p===0,hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
const words=(heap,owner,at,count)=>{const b=heap.bytes(owner,at,count*4),d=new DataView(b.buffer,b.byteOffset,b.byteLength);return Array.from({length:count},(_,i)=>d.getInt32(i*4,true));};
function state(heap,info){
 const attitudes=info.field5bb84,values=nil(attitudes)?null:heap.readPointer(attitudes,4),manager=info.field5bb7c,rows=nil(manager)?null:heap.readPointer(manager,60),count=nil(manager)?0:words(heap,manager,64,1)[0];
 return{name:text(heap.bytes(info.field5bbb4.field8)),guid:hex(heap.bytes(info.field5bbb4,0x1c,16)),female:heap.bytes(info,0x5bbb0,1)[0],dependent:heap.bytes(info,0x5bbb2,1)[0],spayed:heap.bytes(info,0x5bbb1,1)[0],certificate:heap.bytes(info,0x5bc80,1)[0],
  needs:nativePetzInfoTraits(info.field9b0.field0).map(t=>t.field4),games:words(heap,info,0x5bc44,10),personality:values?Array.from({length:22},(_,i)=>words(heap,values,i*32+4,1)[0]):[],
  ancestryFemale:heap.bytes(info.field5bbb4,0x31,1)[0],pregnancySeed:heap.bytes(info,0x5bb9c,1)[0],unbornOwners:[0x5bb90,0x5bb94,0x5bba0,0x5bba4,0x5bba8,0x5bbac].map(o=>!nil(heap.readPointer(info,o))),
  pregnant:!nil(info.field5bb90),offspringCount:info.field5bb8c,conceptionTime:info.field5bb98,children:Array.from({length:4},(_,i)=>info['field'+(0x5bc10+i*16).toString(16)]).filter(p=>!nil(p)).length,
  affinities:Array.from({length:count},(_,i)=>{const w=words(heap,rows,i*36+16,4);return{guid:hex(heap.bytes(rows,i*36,16)),base:w.slice(0,2),temporary:w.slice(2,4),selected:heap.bytes(rows,i*36+32,1)[0]};})};
}
export function inspectCheats(runtime){
 const{world,heap,manager}=runtime.owners;
 return{scene:text(heap.bytes(world.global66a820.field32a)),stack:heap.stackDiagnostics(),
  actors:manager.actors.slice(0,manager.actorCount).filter(a=>a&&a.execution&&(a.execution.field3694&65535)>=3000&&(a.execution.field3694&65535)<4000).map(a=>({id:a.execution.field3694,flags:a.execution.field39a8,breed:isNativeBreedVtable(a.execution.field0),info:!nil(a.execution.field4b64),lifecycle:a.execution.field4bd0,mother:a.execution.field4900})),
  rows:(registry=>registry.descriptorRows().slice(0,world.global66aa04).map((r,i)=>({id:r.field0,...state(heap,registry.infoRows()[i].fieldc),name:text(r.field2)})))(world.getNativePetRegistry()),
  pets:manager.actors.slice(0,manager.actorCount).filter(a=>a&&isNativeBreedVtable(a.execution?.field0)&&!(a.execution.field39a8&0x200)&&!nil(a.execution.field4b64)).map(a=>({id:a.execution.field3694,lifecycle:a.execution.field4bd0,deliveryFlag:a.execution.flag4bcd,growth:a.execution.field3e44,motherId:(a.execution.field4902<<16)>>16,...state(heap,a.execution.field4b64)}))};
}
export async function durableCheats(runtime){
 const{world,heap}=runtime.owners,store=await openBrowserNativePetStorage(),files=await store.loadFiles();store.close();const result={};
 for(const file of files){
  const before=JSON.stringify(heap.diagnostics()),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  try{if(!createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1))||input.position!==file.bytes.length)throw Error('Complete native readback required');result[file.name]={bytes:file.bytes.length,...state(heap,info)};}
  finally{createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);}
  if(before!==JSON.stringify(heap.diagnostics()))throw Error('Fresh readback owners must retire exactly');
 }
 return result;
}
