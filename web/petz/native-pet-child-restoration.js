import {createNativePetNotices} from './native-pet-notices.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativePetChildFactory} from './native-pet-child-factory.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {createNativePetDestruction} from './native-pet-destruction.js';
import {createNativeBreedDeletion} from './native-breed-deletion.js';
import {createNativePetSavePreparation} from './native-pet-save-preparation.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Restore children4d1590..4d1a42.84 automatic bytes; nested typed catch
// destroys the loaded pet only during loading/rebinding (states1..3).
export function createNativePetChildRestoration(world){
 const call=(n,...a)=>{if(world[n]===undefined&&['isPetUpdateNoticeQueued','queuePetUpdateNotice','postPetUpdateMessage'].includes(n))return createNativePetNotices(world).hostServices[n](...a);if(typeof world[n]!=='function')throw Error(`Native child restoration requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native child restoration requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),native=e=>Number.isInteger(e?.nativeCode);
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 function owner(a,t,s,...args){if(world.invokeNativeChildRestorationVirtual!==undefined)return call('invokeNativeChildRestorationVirtual',a,t,s,...args);if(known(t)){if(s===0)return getNativeBreedVtableEvidence(t)?createNativeBreedDeletion(world).invoke(a,t,0,...args):createNativePetDestruction(world).deletePet(a,...args);if(s===0x6c)return createNativeActorRemoval(world).invoke(a,t,s,...args);if(s===0x38)return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args);return createNativePetChildFactory(world).virtual(a,t,s,...args);}return call('invokeUnknownNativeChildRestorationVirtual',a,t,s,...args);}
 function trait(a,slot,...args){const r=nativePetzInfoTraits(a.execution.field4b64.field9b0.field0)[8],t=r.field0;if(world.invokeNativeChildRestorationTrait!==undefined)return call('invokeNativeChildRestorationTrait',a,r,t,slot,...args);if((t?.address??t)===0x5a95bc)return createNativePetBiorhythmUpdate(world).traitVirtual(r,t,slot,...args);return call('invokeUnknownNativeChildRestorationTrait',r,t,slot,...args);}
 function restore(mother){const heap=nativeRuntimeMemoryFor(mother),bytes=call('getNativePetChildRestorationStackBytes',mother,84);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==84)throw Error('Native child restoration requires shared actor and84 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world);for(const o of[4,8,12,16,20,24,28,32,36])views.pointers.add(o);const ref=views.record(20,16),empty=views.record(4,16),vector=views.record(36,12),point=views.record(48,8),status=views.record(56,4);let active=-1,loaded=null,pendingChild=null,changed=0;
  const globals=()=>call('getPetLifecycleGlobals',mother),read=(p,o)=>new DataView(heap.bytes(p,o,4).buffer,heap.bytes(p,o,4).byteOffset,4).getInt32(0,true),write=(p,o,v)=>{const b=heap.bytes(p,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);},free=p=>call('freeNativePetConstruction',p);
  function append(value){let n=(vector.field4+1)|0,cap=vector.field8;if(n>cap){const old=vector.field0,grown=Math.max(n,Math.max((cap<<1)|0,1));vector.field8=grown;const fresh=call('allocateNativePetConstruction',(grown<<2)>>>0),initial=vector.field4;vector.field0=fresh;heap.bytes(fresh,0,(initial>>>0)*4).fill(0);const count=vector.field4,dst=vector.field0;for(let i=0;i<count;i++)write(dst,i*4,read(old,i*4));if(!nil(old))free(old);}n=vector.field4;const base=vector.field0;vector.field4=(n+1)|0;write(base,n*4,0);write(base,n*4,value);}
  function assign(r,target){if(target!==r.fieldc){if(r.field4!==r)links.detach(r);r.fieldc=target;if(!nil(target)){const t=r.field0;if(t?.address===0x5a79ec)links.link(r,target.field1408);else call('invokeNativeChildRestorationReference',r,t,4,target.field1408);}}}
  function retire(r,state){const next=r.field4;active=state;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==r)links.detach(r);}
  function release(){const old=vector.field0;if(!nil(old))free(old);}
  try{vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);active=0;vector.field4=0;
   for(let o=0x178;o<0x18c;o+=4)globals()['field'+o.toString(16)]=-1;const motherIndex=owner(mother,mother.execution.field0,0x8fc,1);globals().field178=motherIndex;
   for(let index=0;index<mother.execution.field4b64.field5bb8c;index++){
    globals()['field'+(0x17c+index*4).toString(16)]=-1;
    const childKey='field'+(0x5bc04+index*16).toString(16);if(nil(mother.execution.field4b64[childKey].fieldc))continue;
    let found=0,offset=0;for(;found<world.global66aa04;found++,offset+=0x430){const capturedInfo=mother.execution.field4b64,base=world.global66aa00,saved=capturedInfo[childKey].fieldc,guid=saved.field5bbb4.field1c,equal=call('uuidEqual',guid,nativeLoadInfoRows(base)[offset/0x430].field320,status);if(equal!==0){const count=vector.field4;let used=0;if(count>0){const p=vector.field0;for(let i=0;i<count;i++)if(read(p,i*4)===found)used=1;}if(!used){append(found);break;}}}
    active=1;const row=nativeLoadInfoRows(world.global66aa00)[found],selector=row.field308,path=row.field202,download=use('loadNativeChildDownload463600',(k,p,s)=>createNativeDownloadLoading(world,heap).load(k,p,s),0,path,selector);loaded=nil(download)?null:known(download.execution?.field0)?download:call('castNativePetChildDownload',download,0,0x63bf48,0x6477a0,0);pendingChild=loaded;
    const previous=loaded.execution.field4b64;if(!nil(previous))use('deleteNativeRestoredChildInfo',(p,t)=>createNativePetzInfoDestruction(world).invoke(p,t,0,1),previous,previous.field0);
    ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;active=2;const roster=world.global66aa10,rosterHeap=nativeRuntimeMemoryFor(roster);assign(ref,rosterHeap.readPointer(roster,found*16+12));const info=ref.fieldc;active=3;assign(loaded.execution.field4b58,info);retire(ref,1);
    const table=loaded.execution.field0;loaded.execution.flag4918=1;owner(loaded,table,0x468,nativeLoadInfoRows(world.global66aa00)[found],0);owner(loaded,loaded.execution.field0,0x474,243);
    const current=loaded.execution.field4b64,ancestry=current.field5bbb4,sex=current.flag5bbb0;ancestry.flag31=sex;mother.execution.field4900=loaded.execution.field3694;if((loaded.execution.field4902<<16>>16)<0)loaded.execution.field4902=mother.execution.field3694;
    active=0;if(found<0)trait(loaded,16,15);const age=trait(loaded,12);
    // Original-bug fix (petz/pets/bugs/original/grown-litter-called-in-another-room-goes-to-an-empty-nursery.md): 4d1590
    // gave only the parent Pet +6c(1) and left the newly independent child sprites to be put away and saved by the
    // Nursery's entry (100023ff..1000241c). Without that Nursery trip, retire loaded here as well.
    if(age>=12){changed=1;loaded.execution.flag3ea1=0;loaded.execution.flag4918=0;empty.field8=empty;empty.field4=empty;empty.fieldc=null;empty.field0=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;const destination=mother.execution.field4b64[childKey];if(!nil(destination.fieldc)){if(destination.field4!==destination)links.detach(destination);destination.fieldc=null;}retire(empty,0);mother.execution.field4900=-1;const liveRoster=world.global66aa10,liveHeap=nativeRuntimeMemoryFor(liveRoster);liveHeap.readPointer(liveRoster,found*16+12).flag5bbb2=0;use('prepareNativePetsForSave4d9f00',()=>createNativePetSavePreparation(world).prepare());owner(mother,mother.execution.field0,0x474,243);const adopted=owner(loaded,loaded.execution.field0,0x8fc,1);globals()['field'+(0x17c+index*4).toString(16)]=adopted;owner(mother,mother.execution.field0,0x6c,1);owner(loaded,loaded.execution.field0,0x6c,1);loaded=null;pendingChild=null;continue;}
    if(!nil(loaded)){const s=loaded.execution;s.flag4917=1;s.field4b64.flag5bbb2=1;s.flag3ea1=1;s.flag3e0c=0;s.flag4918=1;const sample=randomSample(()=>call('nextRandom')),captured=s.field0,x=((sample>>2)%700)+250;owner(loaded,captured,0x38,point,x,500);s.flag3ea1=1;s.flag4918=1;}loaded=null;
   }
   if(changed){if(call('isPetUpdateNoticeQueued',mother)){const index=globals().field178;for(const o of[0,4,8])views.pointers.delete(o);const notice=views.record(0,20);notice.field0=11;notice.field8=index;call('queuePetUpdateNotice',mother,notice);}else{const index=globals().field178,shell=call('getScriptCallbackGlobals',mother);call('postPetUpdateMessage',mother,shell.field540,0x864,0x84a50000,index);}}
   active=-1;release();heap.releaseStackStorage(raw);
  }catch(error){if(native(error)){try{if(active===2||active===3)links.destroy(ref,0);if(active>=1&&active<=3&&!nil(pendingChild))owner(pendingChild,pendingChild.execution.field0,0,1);}finally{if(active>=0)release();heap.releaseStackStorage(raw);}}throw error;}
 }
 return{restore,owner,trait};
}
