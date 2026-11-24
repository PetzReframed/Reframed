import {NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativePetLnzLoading} from './native-pet-lnz-loading.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {createNativePetDestruction} from './native-pet-destruction.js';
import {createNativeCasePetAdmission} from './native-case-pet-admission.js';
import {isNativeCaseTable} from './native-case-construction.js';
// Selected admission4f2f93..4f33b7. Registry rows and actor pointers remain live.
// The caller owns both outer vectors. Material actor initialization/destruction
// and Case/Adoption insertion retain explicit virtual services when unrecovered.
const infoReferenceTable=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,admissionPredicateTable=Object.freeze({address:0x5bdcd8});
export function createNativeWorldAdmissionRealization(world){
 const fail=n=>{throw Error(`Native world admission realization requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>world[n]===undefined?fail(n):world[n],shell=()=>call('getShell'),nil=x=>x===null||x===0;
 const heap=v=>nativeRuntimeMemoryFor(v)??fail('shared heap storage');
 const pointers=raw=>heap(raw).pointerWords(raw);
 const info=i=>heap(global('global66aa10')).readPointer(global('global66aa10'),i*16+12);
 const descriptor=i=>nativeLoadInfoRows(global('global66aa00'))[i];
 const knownPet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function virtual(actor,table,slot,...args){
  if(slot===0x2dc&&isNativeCaseTable(table)&&world.invokeNativeWorldAdmissionVirtual===undefined)return createNativeCasePetAdmission(world).admit(actor,...args);
  if(slot===0x10||slot===0x68)return createNativeSceneCandidateQuery(world).invokeActor(actor,slot);
  if(knownPet(table)){
   if(slot===0x468&&world.invokeNativeWorldAdmissionVirtual===undefined)return call('initializeNativeBreedNormal',actor,...args);
   // Original B+W scalar1510 calls PetSprite4d0220, head4058d0 at4bd8,
   // then PetzDelete for flags&1. Special breed-owned tails are not inferred.
   if(slot===0&&world.invokeNativeWorldAdmissionVirtual===undefined&&getNativeBreedVtableEvidence(table)?.name==='B+W Shorthair.cat')return createNativePetDestruction(world).deletePet(actor,args[0]);
   if(slot===0x91c&&world.invokeNativeWorldAdmissionVirtual===undefined)return createNativePetRestoredAdmission(world).invoke(actor,table,slot,...args);
   if(slot===0x8fc)return createNativePetLnzLoading(actor,world).getBreedIndex();
  }
  return call('invokeNativeWorldAdmissionVirtual',actor,table,slot,...args);
 }
 const free=raw=>{if(!nil(raw))call('freeNativePetConstruction',raw);};
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(raw)){heap(raw).bytes(raw).fill(0);return raw;}const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native admission allocation failed'),{nativeCode:error.code});}
 function unavailableLoaded(index){
  const selected=info(index);
  for(let i=global('global66a860')-1;i>=0;i--){
   const actor=pointers(global('global66a85c'))[i];if(nil(actor))continue;
   if(!(Number(virtual(actor,actor.execution.field0,0x10))&255))continue;
   const live=pointers(global('global66a85c'))[i];
   if(live.execution.field4b64===selected&&(Number(virtual(live,live.execution.field0,0x68))&255))return true;
  }
  return false;
 }
 const links=createNativeReferenceLink(world);
 function assignInfo(reference,target){
  if(reference.fieldc!==target){links.detach(reference);reference.fieldc=target;if(!nil(target))links.link(reference,target.field1408);}
 }
 function scratch(owner){const h=heap(owner),bytes=call('getNativeWorldAdmissionStackBytes',0x84);if(!(bytes instanceof Uint8Array)||bytes.length!==0x84)fail('0x84 automatic bytes');const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw);for(const o of [0,4,8,0x34,0x38,0x3c,0x40])views.pointers.add(o);return{h,raw,predicate:views.record(0,20),reference:views.record(0x34,16)};}
 function snapshot(index,output,provided=null){
  const automatic=provided?null:scratch(global('global66aa00')),predicate=provided??automatic.predicate;
  predicate.field8=predicate;predicate.field4=predicate;predicate.fieldc=0;predicate.field0=admissionPredicateTable;predicate.field10=index;
  const dispose=()=>createNativeWorldFrameOutput(world).destroyPredicate(predicate);
  let retiring=false;
  try{const result=snapshotRows(output,predicate);retiring=true;dispose();if(automatic)automatic.h.releaseStackStorage(automatic.raw);return result;}
  catch(error){if(Number.isInteger(error?.nativeCode)){if(!retiring)dispose();if(automatic)automatic.h.releaseStackStorage(automatic.raw);}throw error;}
 }
 function snapshotRows(output,predicate){
  const count=global('global66a860');
  if(count===0)return 0;
  const capacity=Math.max(output.field4*2,output.field4+count);
  if(capacity>output.field8){const old=output.field0;output.field8=capacity;output.field0=allocate(capacity*4);for(let i=0;i<output.field4;i++)pointers(output.field0)[i]=pointers(old)[i];free(old);}
  const before=output.field4;
  for(let i=0;i<global('global66a860');i++){
   const actor=pointers(global('global66a85c'))[i];
   if(nil(actor)||(Number(virtual(actor,actor.execution.field0,0x68))&255))continue;
   //4ca630 invokes IsPet once after the unavailable predicate, then8fc(1).
   const invert=predicate.fieldc===2,table=predicate.field0;let accepted;
   if(table===admissionPredicateTable){accepted=(Number(virtual(actor,actor.execution.field0,0x10))&255)!==0;if(accepted){const found=virtual(actor,actor.execution.field0,0x8fc,1);accepted=predicate.field10===found;}}
   else accepted=Number(call('invokeNativeWorldAdmissionPredicate',predicate,table,0x14,actor,0))&255;
   if(Boolean(accepted)===invert)continue;
   const source=global('global66a85c');
   if(output.field4+1>output.field8){const old=output.field0;output.field8=Math.max(1,output.field4+1,output.field8*2);output.field0=allocate(output.field8*4);for(let j=0;j<output.field4;j++)pointers(output.field0)[j]=pointers(old)[j];free(old);}
   const at=output.field4++;pointers(output.field0)[at]=null;pointers(output.field0)[at]=pointers(source)[i];
  }
  return output.field4-before;
 }
 function restore(actor){
  const s=actor.execution;
  if(s.flag3e0c){s.flag3e0c=0;s.flag32a0=0;s.flag490f=1;s.flage4c=1;createNativeFudgerControls(actor,world).setFudgerNow(0xe18,0);s.flagf04=1;createNativeFudgerControls(actor,world).setFudgerNow(0xed0,0);}
  const manager=s.field3d50;if(!manager.flag20)manager.flag20=1;
  createNativeSceneMembership(world).addToCurrent(global('global66a810'),actor,-1);
  virtual(actor,s.field0,0x91c);
 }
 function load(index,automatic){
  const row=descriptor(index),raw=createNativeDownloadLoading(world,automatic.h).load(0,row.field202,row.field308);
  const actor=nil(raw)?null:knownPet(raw.execution?.field0)?raw:call('castNativeWorldAdmissionPet',raw);
  if(nil(actor))return null;
  try{
   const old=actor.execution.field4b64;if(!nil(old))(world.invokeNativeWorldAdmissionInfoVirtual===undefined?createNativePetzInfoDestruction(world).invoke:(...args)=>call('invokeNativeWorldAdmissionInfoVirtual',...args))(old,old.field0,0,1);
   const r=automatic.reference;r.field8=r;r.field4=r;r.fieldc=null;r.field0=infoReferenceTable;
   try{assignInfo(r,info(index));assignInfo(actor.execution.field4b58,r.fieldc);}catch(error){if(Number.isInteger(error?.nativeCode)){r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);}throw error;}
   r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);
   const table=actor.execution.field0;virtual(actor,table,0x468,descriptor(index),1);
   actor.execution.field39a8|=0x200;
   return actor;
  }catch(error){
   if(!Number.isInteger(error?.nativeCode))throw error;
   virtual(actor,actor.execution.field0,0,1);
   const value=global('global6696c0');world.global6696c0=0;world.global6696c4=value;
   return null;
  }
 }
 // Port tool (Tools > Breed, browser-breed-tool.js): the load above by itself, for a roster pet that stays in the Case.
 // The loaded pet (marked +39a8 0x200, so the game never saves it), or null.
 function loadUnsaved(index){
  const automatic=scratch(global('global66aa00'));
  try{const actor=load(index,automatic);automatic.h.releaseStackStorage(automatic.raw);return actor;}
  catch(error){if(Number.isInteger(error?.nativeCode))automatic.h.releaseStackStorage(automatic.raw);throw error;}
 }
 function admit(index,startup){
  if(shell().field274!==0&&unavailableLoaded(index))return;
  if(!nil(shell())&&shell().flag2b!==0){
   const selected=info(index);
   if(nil(selected.field5bc10)&&nil(selected.field5bb90)&&!selected.flag5bbb2){
    if(shell().flag11)return;
    const output={field0:allocate(0),field4:0,field8:0};let automatic=null;
    try{
     automatic=scratch(global('global66aa00'));
     if(snapshot(index,output,automatic.predicate)===1)restore(pointers(output.field0)[0]);
     else load(index,automatic);
     free(output.field0);if(automatic)automatic.h.releaseStackStorage(automatic.raw);
    }catch(error){if(Number.isInteger(error?.nativeCode)){free(output.field0);if(automatic)automatic.h.releaseStackStorage(automatic.raw);}throw error;}
   }
   return;
  }
  if(call('getNativeApplicationGlobals').flag10&&shell().flag2b===0)return;
  if(shell().field274===0){const id=((index+3000)<<16)>>16;call('insertNativeAdoptionPet4ddfe0',global('global66aacc'),id,startup.field0!==-1,0);return;}
  if(descriptor(index).field314&0xc00||info(index).flag5bbb2)return;
  const automatic=scratch(global('global66aa00')),r=createNativePetStartupWorldReferences(world).caseReference(automatic.reference);
  try{const actor=r.fieldc;virtual(actor,actor.execution.field0,0x2dc,(descriptor(index).field0<<16)>>16,startup.field0!==-1,0,0);r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(r);automatic.h.releaseStackStorage(automatic.raw);}
  catch(error){if(Number.isInteger(error?.nativeCode)){links.destroy(r,0);automatic.h.releaseStackStorage(automatic.raw);}throw error;}
 }
 return{admit,unavailableLoaded,snapshot,restore,loadUnsaved};
}
