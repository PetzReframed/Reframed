import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,createNativeFixedLink} from './native-actor-storage.js';
import {createNativeCaseConstruction} from './native-case-construction.js';
import {createNativeCaseInitialization} from './native-case-initialization.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativePetStartupWorldReferences,NATIVE_CASE_REFERENCE_TABLE} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';

// Static owner66ab48 (4e0920/4e50f0), publication4e09c0 and the Case
// portion of Oberon construction4ccb8c..4ccc01. The caller supplies the real
// 16-byte global allocation; startup uses a separate caller stack reference.
const globalReferences=new WeakMap();
export function createNativeCaseStartup(world,storage){
 const heap=nativeRuntimeMemoryFor(storage);if(!heap||heap.bytes(storage).length!==16)throw Error('Native Case startup requires 16-byte shared global storage.');
 let references=globalReferences.get(heap);if(!references){references=new Map();globalReferences.set(heap,references);}const owner=heap.owner(storage);let reference=references.get(owner);if(!reference){const view=createNativeHeapRecordViews(heap,storage);reference=createNativeFixedLink(view,0);references.set(owner,reference);}const links=createNativeReferenceLink(world),nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case startup requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Case startup requires synchronous ${n}.`);return r;};
 function bind(){
  Object.defineProperties(world,{
   global66ab48:{configurable:true,get:()=>reference.field0,set:x=>{reference.field0=x;}},
   global66ab4c:{configurable:true,get:()=>reference.field4,set:x=>{reference.field4=x;}},
   global66ab50:{configurable:true,get:()=>reference.field8,set:x=>{reference.field8=x;}},
   global66ab54:{configurable:true,get:()=>reference.fieldc,set:x=>{reference.fieldc=x;}},
  });
  return reference;
 }
 function exit(){return links.destroy(reference,0);}
 function initialize(){reference.field8=reference;reference.field4=reference;reference.fieldc=null;reference.field0=NATIVE_CASE_REFERENCE_TABLE;bind();call('registerNativeExitHandler',exit);return reference;}
 function publish(target){if(target===reference.fieldc)return;const next=reference.field4;if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;reference.field8=reference;reference.field4=reference;}reference.fieldc=target;if(!nil(target)){const offset=(target.field130.field4+0x130)|0,head=call('resolveReferenceLinkHead',target,offset),table=reference.field0;if(table===NATIVE_CASE_REFERENCE_TABLE)links.link(reference,head);else call('invokeNativeCaseReferenceVirtual',reference,table,4,head);}}
 function start(){let allocation=null,pending=false,temp=null,local=null,stage=-1;try{
  allocation=call('allocateNativePetConstruction',0x43bc);if(!nil(allocation))heap.bytes(allocation).fill(0);pending=true;const actor=nil(allocation)?null:createNativeCaseConstruction(world).construct(allocation,1);pending=false;publish(actor);
  temp=heap.registerStackStorage(call('getNativeCaseStartupStackBytes',16));const v=createNativeHeapRecordViews(heap,temp);for(let o=0;o<16;o+=4)v.pointers.add(o);local=createNativePetStartupWorldReferences(world).caseReference(v.record(0,16));const captured=local.fieldc;stage=0;
  const id=world.mapNativeLoadInfoId?call('mapNativeLoadInfoId',1000):createNativeAlpoIdAllocation(captured,world).getUniqueId(1000);if(world.initializeNativeCase)call('initializeNativeCase',captured,id);else createNativeCaseInitialization(world).initialize(captured,id);
  const next=local.field4;stage=-1;local.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(next!==local)links.detach(local);heap.releaseStackStorage(temp);return actor;
 }catch(e){if(Number.isInteger(e?.nativeCode)){if(pending&&!nil(allocation))call('freeNativePetConstruction',allocation);if(stage===0)links.destroy(local,0);if(temp!==null)heap.releaseStackStorage(temp);}throw e;}}
 return{initialize,bind,publish,start,exit,reference};
}
