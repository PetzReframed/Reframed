import {nativeFamilyRoomBackgroundKind,nativeFamilyRoomBackgroundTables} from './native-family-room-background.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeOptionWriting} from './native-option-writing.js';
// Verified Family Room deleting wrappers1720/2a50/1200/31f0 and their bodies.
// Background/foreground persist one byte before inherited Alpo destruction.
export function createNativeFamilyRoomBackgroundDestruction(world){
 const fail=n=>{throw Error(`Native Family Room destruction requires ${n}.`);},call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 function destroy(actor,capturedTable=actor.execution.field0){const s=actor.execution,kind=nativeFamilyRoomBackgroundKind(capturedTable);if(!kind)fail('canonical original child');const heap=nativeRuntimeMemoryFor(actor),table=nativeFamilyRoomBackgroundTables(capturedTable.module,kind),head=s[`field${(s.field130.field4+0x130).toString(16)}`];
  const base=()=>world.destroyNativeFamilyRoomAlpo===undefined?createNativeAlpoDestruction(world).destroy(actor):call('destroyNativeFamilyRoomAlpo',actor);
  let raw=null;if(kind==='background'||kind==='foreground'){const bytes=call('getNativeFamilyRoomDestructionStackBytes',actor,0x104);if(!(bytes instanceof Uint8Array)||bytes.length!==0x104)fail('actual260-byte automatic storage');raw=heap.registerStackStorage(bytes);heap.writePointer(raw,0,actor);}
  s.field0=table.root;s.field3430.field0=table.host;s.field364c.field0=table.member;head.field0=table.head;
  if(raw){try{const b=heap.bytes(s),view=new DataView(b.buffer,b.byteOffset,b.length),nameBytes=b.subarray(0x3696),end=nameBytes.indexOf(0);if(end<0)fail('terminated sprite name');const name=String.fromCharCode(...nameBytes.subarray(0,end)),key=`${name} ${view.getInt16(0x3694,true)}'s ${kind==='background'?'Burn':'Open'}`,text=heap.bytes(raw,4,256);if(key.length>=text.length)fail('bounded original option name');text.set(Uint8Array.from(key+'\0',c=>c.charCodeAt(0)));const value=heap.bytes(heap.owner(s),kind==='background'?0x3c70:0x3c60,1);if(world.writeNativeFamilyRoomBackgroundOption===undefined)createNativeOptionWriting(world).write(world.global6658d0,text,value,1,3);else call('writeNativeFamilyRoomBackgroundOption',world.global6658d0,text,value,1,3);
   }catch(error){if(Number.isInteger(error?.nativeCode)){base();heap.releaseStackStorage(raw);}throw error;}}
  try{base();if(raw)heap.releaseStackStorage(raw);}catch(error){if(raw&&Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function deleteActor(actor,flags,capturedTable=actor.execution.field0){destroy(actor,capturedTable);const s=actor.execution,head=s[`field${(s.field130.field4+0x130).toString(16)}`];createNativeReferenceHeadDestruction(world).destroy(head);if(flags&1)call('freeNativePetConstruction',actor);return actor;}
 return{destroy,deleteActor};
}
