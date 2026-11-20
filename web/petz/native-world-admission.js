import {createNativeWorldAdmissionRealization} from './native-world-admission-realization.js';
import {randomSample} from './goal-selection.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';

// Admission collection4f2470 and availability4f2600. The output contains
// borrowed actor pointers, not owning SpriteReferences. Descriptor registries
// remain the actual caller-owned globals66aa00/04/10.
export function createNativeWorldAdmission(world) {
 const fail=name=>{throw new Error(`Native world admission requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!== 'function')fail(name);const v=world[name].call(world,...args);if(v?.then)fail(`synchronous ${name}`);return v;};
 const integer=(v,name)=>Number.isInteger(v)?v:fail(name);
 const global=name=>world[name]===undefined?fail(name):world[name];
 const shell=()=>call('getShell');
 const nil=v=>v===null||v===0;
 const heapFor=v=>nativeRuntimeMemoryFor(v)??fail('shared heap storage');
 const at=(v,i)=>heapFor(v.field0).pointerWords(v.field0)[i];
 const free=raw=>{if(!nil(raw))call('freeNativePetConstruction',raw);};
 const allocate=n=>{const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native admission allocation failed.'),{nativeCode:e.code});}heapFor(raw).bytes(raw).fill(0);return raw;};
 function append(v,actor){
  const needed=(v.field4+1)|0;
  if(needed>v.field8){const old=v.field0;v.field8=Math.max(1,needed,(v.field8*2)|0);v.field0=allocate(Math.imul(v.field8,4));const count=v.field4;for(let i=0;i<count;i++)heapFor(v.field0).pointerWords(v.field0)[i]=heapFor(old).pointerWords(old)[i];free(old);}
  const index=v.field4,raw=v.field0;v.field4=(index+1)|0;heapFor(raw).pointerWords(raw)[index]=null;heapFor(raw).pointerWords(raw)[index]=actor;
 }
 function unavailable(actor){
  const s=actor.execution,table=s.field0;
  if(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))return integer(s.field4b64.flag5bbb2,'PetzInfo.flag5bbb2')&255;
  return Number(call('invokeNativeWorldAdmissionActorVirtual',actor,table,0x138))&255;
 }
 function collect(output,blocked,startupIndex){
  const temporary={field0:allocate(0),field4:0,field8:0},heap=heapFor(temporary.field0);
  const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);
  for(const o of [0,4,8])views.pointers.add(o);
  const predicate=views.record(0,16),predicates=createNativeWorldFrameOutput(world);let active=false;
  try{
   predicates.constructPredicate(predicate,0);active=true;predicate.field0={address:0x5a76e0};predicate.fieldc=0;
   createNativeSceneCandidateQuery(world).query(global('global66a820'),temporary,predicate,2);
   predicates.destroyPredicate(predicate);active=false;
   for(let i=0;i<temporary.field4;i++){
    const actor=at(temporary,i);if(nil(actor)||unavailable(actor))continue;
    append(output,actor);
    const index=startupIndex.field0;
    if(index!==-1){const id=actor.execution.field3694&65535;if(id===(shell()[`field${(0x348+index*2).toString(16)}`]&65535)){
     blocked.field0=1;const live=startupIndex.field0;shell()[`field${(0x348+live*2).toString(16)}`]=0;startupIndex.field0=-1;
    }}
   }
   free(temporary.field0);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)predicates.destroyPredicate(predicate);free(temporary.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 function selectEmptySlot(actor,base,selected){
  const heap=heapFor(actor),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  if(base===0x3da4&&world.nativeCaseSlots){const k=world.nativeCaseSlots.firstEmpty(actor.execution);if(k<0)return 0;data.setInt32(selected,k,true);return 1;} //port addition: every Case slot (PETZ_MAX_PETS, native-case-slots.js)
  for(let i=0;i<2;i++)if(data.getUint32(base+i*16,true)===0){data.setInt32(selected,i,true);return 1;}
  return 0;
 }
 function available(output){
  const count=output.field4;let result=0;
  if(shell()!==null&&shell().flag2b!==0){if(count<2&&integer(global('global66aa04'),'global66aa04')>0)result=1;}
  else if(count<2&&shell().flag554===0&&shell().field550===0){
   if(shell().field274===0)result=selectEmptySlot(global('global66aacc'),0x3cf0,0x3d04);
   else {const reference=createNativePetStartupWorldReferences(world).caseReference();result=selectEmptySlot(reference.fieldc,0x3da4,0x3dc0);createNativeReferenceLink(world).destroy(reference,0);}
  }
  if(output.field4>0&&at(output,0).execution.flag3e0c===1&&(shell()===null||shell().flag2b===0))return 0;
  return result;
 }
 function threshold(info){ //4db3b0, including its conditional SYSTEMTIME write (GetSystemTime, UTC, 4db41a; the board's ENV2150 compares it with GetSystemTime).
  const trait=()=>nativePetzInfoTraits(info.field9b0.field0)[7];
  const initial=trait(),table=initial.field0,limit=info.field28;
  const value=table?.address===0x5a95bc?initial.field4:call('invokeNativeWorldAdmissionTrait',initial,table,0xc);
  const heap=heapFor(info),bytes=heap.bytes(info),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
  if(value<limit||data.getInt32(0x5bc6c,true)===2)return 0;
  if(data.getUint8(0x5bbb2)===0&&data.getUint32(0x5bc10,true)===0){
   if([0,4,8,12].every(o=>data.getUint32(0x5bc70+o,true)===0))call('getSystemTime',heap.bytes(info,0x5bc70,16));
   return 1;
  }
  const receiver=trait(),captured=receiver.field0,half=((limit-(limit>>31))|0)>>1;
  if(captured?.address===0x5a95bc&&receiver.field1c!==3)receiver.field4=Math.max(0,Math.min(100,half));
  else call('invokeNativeWorldAdmissionTrait',receiver,captured,0x10,half);
  return 0;
 }
 const descriptorID=index=>{const raw=global('global66aa00'),bytes=heapFor(raw).bytes(raw,index*0x430,2);return new DataView(bytes.buffer,bytes.byteOffset,2).getUint16(0,true);};
 const infoAt=index=>{const raw=global('global66aa10');return heapFor(raw).readPointer(raw,index*16+12);};
 const integers=raw=>{const bytes=heapFor(raw).bytes(raw);return new DataView(bytes.buffer,bytes.byteOffset,bytes.length);};
 function appendIndex(output,index){
  const needed=(output.field4+1)|0;
  if(needed>output.field8){const old=output.field0;output.field8=Math.max(1,(output.field8*2)|0,needed);output.field0=allocate(Math.imul(output.field8,4));for(let i=0;i<output.field4;i++)integers(output.field0).setInt32(i*4,integers(old).getInt32(i*4,true),true);free(old);}
  const count=(output.field4+1)|0,raw=output.field0;output.field4=count;integers(raw).setInt32((count-1)*4,0,true);integers(raw).setInt32((count-1)*4,index,true);
 }
 function filter(output,selected,startupIndex,pets){ //4f2770
  for(let i=0;i<integer(global('global66aa04'),'global66aa04');i++){
   const startup=startupIndex.field0;
   if(startup!==-1&&(shell()[`field${(0x348+startup*2).toString(16)}`]&65535)===descriptorID(i))selected.field0=i;
   let j=0;
   for(;j<pets.field4;j++){
    const actor=at(pets,j),admission=shell()!==null&&shell().flag2b!==0;
    if((actor.execution[admission?'field3e16':'field3694']&65535)===descriptorID(i))break;
   }
   if(j<pets.field4)continue;
   if(threshold(infoAt(i)))continue;
   if(infoAt(i).flag5bbb2!==0)continue;
   if(shell()!==null&&shell().flag2b!==0&&!nil(infoAt(i).field5bc10))continue;
   if(shell()!==null&&shell().flag2b!==0&&!nil(infoAt(i).field5bb90))continue;
   appendIndex(output,i);
  }
  const startup=startupIndex.field0;if(startup!==-1)shell()[`field${(0x348+startup*2).toString(16)}`]=0;
 }
 const sample=()=>randomSample(()=>call('nextRandom'))>>2;
 const indexAt=(v,i)=>integers(v.field0).getInt32(i*4,true);
 function prefer(output,selected,best){ //4f2950: elapsed whole DAYS, not minutes.
  for(let i=0;i<output.field4;i++){
   const now=integer(call('nextUnixTime',null),'time_t'),prior=infoAt(indexAt(output,i)).field44;
   if((Math.trunc(((now-prior)|0)*(1/86400))|0)<=0)continue; // wrapped past 2038
   const trait=nativePetzInfoTraits(infoAt(indexAt(output,i)).field9b0.field0)[7],table=trait.field0;
   const value=table?.address===0x5a95bc?trait.field4:call('invokeNativeWorldAdmissionTrait',trait,table,0xc);
   const minimum=infoAt(indexAt(output,i)).field1c;
   if((value>best.field0||sample()%100<50)&&value>=minimum){selected.field0=indexAt(output,i);best.field0=value;}
  }
 }
 function choose(output,selected,pets){ //4f2a30
  if(shell()!==null&&shell().flag2b!==0){
   if(output.field4>0){const count=pets.field4;if(sample()%100<(count!==0?50:100)){const size=output.field4;selected.field0=indexAt(output,sample()%size);}}
   return;
  }
  if(shell().field274===0){
   const count=pets.field4;if(sample()%100>=(count!==0?5:50))return;
   const size=(integer(global('global66a59c'),'global66a59c')-2)|0;if(size<=0)return;
   const maximum=(size-1)|0;selected.field0=maximum<=0?0:sample()%(maximum+1);
   if(world.nativeContentSwitch)selected.field0=world.nativeContentSwitch.breedOffered(selected.field0,size); //port addition (Local Files' check boxes, native-content-switch.js): a stray is of a breed that is on, and none comes when none is
   return;
  }
  if(output.field4<=0)return;
  let absent=false;
  if(pets.field4===0){const captured=shell();absent=((shell().field368-captured.field36c)|0)>2400;}
  const startup=shell().flag1d!==0&&shell().field368===20,count=pets.field4;
  if(sample()%100>=(count!==0?5:20)&&!absent&&!startup)return;
  if(pets.field4!==0&&shell().field368<=1200)return;
  const size=output.field4;selected.field0=indexAt(output,sample()%size);
 }
 function selection(_shell,context){ //4f2e58..4f2eab and4f33b7 cleanup
  const pets={field0:null,field4:0,field8:8};pets.field0=allocate(32);
  const blocked={field0:0},startup={get field0(){return context.startupIndex;},set field0(v){context.startupIndex=v;}};
  try{
   collect(pets,blocked,startup);
   if(available(pets)&&blocked.field0===0){
    const capacity=integer(global('global66aa04'),'global66aa04');
    const candidates={field0:null,field4:0,field8:capacity};
    candidates.field0=allocate(Math.imul(capacity,4));
    try{
     const selected={field0:-1},preferred={field0:-1},best={field0:-1};
     if(shell().field274!==0){
      filter(candidates,selected,startup,pets);
      if(candidates.field4>0&&(nil(shell())||shell().flag2b===0))prefer(candidates,preferred,best);
     }else best.field0=0;
     if(preferred.field0>=0&&selected.field0===-1){
      if(sample()%100<30){const now=integer(call('nextUnixTime',null),'time_t');infoAt(preferred.field0).field44=now;}
      selected.field0=preferred.field0;
     }
     if(selected.field0===-1)choose(candidates,selected,pets);
     if(selected.field0>=0)createNativeWorldAdmissionRealization(world).admit(selected.field0,startup);
     free(candidates.field0);candidates.field0=null;
    }catch(error){if(Number.isInteger(error?.nativeCode))free(candidates.field0);throw error;}
   }
   free(pets.field0);
  }catch(error){if(Number.isInteger(error?.nativeCode))free(pets.field0);throw error;}
 }
 return {collect,available,threshold,filter,prefer,choose,selection};
}
