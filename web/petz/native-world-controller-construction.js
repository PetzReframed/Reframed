import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeSocialCandidateQuery} from './native-social-candidate-query.js';
import {createNativeReferenceLink,NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE} from './native-reference-link.js';
export const NATIVE_WORLD_CONTROLLER_TABLE=Object.freeze({address:0x5bdcb4});
export {NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE} from './native-reference-link.js';
// 4f1fe0 owns the five global references, not the Shell receiver used by4f3550.
export function createNativeWorldControllerConstruction(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native world controller requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native world controller requires synchronous ${name}.`);return value;};
 const rows=createNativeSocialCandidateQuery(world),adapter=Object.create(world);
 const links=createNativeReferenceLink(adapter);
 adapter.linkBallStateResource=(row,table,target,offset)=>{if(table!==NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE)return call('linkBallStateResource',row,table,target,offset);links.link(row,call('resolveReferenceLinkHead',target,offset));};
 function bind(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<12)throw Error('Native world controller requires shared static vector storage.');for(const [name,offset] of [['global66a7c0',0],['global66a7c4',4],['global66a7c8',8]])Object.defineProperty(world,name,{configurable:true,enumerable:true,get:()=>offset===0?heap.readPointer(raw,0):new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset+offset,4).getInt32(0,true),set:value=>{if(offset===0)heap.writePointer(raw,0,value);else new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset+offset,4).setInt32(0,value,true);}});return raw;}
 function constructRows(raw,start,count){const heap=nativeRuntimeMemoryFor(raw);heap.bytes(raw,start*16,count*16).fill(0);for(let i=0;i<count;i++){const row=rows.refAt(raw,start+i);row.field8=row;row.field4=row;row.fieldc=null;row.field0=NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE;}}
 function retire(raw,start,count){for(let i=0;i<count;i++){const row=rows.refAt(raw,start+i),table=row.field0;if(table===NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE)links.destroy(row,0);else call('invokeNativeWorldControllerReferenceVirtual',row,table,8,0);}}
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const state=call('getRawMemoryErrorState');state.parameter=String(size|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native world controller allocation failed'),{nativeCode:state.code});}
 function construct(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<4)throw Error('Native world controller requires shared receiver.');heap.writePointer(raw,0,NATIVE_WORLD_CONTROLLER_TABLE);for(const name of ['global66a7c0','global66a7c4','global66a7c8'])if(world[name]===undefined)throw Error(`Native world controller requires ${name}.`);
  if(world.global66a7c8<5){const capacity=Math.max(1,(world.global66a7c8*2)|0,5),old=world.global66a7c0;world.global66a7c8=capacity;const next=allocate(capacity<<4),count=world.global66a7c4;world.global66a7c0=next;constructRows(next,0,count);const copied=world.global66a7c4,destination=world.global66a7c0;for(let i=0;i<copied;i++)links.assign(rows.refAt(destination,i),rows.refAt(old,i).fieldc);const retired=world.global66a7c4;if(!nil(old)){retire(old,0,retired);call('freeNativePetConstruction',old);}}
  const count=world.global66a7c4;if(count<5)constructRows(world.global66a7c0,count,5-count);else if(count>5)retire(world.global66a7c0,5,count-5);world.global66a7c4=5;return raw;
 }
 // CRT4caa10 allocates capacity without constructing any reference rows.
 function initializeStatic(raw){bind(raw);world.global66a7c0=null;world.global66a7c4=0;world.global66a7c8=5;world.global66a7c0=allocate(0x50);call('registerNativeExitHandler',exitStatic);return raw;}
 //4caa40 reloads the live allocation after the rows' virtual destruction.
 function exitStatic(){const count=world.global66a7c4,raw=world.global66a7c0;retire(raw,0,count);const current=world.global66a7c0;if(!nil(current)){call('freeNativePetConstruction',current);world.global66a7c0=null;}}
 return{bind,construct,initializeStatic,exitStatic,refAt:rows.refAt};
}
