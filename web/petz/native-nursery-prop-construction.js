import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_NURSERY_MODULE_SHA256} from './native-nursery-construction.js';
const projected=new WeakSet();
const cache=new WeakMap(),kinds=new WeakMap(),hosts=new WeakMap(),films=new WeakSet();
export function nativeNurseryPropTables(module){
 if(module?.container!=='Area/Nursery.env'||module.sha256!==NATIVE_NURSERY_MODULE_SHA256)throw Error('Native Nursery props require verified original module.');
 if(!cache.has(module)){
  const table=rva=>Object.freeze({module,rva}),make=(kind,root,host,sound,head,vb,hvb)=>{const t=Object.freeze({root:table(root),host:table(host),sound:table(sound),head:table(head),vb:Object.freeze({module,rva:vb,field0:-0x130,field4:0x3b38}),hostVb:Object.freeze({module,rva:hvb,field0:-4,field4:0x834})});kinds.set(t.root,kind);hosts.set(t.host,kind);return t;};
  cache.set(module,Object.freeze({window:make('window',0x4650,0x461c,0x460c,0x45fc,0x4934,0x492c),mobile:make('mobile',0x49c4,0x4990,0x4980,0x4970,0x4ca4,0x4c9c),film:table(0x4964),texture:table(0x4940)}));
 }
 films.add(cache.get(module).film);return cache.get(module);
}
export const isNativeNurseryFilmTable=table=>films.has(table);
export const nativeNurseryPropHostKind=table=>hosts.get(table)??null;
export const nativeNurseryPropKind=table=>kinds.get(table)??null;
export function nativeNurseryPropView(raw){
 const h=nativeRuntimeMemoryFor(raw);if(!h||h.bytes(raw).length!==0x3c74)throw Error('Native Nursery prop requires shared0x3c74 backing.');
 const actor=createNativeActorStorage(h,raw,'alpo');
 // Temp initialization publishes the allocation before construction. Its pointer
 // token can therefore retain the raw view in scene registries. Expose only this
 // constructor-owned actor's existing semantic views, without replacing tokens.
 if(raw instanceof Uint8Array)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,key,Object.getOwnPropertyDescriptor(actor,key));
 if(projected.has(actor))return actor;const s=actor.execution,c=createNativeHeapRecordViews(h,raw),tail=c.record(0x3c60,8),head=c.record(0x3c68,12);
 for(const o of[0x3c68,0x3c6c,0x3c70])c.pointers.add(o);
 for(const o of[0,4])Object.defineProperty(s,'field'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:v=>{tail['field'+o.toString(16)]=v;}});
 for(let o=0;o<8;o++)Object.defineProperty(s,'flag'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['flag'+o.toString(16)],set:v=>{tail['flag'+o.toString(16)]=v;}});
 Object.defineProperty(s,'field3c68',{configurable:true,value:head});projected.add(actor);return actor;
}
// Complete standalone1110/17a0 constructors; inline Mobile2780 owns the
// same virtual head but its caller supplies the enclosing allocation unwind.
export function createNativeNurseryPropConstruction(world){
 const links=createNativeReferenceLink(world);
 const retireHead=head=>createNativeReferenceHeadDestruction(world).destroy(head);
 function construct(raw,module,kind,virtualBase=1,unwindHead=null){
  const tables=nativeNurseryPropTables(module),t=tables[kind];if(!t)throw Error('Native Nursery requires window/mobile kind.');
  const actor=nativeNurseryPropView(raw),s=actor.execution,head=s.field3c68;
  if(virtualBase!==0){s.field130=t.vb;s.field3434=t.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=Object.freeze({address:0x5a76d0});}
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(virtualBase!==0&&Number.isInteger(error?.nativeCode)){if(unwindHead)unwindHead();else retireHead(head);}throw error;}
  const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.sound;s['field'+(vb.field4+0x130).toString(16)].field0=t.head;
  if(kind==='mobile')s.field3c60=0;
  for(const offset of[0x3665,0x3667,0x3668,0x3669])s['flag'+offset.toString(16)]=0;
  if(kind==='window'){s.flag366a=0;s.flag3c60=0;}
  return actor;
 }
 return{construct,retireHead};
}
