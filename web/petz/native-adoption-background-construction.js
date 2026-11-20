import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
const canonical=new WeakMap(),roots=new WeakMap(),rootTables=new WeakMap(),hosts=new WeakSet(),hostKinds=new WeakMap();
export const nativeAdoptionBackgroundHostKind=table=>hostKinds.get(table)??null;
export const isNativeAdoptionBackgroundTable=table=>roots.has(table);
export const isNativeAdoptionBackgroundHostTable=table=>hosts.has(table);
export const getNativeAdoptionBackgroundTables=table=>rootTables.get(table)??null;
export const nativeAdoptionBackgroundKind=table=>roots.get(table)??null;
// ENV10001be0..10001cf1 and child10001110..1000120f.
// Native failure after Alpo construction requires its real nondeleting destructor
// through native-alpo-destruction (or the explicit override); no completed base is silently freed.
// Construction preserves the uninitialized tail padding and owns PetzNew(0).
export function createNativeAdoptionBackgroundConstruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native adoption background requires ${name}.`);const value=world[name](...args);if(value?.then)throw new Error(`Native adoption background requires synchronous ${name}.`);return value;};
 function construct(raw,module,kind="background"){
  const heap=nativeRuntimeMemoryFor(raw);
  if(!['background','post'].includes(kind)||!heap||heap.bytes(raw).length!==0x3c84||module?.container!=='Area/Adoption Center.env'||module.sha256!=='45470f0ea8ee6fce089dea9f974d9d0c94667debed0165b18df5728168b7d1e6')throw new Error('Native adoption background requires original module and allocation.');
  if(!canonical.has(module))canonical.set(module,new Map());
  const owned=canonical.get(module);
  if(!owned.has(kind)){const make=rva=>Object.freeze({module,rva}),post=kind==='post';owned.set(kind,{root:make(post?0x5638:0x59a8),host:make(post?0x5604:0x5974),member:make(post?0x55f4:0x5964),head:make(post?0x55e4:0x5954),vb:Object.freeze({module,rva:post?0x5918:0x5c88,field0:-0x130,field4:0x3b48}),hostVb:Object.freeze({module,rva:post?0x5910:0x5c80,field0:-4,field4:0x844})});}
  const tables=owned.get(kind),actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0x3c60,...(kind==='post'?[0x3c74]:[0x3c6c]),0x3c78,0x3c7c,0x3c80])v.pointers.add(offset);
  const tail=v.record(0x3c60,24),head=v.record(0x3c78,12);
  for(let offset=0x3c60;offset<0x3c78;offset+=4){const local=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`field${offset.toString(16)}`,{configurable:true,get:()=>tail[local],set:value=>{tail[local]=value;}});}
  for(const offset of [0x3c70,0x3c71]){const local=`flag${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`flag${offset.toString(16)}`,{configurable:true,get:()=>tail[local],set:value=>{tail[local]=value;}});}
  Object.defineProperty(s,'field3c78',{configurable:true,value:head});s.field130=tables.vb;s.field3434=tables.hostVb;head.field0=Object.freeze({address:0x5a76d0});head.field4=head;head.field8=head;
  const retireHead=()=>{const links=createNativeReferenceLink(world);while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);};
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode))retireHead();throw error;}
  try{
  s.field3c60=null;s.field3c64=0;s.field3c68=0;
  const empty=call('allocateNativePetConstruction',1);
  if(empty===null||empty===0){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native background PetzNew failed.'),{nativeCode:state.code,parameter:state.parameter});}
  heap.bytes(empty).fill(0);s.field3c60=empty;
  s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;head.field0=tables.head;roots.set(tables.root,kind);rootTables.set(tables.root,tables);hosts.add(tables.host);hostKinds.set(tables.host,kind);
  for(const offset of [0x3665,0x3667,0x3668,0x3669])s[`flag${offset.toString(16)}`]=0;
  s.flag366a=1;if(kind==='background'){s.flag3c70=0;s.field3c6c=null;s.flag3c71=0;}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(world.destroyNativeAdoptionBackgroundAlpo)call('destroyNativeAdoptionBackgroundAlpo',actor);else createNativeAlpoDestruction(world).destroy(actor);retireHead();}throw error;}
  return actor;
 }
 return {construct};
}
