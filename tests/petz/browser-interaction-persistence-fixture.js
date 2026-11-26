// Passive reads for check_browser_native_interaction_persistence.py. Nothing here
// changes native state: it reads the saved PetzInfo fields of the built test cat,
// journals their changes around each of its own pet updates, and reads the
// durable file back through fresh native owners.
import {nativeRuntimeMemoryFor} from '/shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from '/petz/native-petz-info-storage.js';
import {nativePetEventRow} from '/petz/native-pet-event-insertion.js';
import {createNativePetSaveWriting} from '/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '/petz/native-pet-save-output.js';
import {openBrowserNativePetStorage} from '/petz/browser-native-pet-storage.js';
import {createNativePetSaveDeserialization} from '/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '/petz/native-petz-info-destruction.js';
import {createNativeGoalTargetTypes} from '/petz/native-goal-target-types.js';

import {TEST_PETS} from './test-pets.js';
// The check's cat is the test male cat built for the run, found by its name (Pet +3696): a built pet's ID is the one
// its adoption gave it.
const NAME=TEST_PETS.maleCat.name,isCat=a=>{try{const t=a.execution.field3696;return String.fromCharCode(...t.slice(0,t.indexOf(0)))===NAME;}catch{return false;}};
const check=(condition,message)=>{if(!condition)throw Error(message);};
const i32=(h,raw,o)=>{const b=h.bytes(raw,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
const dv=b=>new DataView(b.buffer,b.byteOffset,b.length);
const tagName=tag=>String.fromCharCode((tag>>>24)&255,(tag>>>16)&255,(tag>>>8)&255,tag&255);
const base64=bytes=>btoa(Array.from(bytes,b=>String.fromCharCode(b)).join(''));
export function petActor(R){const {manager}=R.owners;return manager.actors.slice(0,manager.actorCount).find(a=>a&&isCat(a)&&!(a.execution.field39a8&0x200))??null;}

// RelationshipManager (5310f0) at PetzInfo +5bb7c: "identity/category" -> value,
// as relationsOf in tests/petz/native-player-interaction-fixture.js.
function relations(h,info){
 const raw=h.readPointer(info,0x5bb7c),m=dv(h.bytes(raw,0,0x48)),out={},owner=new Map();
 const indexes=row=>{const n=dv(row).getInt32(8,true),p=n?h.readPointer(row,4):null;return Array.from({length:n},(_,k)=>dv(h.bytes(p,k*4,4)).getInt32(0,true));};
 const vn=m.getInt32(0x28,true),values=vn?dv(h.bytes(h.readPointer(raw,0x24),0,vn*4)):null;
 for(let i=0;i<m.getInt32(0x10,true);i++){const row=h.bytes(h.readPointer(raw,0xc),i*36,36);for(const k of indexes(row))owner.set(k,dv(row).getInt16(32,true));}
 for(let i=0;i<m.getInt32(0x1c,true);i++){const row=h.bytes(h.readPointer(raw,0x18),i*20,20);for(const k of indexes(row))out[`${owner.get(k)}/${dv(row).getInt16(16,true)}`]=values.getInt32(k*4,true);}
 return out;
}
// VeterinaryHistory (PetzInfo +5bb78, Record 4ee5a0): per tag, the time samples
// (row +8, compared with the interval) and the value samples (row +20).
function history(h,info){
 const owner=h.readPointer(info,0x5bb78),rows=h.readPointer(owner,0),out={};
 for(let i=0;i<i32(h,owner,4);i++){const row=h.readPointer(rows,i*4),tp=h.readPointer(row,8),vp=h.readPointer(row,20);
  out[tagName(i32(h,row,0))]={times:Array.from({length:i32(h,row,12)},(_,k)=>i32(h,tp,k*4)),values:Array.from({length:i32(h,row,24)},(_,k)=>i32(h,vp,k*4))};}
 return out;
}
// The saved fields this check follows. PetzInfo +30/+44 (GotPlayedWith 520630),
// +38 (the meal time, PetJustAteSomething 4fe890) and +40 (HandleDisciplined
// 57aa70) are written by the base writer; the nine biorhythm values (+9b0) are
// the saved traits.
export function persistentState(R,info){
 const h=nativeRuntimeMemoryFor(info);check(h,'shared PetzInfo');
 return{times:{played:i32(h,info,0x30),fed:i32(h,info,0x38),disciplined:i32(h,info,0x40),playedDay:i32(h,info,0x44)},synced:i32(h,info,0x48),biorhythms:nativePetzInfoTraits(h.readPointer(info,0x9b0)).map(t=>t.field4),relations:relations(h,info),history:history(h,info)};
}
// Exact serialized sections through the native save writers.
export function persistentBytes(R,info){
 const {world}=R.owners,h=nativeRuntimeMemoryFor(info),writer=createNativePetSaveWriting(world),section=(method,owner)=>{const out=createNativePetSaveOutput();writer[method](owner,out);return base64(out.copyBytes());};
 const base=createNativePetSaveOutput();writer.writeBase(info,base);
 return{base:base64(base.copyBytes()),history:section('writeHistory',h.readPointer(info,0x5bb78)),relationships:section('writeRelationships',h.readPointer(info,0x5bb7c)),attitudes:[section('writeAttitudes',h.readPointer(info,0x5bb80)),section('writeAttitudes',h.readPointer(info,0x5bb84))]};
}
export function livePersistent(R){const a=petActor(R);check(a&&a.execution.field4b64,'live writable saved cat');return{state:persistentState(R,a.execution.field4b64),bytes:persistentBytes(R,a.execution.field4b64)};}

function diff(before,after,biorhythms){
 const out=[];
 for(const k of Object.keys(after.times))if(after.times[k]!==before.times[k])out.push({field:'times.'+k,before:before.times[k],after:after.times[k]});
 for(const k of new Set([...Object.keys(before.relations),...Object.keys(after.relations)]))if(after.relations[k]!==before.relations[k])out.push({field:'relations.'+k,before:before.relations[k]??null,after:after.relations[k]??null});
 for(const k of new Set([...Object.keys(before.history),...Object.keys(after.history)])){const b=before.history[k],a=after.history[k];if(JSON.stringify(a)!==JSON.stringify(b))out.push({field:'history.'+k,before:b??null,after:a??null});}
 after.biorhythms.forEach((v,i)=>{if((biorhythms||i===1)&&v!==before.biorhythms[i])out.push({field:'biorhythms.'+i,before:before.biorhythms[i],after:v});});
 return out;
}
// Journal: before and after each of the cat's own updates (phase 8) the followed
// fields and the game clock (time(), a pure read on the page) are read; a change is recorded with the update's queued events, state,
// goals and the label of the interaction under way. Changes between two of its
// updates are recorded as outside. Biorhythms drift on their own, so their
// changes are recorded only for updates that handle a cursor event or record history;
// fullness (biorhythm 1) is recorded whenever it changes, so that a meal's rise can be
// followed to the save.
// first is the state before the cat's first update after installation.
export function installInteractionJournal(R,G){
 const {world,manager,heap}=R.owners,journal=[],original=world.dispatchWorldSpriteUpdateTask;let last=null,updates=0;
 const name=x=>x===null||x===0||x===undefined?null:x===world.global66a338?'cursor':x===world.global66acf8?'empty':isCat(x)?'self':createNativeGoalTargetTypes(world).invoke(x,x.execution.field0,0x188);
 const state={label:'idle',journal,first:null,updates:()=>updates};G.interactionJournal=state;
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){
  const selected=phase===8&&isCat(actor)&&!(actor.execution.field39a8&0x200)&&actor.execution.field4b64;
  let before=null,events=null,clock=0;
  if(selected){const info=actor.execution.field4b64;clock=world.nextUnixTime(null);before=persistentState(R,info);state.first??=before;const q=actor.execution.field4b48;events=[];for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);events.push({id:row.field4,first:name(row.field8.fieldc),second:name(row.field18.fieldc)});}
   if(last){const d=diff(last,before,false);if(d.length)journal.push({update:updates,label:state.label,outside:true,changes:d});}}
  const result=yield* original.call(this,actor,receiver,phase,...args);
  if(selected&&manager.actors.slice(0,manager.actorCount).includes(actor)&&actor.execution.field4b64){
   updates++;const after=persistentState(R,actor.execution.field4b64),historyChanged=JSON.stringify(after.history)!==JSON.stringify(before.history),d=diff(before,after,historyChanged||events.some(e=>e.second==='cursor'));
   if(d.length)journal.push({update:updates,label:state.label,clock:[clock,world.nextUnixTime(null)],state:actor.stateMachine.field4,goals:actor.execution.field3d50.field14.filter(g=>g.field4>0).map(g=>g.field4),events,changes:d});
   last=after;
  }
  return result;
 };
 void heap;return true;
}

// The durable file, read through fresh native owners as the game reads a pet.
export async function savedPersistent(R,filename){
 const {world,heap}=R.owners;
 const store=await openBrowserNativePetStorage();let file;try{file=(await store.loadFiles()).find(f=>f.name===filename);check(file,'durable '+filename);}finally{store.close();}
 const before=JSON.stringify(heap.diagnostics()),frames=heap.stackDiagnostics().frames,loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(file.bytes),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
 let result;
 try{check(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),'native durable-file deserialization');check(input.position===file.bytes.length,'complete durable-file consumption');
  result={id:file.id,bytes:file.bytes.length,encoded:base64(file.bytes),state:persistentState(R,loaded),persistentBytes:persistentBytes(R,loaded)};}
 finally{createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);}
 check(JSON.stringify(heap.diagnostics())===before&&heap.stackDiagnostics().frames===frames,'fresh reload ownership balanced');
 return result;
}
