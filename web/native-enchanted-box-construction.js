import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from './native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeReferenceHeadDestruction,NATIVE_REFERENCE_HEAD_VTABLE} from './native-reference-head-destruction.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from './native-enchanted-box-resource-inventory.js';
const projected=new WeakSet(),modules=new WeakMap(),roots=new WeakSet(),hosts=new WeakSet(),banners=new WeakSet(),films=new WeakSet();
export const isNativeEnchantedBoxTable=t=>roots.has(t);
export const isNativeEnchantedBoxHostTable=t=>hosts.has(t);
export const isNativeEnchantedBoxBannerTable=t=>banners.has(t);
export const isNativeEnchantedBoxFilmTable=t=>films.has(t);
export function nativeEnchantedBoxTables(module){
 const source=inventory[0];if(module?.container!==source.container||module.sha256!==source.sha256)throw Error('Native Enchanted Box requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(0x65a8),host:t(0x6574),member:t(0x6564),head:t(0x6554),secondary:t(0x694c),film:t(0x68d0),texture:t(0x68ac),vb:Object.freeze({module,rva:0x68a0,field0:-0x130,field4:0x3bc0}),hostVb:Object.freeze({module,rva:0x6898,field0:-4,field4:0x8bc})});modules.set(module,row);roots.add(row.root);hosts.add(row.host);banners.add(row.member);films.add(row.film);}return modules.get(module);
}
// PetzNew463f60: nonempty zeroed platform allocation, even for a zero-byte request.
export function allocateNativeEnchantedBox(world,size){
 const raw=world.allocateNativePetConstruction(Math.max(size>>>0,1));if(raw?.then)throw Error('Native Enchanted Box requires synchronous allocation.');
 if(raw!==null&&raw!==0){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
 const state=world.getRawMemoryErrorState();state.parameter=String(size|0);state.code=1;world.reportRawMemoryDiagnostic(0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Enchanted Box allocation failure.'),{nativeCode:state.code});
}
// Original Enchanted Box constructor1110..1293, including ToySprite4eb7d0,
// the zero-capacity song vector and EH4f00/4f1e over the live automatic receiver.
export function createNativeEnchantedBoxConstruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Enchanted Box construction requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Enchanted Box construction requires synchronous ${name}.`);return result;};
 function view(raw){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x3cfc)throw Error('Native Enchanted Box requires actual0x3cfc allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo');if(projected.has(actor))return actor;const s=actor.execution,v=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0x3c60,0x3ce0,0x3cf0,0x3cf4,0x3cf8])v.pointers.add(offset);
  const tail=v.record(0x3c60,0x90),head=v.record(0x3cf0,12);
  for(let offset=0x3c60;offset<0x3cf0;offset+=4){const key=`field${offset.toString(16)}`,relative=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,key,{configurable:true,get:()=>tail[relative],set:value=>{tail[relative]=value;}});}
  for(const offset of [0x3c90,0x3c91,0x3cb4,0x3cdc]){const key=`flag${offset.toString(16)}`,relative=`flag${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,key,{configurable:true,get:()=>tail[relative],set:value=>{tail[relative]=value;}});}
  Object.defineProperty(s,'field3cf0',{configurable:true,value:head});projected.add(actor);
  return actor;
 }
 function construct(raw,module,virtualBase=1){
  const t=nativeEnchantedBoxTables(module),heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x3cfc)throw Error('Native Enchanted Box requires actual0x3cfc allocation.');
  const actor=view(raw),s=actor.execution,head=s.field3cf0;
  const bytes=call('getNativeEnchantedBoxConstructionStackBytes',actor,8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native Enchanted Box requires actual8-byte constructor automatic storage.');
  const frame=heap.registerStackStorage(bytes),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);heap.writePointer(frame,4,actor);data.setInt32(0,0,true);let state=-1;
  try{
   if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;data.setInt32(0,1,true);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_REFERENCE_HEAD_VTABLE;state=0;}
   createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);state=1;
   s.field3ce0=null;s.field3ce4=0;s.field3ce8=0;s.field3ce0=allocateNativeEnchantedBox(world,0);
   const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(vb.field4+0x130).toString(16)}`].field0=t.head;
   for(const offset of [0x365c,0x365d,0x365e,0x3660,0x366a])s[`flag${offset.toString(16)}`]=1;s.field366c=5;
   s.flag3c90=0;s.flag3c91=0;
   for(const offset of [0x3c94,0x3c98,0x3c9c,0x3ca0,0x3ca4,0x3ca8,0x3cac,0x3cb0])s[`field${offset.toString(16)}`]=0;
   s.flag3cb4=0;for(const offset of [0x3cb8,0x3cbc,0x3cc0,0x3ccc])s[`field${offset.toString(16)}`]=0;
   s.field3cd0=100;s.field3cd4=0;s.field3cd8=0;s.flag3cdc=0;
  }catch(error){
   if(Number.isInteger(error?.nativeCode)){
    const live=()=>{const saved=heap.readPointer(frame,4);return saved instanceof Uint8Array?view(saved):saved;};
    if(state>=1){const saved=live();if(world.destroyNativeEnchantedBoxToyBase!==undefined)call('destroyNativeEnchantedBoxToyBase',saved);else createNativeFamilyRoomToyDestruction(world).destroyToy(saved);}
    if(state>=0&&(data.getInt32(0,true)&1))createNativeReferenceHeadDestruction(world).destroy(live().execution.field3cf0);
    heap.releaseStackStorage(frame);
   }throw error;
  }
  heap.releaseStackStorage(frame);return actor;
 }
 return{construct,view};
}
