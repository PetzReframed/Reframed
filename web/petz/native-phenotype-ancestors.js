import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {createNativeLnzDestruction} from './native-lnz-destruction.js';
import {NATIVE_LNZ_VTABLES} from './native-lnz-construction.js';

export const NATIVE_PHENOTYPE_ANCESTOR_TABLE=Object.freeze({address:0x5aaa58});
export const NATIVE_PHENOTYPE_REFERENCE_TABLE=Object.freeze({address:0x5aaa44});
export const NATIVE_PHENOTYPE_WEAK_REFERENCE_TABLE=Object.freeze({address:0x5aaa68});
const baseCount=Object.freeze({address:0x5a9530}),headTable=Object.freeze({address:0x5a76d0});
// XPhenotype::AncestorList48a3c0/48a440, owning reference48a9a0/48aa20.
// The reference count belongs to the list; the intrusive link owns no allocation.
export function createNativePhenotypeAncestors(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native phenotype ancestors require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native phenotype ancestors require synchronous ${name}.`);return r;},nil=p=>p===null||p===0,native=e=>Number.isInteger(e?.nativeCode),address=t=>t?.address??t,links=createNativeReferenceLink(world),views=new WeakMap();
 const free=p=>call('freeNativePetConstruction',p),lists=new WeakMap();
 function context(raw){let c=views.get(raw);if(!c){const heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native phenotype ancestors require shared storage.');c=createNativeHeapRecordViews(heap,raw);views.set(raw,c);}return c;}
 function constructReference(ref){ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_PHENOTYPE_REFERENCE_TABLE;return ref;}
 function constructWeakReference(ref){ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_PHENOTYPE_WEAK_REFERENCE_TABLE;return ref;}
 function unlink(ref,table){if([0x5aaa44,0x5aaa68].includes(address(table))){links.detach(ref);const live=ref.field0;if(![0x5aaa44,0x5aaa68].includes(address(live)))call('releaseReferenceLink',ref,live);ref.fieldc=null;}else if(address(table)===0x5a76ac)links.detach(ref);else call('unlinkReferenceLink',ref,table);}
 function baseDestroy(head){head.field0=headTable;let ref=head.field4;try{while(ref!==head){const table=ref.field0;unlink(ref,table);ref=head.field4;}links.destroy(head,0);}catch(error){if(native(error))links.destroy(head,0);throw error;}}
 function prepareList(raw){let list=lists.get(raw);if(!list){const c=context(raw);for(const o of[4,8,16])c.pointers.add(o);list=c.record(0,28);lists.set(raw,list);lists.set(list,list);}return list;}
 function constructList(raw){const list=prepareList(raw);list.field8=list;list.field4=list;list.fieldc=0;list.field0=baseCount;list.field10=null;list.field14=0;list.field18=0;try{list.field10=call('allocateNativePetConstruction',0);}catch(error){if(native(error))baseDestroy(list);throw error;}list.field0=NATIVE_PHENOTYPE_ANCESTOR_TABLE;return list;}
 function deleteList(list,flags){let stage=0;try{const count=list.field14,pointer=list.field10;if(count!==0){const heap=nativeRuntimeMemoryFor(pointer),c=context(pointer);for(let i=0,remaining=count;remaining!==0;i++,remaining=(remaining-1)|0){const row=createNativeLnzStorage(heap,pointer,i*0x1e274,0x1e274,c),table=row.field0;if(table===NATIVE_LNZ_VTABLES.root||address(table)===0x5aa4a0)createNativeLnzDestruction(world).destroy(row);else call('invokeNativePhenotypeLnzDestructor',row,table,0,0);}}
   const live=list.field10;if(!nil(live)){free(live);list.field10=null;}list.field0=headTable;let ref=list.field4;stage=1;while(ref!==list){const table=ref.field0;unlink(ref,table);ref=list.field4;}links.destroy(list,0);stage=-1;
  }catch(error){if(native(error)){if(stage===0)baseDestroy(list);else if(stage===1)links.destroy(list,0);}throw error;}
  if(flags&1)free(list);return list;
 }
 function dispose(list){const table=list.field0;if(address(table)===0x5aaa58)return deleteList(list,1);return call('invokeNativePhenotypeAncestorVirtual',list,table,8,1);}
 function assign(ref,list){const previous=ref.fieldc;if(list!==previous){if(ref.field4!==ref){previous.fieldc=(previous.fieldc-1)|0;links.detach(ref);}ref.fieldc=list;if(!nil(list)){const table=ref.field0;if([0x5aaa44,0x5aaa68,0x5a76ac].includes(address(table))){if(ref.field4!==ref)unlink(ref,table);const next=list.field4;ref.field4=next;next.field8=ref;ref.field8=list;list.field4=ref;}else call('linkNativePhenotypeReference',ref,table,list);list.fieldc=(list.fieldc+1)|0;}if(!nil(previous)&&previous.fieldc<=0)dispose(previous);}return list;}
 function destroyReference(ref){ref.field0=NATIVE_PHENOTYPE_REFERENCE_TABLE;const previous=ref.fieldc;try{if(!nil(previous)){if(ref.field4!==ref){previous.fieldc=(previous.fieldc-1)|0;links.detach(ref);}ref.fieldc=null;if(previous.fieldc<=0)dispose(previous);}links.destroy(ref,0);}catch(error){if(native(error))links.destroy(ref,0);throw error;}}
 return{prepareList,constructList,deleteList,constructReference,constructWeakReference,assign,destroyReference};
}
