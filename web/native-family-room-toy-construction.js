import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
const fixed=address=>Object.freeze({address}),modules=new WeakMap(),roots=new WeakMap(),hosts=new WeakMap(),banners=new WeakSet();
export const NATIVE_TOY_BASE_TABLES=Object.freeze([0x5ab954,0x5ab920,0x5ab910,0x5ab900].map(fixed));
const base=NATIVE_TOY_BASE_TABLES;
const definitions={
 'Toyz/Cuckoo Clock.toy':{kind:'clock',size:0x3cac,head:0x3ca0,tables:[0x24a0,0x246c,0x245c,0x244c],vb:[0x2798,0x2790],exe:[0x5ad5ac,0x5ad578,0x5ad568,0x5ad558]},
 'Toyz/White Pillow.toy':{kind:'pillow',tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 'Toyz/Blue Pillow.toy':{kind:'pillow',tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 'Toyz/Wool Scratching Post.toy':{kind:'post',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b2098,0x5b2064,0x5b2054,0x5b2044]},
 'Toyz/Blue Dog Brush.toy':{kind:'brush',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]},
};
export const nativeFamilyRoomToyKind=table=>roots.get(table)??null;
export const nativeFamilyRoomToyHostKind=table=>hosts.get(table)??null;
export const isNativeFamilyRoomToyBannerTable=table=>banners.has(table);
export function nativeFamilyRoomToyTables(module){
 const d=definitions[module?.container],source=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container===module?.container);
 if(!d||module.sha256!==source?.sha256)throw Error('Native Family Room toy requires verified original module.');
 if(!modules.has(module)){const opaque=rva=>Object.freeze({module,rva}),t={root:opaque(d.tables[0]),host:opaque(d.tables[1]),member:opaque(d.tables[2]),head:opaque(d.tables[3]),vb:Object.freeze({module,rva:d.vb[0],field0:-0x130,field4:(d.head??0x3c68)-0x130}),hostVb:Object.freeze({module,rva:d.vb[1],field0:-4,field4:(d.head??0x3c68)-0x3434})};modules.set(module,t);roots.set(t.root,d.kind);hosts.set(t.host,d.kind);banners.add(t.member);}
 return modules.get(module);
}
// Exact module GetSprite inlined constructors and EXE Pillow4a0260,
// ScratchingPost4a0630, Brush495140, through ToySprite4eb7d0 and Alpo.
export function createNativeFamilyRoomToyConstruction(world){
 function constructBase(actor,virtualBase=0){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;
  if(!heap)throw Error('Native ToySprite base requires projected shared actor.');
  if(virtualBase!==0){
   const views=createNativeHeapRecordViews(heap,heap.owner(actor));for(const offset of [0x3c68,0x3c6c,0x3c70])views.pointers.add(offset);
   const head=views.record(0x3c68,12);Object.defineProperty(s,'field3c68',{configurable:true,value:head});
   s.field130=Object.freeze({address:0x5bc168,field0:-0x130,field4:0x3b38});s.field3434=Object.freeze({address:0x5bc160,field0:-4,field4:0x834});head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  }
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode)&&virtualBase!==0){const head=s.field3c68;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  s.field0=base[0];s.field3430.field0=base[1];s.field364c.field0=base[2];s[`field${(s.field130.field4+0x130).toString(16)}`].field0=base[3];s.field3c60=null;return actor;
 }
 function construct(raw,module){
  const tables=nativeFamilyRoomToyTables(module),d=definitions[module.container],heap=nativeRuntimeMemoryFor(raw);
  const headOffset=d.head??0x3c68;if(!heap||heap.bytes(raw).length!==(d.size??0x3c74))throw Error('Native Family Room toy requires actual0x3c74 or class-specific allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0x3c60,headOffset,headOffset+4,headOffset+8])views.pointers.add(offset);
  const tail=views.record(0x3c60,headOffset-0x3c60),head=views.record(headOffset,12);
  for(let offset=0x3c60;offset<headOffset;offset+=4){const local=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`field${offset.toString(16)}`,{configurable:true,get:()=>tail[local],set:value=>{tail[local]=value;}});}
  Object.defineProperty(s,`field${headOffset.toString(16)}`,{configurable:true,value:head});
  s.field130=tables.vb;s.field3434=tables.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  try{constructBase(actor,0);}catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const publish=t=>{s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];head.field0=t[3];};
  publish(d.exe.map(fixed));s.flag365d=1;
  if(d.kind==='post')s.field366c=5;
  if(d.kind==='brush'||d.kind==='clock'){s.flag365c=1;s.flag365e=1;s.flag3660=1;}
  if(d.kind==='clock'){s.field366c=5;s.flag3669=0;for(const offset of [0x3c68,0x3c6c,0x3c70,0x3c74])s[`field${offset.toString(16)}`]=0;}
  publish([tables.root,tables.host,tables.member,tables.head]);
  if(d.kind==='clock'){const bytes=heap.bytes(raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(const offset of [0x3c78,0x3c7a,0x3c7c])data.setUint16(offset,0,true);s.field3c80=0;s.field3c98=0;bytes[0x3c94]=1;}return actor;
 }
 return{construct,constructBase};
}
