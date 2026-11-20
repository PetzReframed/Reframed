import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,nativeReferenceRow} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
export const NATIVE_SPRITE_BOUNDARY_TABLE=Object.freeze({address:0x5b6ffc});
const headTable=Object.freeze({address:0x5a76d0});
// Boundary4c6b50/4c6c00, scalar deleting4c6be0 and Alpo.SetBoundary4a7cd0.
// Replacing a boundary deletes the old owner before publishing the new one.
export function createNativeSpriteBoundary(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sprite boundary requires ${n}.`);return world[n](...a);},links=createNativeReferenceLink(world),nil=x=>x===null||x===0;
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function project(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==48)throw Error('Native sprite boundary requires shared48-byte receiver.');const v=createNativeHeapRecordViews(heap,raw);for(const o of [0,4,8,0x1c,0x2c])v.pointers.add(o);return v.record(0,48);}
 function retireHead(owner){owner.field0=headTable;while(owner.field4!==owner)links.unlink(owner.field4);owner.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(owner);}
 function construct(raw,rect,firstFlag,secondFlag){const b=project(raw);b.field8=b;b.field4=b;b.field0=headTable;
  try{b.fieldc=rect.field0;b.field10=rect.field4;b.field14=rect.field8;b.field18=rect.fieldc;b.field1c=null;b.field20=0;b.field24=0;const p=call('allocateNativePetConstruction',1);if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Boundary allocation failed'),{nativeCode:e.code});}nativeRuntimeMemoryFor(p).bytes(p).fill(0);b.field1c=p;b.flag29=secondFlag;b.field2c=null;b.flag28=firstFlag;b.field0=NATIVE_SPRITE_BOUNDARY_TABLE;return b;
  }catch(e){if(Number.isInteger(e?.nativeCode))retireHead(b);throw e;}
 }
 function destroy(b,flags=0){let stage=0;try{const count=b.field20,raw=b.field1c;if(count){for(let i=0;i<count;i++){const row=nativeReferenceRow(raw,i);if(world.invokeNativeBoundaryReferenceDestructor)call('invokeNativeBoundaryReferenceDestructor',row,row.field0,8,0);else links.destroy(row,0);}}
   const allocation=b.field1c;if(!nil(allocation)){free(allocation);b.field1c=null;}b.field0=headTable;stage=1;while(b.field4!==b)links.unlink(b.field4);b.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(b);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===0)retireHead(b);else{b.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(b);}}throw e;}
  if(Number(flags)&1)free(b);return b;
 }
 function replace(actor,boundary){const s=actor.execution??actor,old=s.field3678;if(!nil(old)){const t=old.field0;if(t===NATIVE_SPRITE_BOUNDARY_TABLE)destroy(old,1);else call('invokeUnknownNativeBoundaryVirtual',old,t,8,1);s.field3678=null;}s.field3678=boundary;}
 // SetRect4c6cc0 captures left once, but reloads the other input coordinates
 // after each preceding store. This matters when the input aliases this owner.
 function setRectangle(b,rect){const left=rect.field0;
  if(b.fieldc!==left||b.field10!==rect.field4||b.field14!==rect.field8||b.field18!==rect.fieldc){
   b.fieldc=left;b.field14=rect.field8;b.field10=rect.field4;b.field18=rect.fieldc;
   for(let i=0;i<b.field20;i++){const raw=b.field1c,heap=nativeRuntimeMemoryFor(raw),target=heap.readPointer(raw,i*16+12);if(!nil(target)){
    const table=target.execution?.field0??target.field0??nativeRuntimeMemoryFor(target)?.readPointer(target,0);
    // Pet/Cat/Dog and all 32 shipped breeds inherit FixLedgeMove4ad580:
    // RET4, with no receiver writes. Other classes still need explicit dispatch.
    if(world.invokeNativeBoundaryTargetVirtual!==undefined||!(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))call('invokeNativeBoundaryTargetVirtual',target,table,0x1e8,b);
   }}
  }
  const heap=nativeRuntimeMemoryFor(b),owner=heap.owner(b),offset=heap.bytes(b).byteOffset-heap.bytes(owner).byteOffset;return createNativeHeapRecordViews(heap,owner).record(offset+12,16);
 }
 return{construct,destroy,replace,setRectangle};
}
