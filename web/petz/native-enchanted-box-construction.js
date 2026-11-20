import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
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
// The Haunted Box (Toyz/Haunted Box.toy, Sprite_HBox_A1) is the Enchanted Box's class: its tables
// match the Enchanted Box's in every inherited slot and in the bodies the two modules share, so it
// joins these table sets. Its own layout (0x3cec bytes, song vector +3cd0, reference head +3ce0)
// and bodies are in native-haunted-box.js. Its root 696c, Host 6938, member 6928, head 6918,
// secondary XDownload 6ce0, film 690c/68e8, vbtables 6c64 (-0x130, 0x3bb0) and 6c5c (-4, 0x8ac).
const VARIANTS={'Toyz/Enchanted Box.toy':{haunted:false,root:0x65a8,host:0x6574,member:0x6564,head:0x6554,secondary:0x694c,film:0x68d0,texture:0x68ac,vb:[0x68a0,0x3bc0],hostVb:[0x6898,0x8bc]},
 'Toyz/Haunted Box.toy':{haunted:true,root:0x696c,host:0x6938,member:0x6928,head:0x6918,secondary:0x6ce0,film:0x690c,texture:0x68e8,vb:[0x6c64,0x3bb0],hostVb:[0x6c5c,0x8ac]}};
const LAYOUTS={false:{size:0x3cfc,end:0x3cf0,vector:0x3ce0,flags:[0x3c90,0x3c91,0x3cb4,0x3cdc],pointers:[0x3c60,0x3ce0]},true:{size:0x3cec,end:0x3ce0,vector:0x3cd0,flags:[0x3c90,0x3c91,0x3cb4],pointers:[0x3c60,0x3cc4,0x3ccc,0x3cd0]}};
const haunted=new WeakSet(),statics=new WeakMap();
export const isNativeHauntedBoxTable=t=>haunted.has(t);
// The constructor's layout for a verified module (or its live root table).
export const nativeEnchantedBoxLayout=moduleOrTable=>LAYOUTS[VARIANTS[(moduleOrTable?.module??moduleOrTable)?.container]?.haunted===true];
export function nativeEnchantedBoxTables(module){
 const source=inventory.find(row=>row.container===module?.container),v=VARIANTS[module?.container];if(!source||!v||module.sha256!==source.sha256)throw Error('Native Enchanted Box requires verified original module.');
 if(!modules.has(module)){const t=rva=>Object.freeze({module,rva}),row=Object.freeze({root:t(v.root),host:t(v.host),member:t(v.member),head:t(v.head),secondary:t(v.secondary),film:t(v.film),texture:t(v.texture),vb:Object.freeze({module,rva:v.vb[0],field0:-0x130,field4:v.vb[1]}),hostVb:Object.freeze({module,rva:v.hostVb[0],field0:-4,field4:v.hostVb[1]})});modules.set(module,row);roots.add(row.root);hosts.add(row.host);banners.add(row.member);films.add(row.film);if(v.haunted)for(const table of [row.root,row.host,row.member,row.head,row.film])haunted.add(table);}return modules.get(module);
}
// The Haunted Box's module data 10008994 (+3ccc points there; nothing reads it), one per heap.
export function nativeHauntedBoxStatic(module,heap){let m=statics.get(module);if(!m){m=new WeakMap();statics.set(module,m);}if(!m.has(heap))m.set(heap,heap.registerStaticStorage(new Uint8Array(4)));return m.get(heap);}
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
 function view(raw,layout){
  const heap=nativeRuntimeMemoryFor(raw),size=heap?heap.bytes(raw).length:0;layout??=size===0x3cec?LAYOUTS[true]:LAYOUTS[false];if(!heap||size!==layout.size)throw Error(`Native Enchanted Box requires actual0x${layout.size.toString(16)} allocation.`);
  const actor=createNativeActorStorage(heap,raw,'alpo');if(projected.has(actor))return actor;const s=actor.execution,v=createNativeHeapRecordViews(heap,raw),end=layout.end;
  for(const offset of [...layout.pointers,end,end+4,end+8])v.pointers.add(offset);
  const tail=v.record(0x3c60,end-0x3c60),head=v.record(end,12);
  for(let offset=0x3c60;offset<end;offset+=4){const key=`field${offset.toString(16)}`,relative=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,key,{configurable:true,get:()=>tail[relative],set:value=>{tail[relative]=value;}});}
  for(const offset of layout.flags){const key=`flag${offset.toString(16)}`,relative=`flag${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,key,{configurable:true,get:()=>tail[relative],set:value=>{tail[relative]=value;}});}
  Object.defineProperty(s,`field${end.toString(16)}`,{configurable:true,value:head});projected.add(actor);
  return actor;
 }
 // The Haunted Box constructor 100016e0..1000184b has the same shape: the vector at +3cd0, no
 // +3cc0/+3ccc clears or XSoundFX (+3cd0 is the vector), and +3ccc set to the module's 10008994.
 function construct(raw,module,virtualBase=1){
  const t=nativeEnchantedBoxTables(module),layout=nativeEnchantedBoxLayout(module),heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==layout.size)throw Error(`Native Enchanted Box requires actual0x${layout.size.toString(16)} allocation.`);
  const box=layout===LAYOUTS[true],actor=view(raw,layout),s=actor.execution,head=s[`field${layout.end.toString(16)}`],vector=`field${layout.vector.toString(16)}`,count=`field${(layout.vector+4).toString(16)}`,capacity=`field${(layout.vector+8).toString(16)}`;
  const bytes=call('getNativeEnchantedBoxConstructionStackBytes',actor,8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native Enchanted Box requires actual8-byte constructor automatic storage.');
  const frame=heap.registerStackStorage(bytes),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);heap.writePointer(frame,4,actor);data.setInt32(0,0,true);let state=-1;
  try{
   if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;data.setInt32(0,1,true);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=NATIVE_REFERENCE_HEAD_VTABLE;state=0;}
   createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);state=1;
   s[vector]=null;s[count]=0;s[capacity]=0;s[vector]=allocateNativeEnchantedBox(world,0);
   const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(vb.field4+0x130).toString(16)}`].field0=t.head;
   for(const offset of [0x365c,0x365d,0x365e,0x3660,0x366a])s[`flag${offset.toString(16)}`]=1;s.field366c=5;
   s.flag3c90=0;s.flag3c91=0;
   for(const offset of [0x3c94,0x3c98,0x3c9c,0x3ca0,0x3ca4,0x3ca8,0x3cac,0x3cb0])s[`field${offset.toString(16)}`]=0;
   if(box){s.flag3cb4=0;for(const offset of [0x3cb8,0x3cbc,0x3cc0])s[`field${offset.toString(16)}`]=0;s.field3ccc=nativeHauntedBoxStatic(module,heap);}
   else{s.flag3cb4=0;for(const offset of [0x3cb8,0x3cbc,0x3cc0,0x3ccc])s[`field${offset.toString(16)}`]=0;
    s.field3cd0=100;s.field3cd4=0;s.field3cd8=0;s.flag3cdc=0;}
  }catch(error){
   if(Number.isInteger(error?.nativeCode)){
    const live=()=>{const saved=heap.readPointer(frame,4);return saved instanceof Uint8Array?view(saved,layout):saved;};
    if(state>=1){const saved=live();if(world.destroyNativeEnchantedBoxToyBase!==undefined)call('destroyNativeEnchantedBoxToyBase',saved);else createNativeFamilyRoomToyDestruction(world).destroyToy(saved);}
    if(state>=0&&(data.getInt32(0,true)&1))createNativeReferenceHeadDestruction(world).destroy(live().execution[`field${layout.end.toString(16)}`]);
    heap.releaseStackStorage(frame);
   }throw error;
  }
  heap.releaseStackStorage(frame);return actor;
 }
 return{construct,view};
}
