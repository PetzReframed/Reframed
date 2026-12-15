import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeCaseLinkHead,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeUpdateInterfaceConstruction} from './native-update-interface-construction.js';
import {constructNativeSpriteReference,createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE} from './native-reference-link.js';
const table=address=>Object.freeze({address});
export const NATIVE_CASE_TABLES=Object.freeze({root:table(0x5ba5c8),host:table(0x5ba594),member:table(0x5ba584),head:table(0x5ba574),vb:Object.freeze({address:0x5ba8c4,field0:-0x130,field4:0x4280}),hostVb:Object.freeze({address:0x5ba8bc,field0:-4,field4:0xf7c})});
export const isNativeCaseTable=value=>value===NATIVE_CASE_TABLES.root;
// Case4e0a30..4e0ef5, EH59bacd/5dfa50. Two complete standalone Hosts,
// two SpriteReferences and six vectors belong to the receiver. Allocation uses
// PetzAlloc463ff0 calloc semantics, including its one-byte zero-size allocation.
// This constructs the Case only; publishing66ab54 and Init4e1330 are separate.
export function createNativeCaseConstruction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Case construction requires ${name}.`);return world[name](...args);};
 function construct(raw,flag=1){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x43bc)throw Error('Native Case construction requires exact shared 0x43bc allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw),bytes=heap.bytes(raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  for(const o of [0x3c60,0x3c64,0x3c68])v.pointers.delete(o);
  for(const o of [0x3c24,0x3dc4,0x3dc8,0x3dd4,0x3e0c,0x3e18,0x3e24,0x439c])v.pointers.add(o);
  for(const o of [0x3d98,0x3da8])for(let d=0;d<16;d+=4)v.pointers.add(o+d);
  const tail=v.record(0x3c60,0x750),head=createNativeCaseLinkHead(v);
  for(let o=0x3c60;o<0x43b0;o+=4){const key=`field${(o-0x3c60).toString(16)}`;Object.defineProperty(s,`field${o.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}
  for(let o=0x3c60;o<0x43b0;o++)Object.defineProperty(s,`flag${o.toString(16)}`,{configurable:true,get:()=>bytes[o],set:x=>{bytes[o]=x;}});
  const refs=[v.record(0x3d98,16),v.record(0x3da8,16)];
  for(const [i,o]of[0x3d98,0x3da8].entries())Object.defineProperty(s,`field${o.toString(16)}`,{configurable:true,value:refs[i]});
  const hosts=[0x3f4c,0x4174].map(o=>{for(const d of [0,4,0x110,0x21c,0x220,0x224])v.pointers.add(o+d);const h=v.record(o,0x228);v.embed(h,'field9',bytes.subarray(o+9,o+0x109));v.embed(h,'field11c',bytes.subarray(o+0x11c,o+0x21c));v.embed(h,'field21c',v.record(o+0x21c,12));return h;});
  hosts.forEach((h,i)=>Object.defineProperty(s,`field${[0x3f4c,0x4174][i].toString(16)}`,{configurable:true,value:h}));
  Object.defineProperty(s,'field43b0',{configurable:true,value:head});
  const links=createNativeReferenceLink(world),destructor=createNativeAlpoDestruction(world),free=p=>{if(p!==null)call('freeNativePetConstruction',p);};
  const allocate=n=>{const p=call('allocateNativePetConstruction',Math.max(n,1));if(p===null){const e=call('getRawMemoryErrorState');e.parameter=String(n);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case allocation failed'),{nativeCode:e.code});}heap.bytes(p).fill(0);return p;};
  const retire=h=>{while(h.field4!==h)links.unlink(h.field4);h.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(h);};
  const completed=[];
  if(flag!==0){s.field130=NATIVE_CASE_TABLES.vb;s.field3434=NATIVE_CASE_TABLES.hostVb;head.field8=head;head.field4=head;head.field0=table(0x5a76d0);completed.push(()=>retire(head));}
  function vector(o){return v.record(o,12);}
  function reserve(row,capacity,stride){
   const old=row.field0;row.field8=capacity;const fresh=allocate((capacity*stride)>>>0),count=row.field4;row.field0=fresh;
   heap.bytes(fresh).fill(0,0,count*stride);
   const liveCount=row.field4;if(liveCount>0)for(let i=0;i<liveCount*stride;i+=4)new DataView(heap.bytes(row.field0).buffer,heap.bytes(row.field0).byteOffset).setUint32(i,new DataView(heap.bytes(old).buffer,heap.bytes(old).byteOffset).getUint32(i,true),true);
   free(old);
  }
  function resize(row,count,stride){if(count>row.field8)reserve(row,Math.max(count,1,(row.field8*2)|0),stride);const old=row.field4;if(count>old)heap.bytes(row.field0).fill(0,old*stride,count*stride);row.field4=count;}
  try{
   createNativeAlpoConstruction(actor,world).construct(0);completed.push(()=>destructor.destroy(actor));
   refs.forEach(ref=>{constructNativeSpriteReference(ref);ref.field0=NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE;});completed.push(()=>{links.destroy(refs[1],0);links.destroy(refs[0],0);});
   for(const o of [0x3dc8,0x3dd4,0x3e0c,0x3e18,0x3e24]){const row=vector(o);row.field0=null;row.field4=0;row.field8=0;row.field0=allocate(0);completed.push(()=>{const p=row.field0;if(p!==null){free(p);row.field0=null;}});}
   for(const h of hosts){createNativeUpdateInterfaceConstruction(Object.assign(Object.create(world),{allocateNativePetConstruction:allocate})).construct(h,1);completed.push(()=>{destructor.destroyHost({execution:{field364c:h.field21c}},h);retire(h.field21c);});}
   const last=vector(0x439c);last.field0=null;last.field4=0;last.field8=0;last.field0=allocate(0);completed.push(()=>{const p=last.field0;if(p!==null){free(p);last.field0=null;}});
   s.field0=NATIVE_CASE_TABLES.root;s.field3430.field0=NATIVE_CASE_TABLES.host;s.field364c.field0=NATIVE_CASE_TABLES.member;head.field0=NATIVE_CASE_TABLES.head;
   s.field3c24=null;s.field3db8=-1;s.field3dbc=-1;s.flag3668=0;s.flag366a=0;s.flag3bac=0;s.field3c60=1;
   for(let i=0;i<10;i++){bytes.fill(0,0x3c74+i*16,0x3c84+i*16);data.setInt32(0x3d14+i*4,0,true);data.setInt32(0x3d3c+i*4,0,true);bytes[0x3d64+i]=0;}
   s.field3e30=0;s.field3e34=0;data.setUint16(0x3e38,0,true);bytes.fill(0,0x3d6e,0x3d78);
   for(const ref of refs)if(ref.fieldc!==null){if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;}
   s.field3dc0=-1;s.field3dc4=null;s.field3dcc=0;s.field3dd8=0;s.flag3de0=1;
   for(const o of [0x3de4,0x3de8,0x3dec,0x3df0,0x3df4,0x3e44,0x3e04,0x3e08])data.setInt32(o,0,true);
   s.field3df8=3;s.field3dfc=3;s.field3e00=9;
   for(const[o,stride]of[[0x3e0c,16],[0x3e18,8],[0x3e24,4]]){const row=vector(o);reserve(row,o===0x3e0c?9:s.field3e00,stride);resize(row,row.field8,stride);}
   for(let i=0;i<s.field3e00;i++){const captured=heap.bytes(s.field3e18),x=(((call('nextRandom')|0)>>2)%6)-3;new DataView(captured.buffer,captured.byteOffset).setInt32(i*8,x,true);const live=heap.bytes(s.field3e18);new DataView(live.buffer,live.byteOffset).setInt32(i*8+4,-6,true);}
   s.flag3663=0;s.flag3e48=0;s.flag43a8=1;
   return actor;
  }catch(error){if(Number.isInteger(error?.nativeCode))for(let i=completed.length-1;i>=0;i--)completed[i]();throw error;}
 }
 return {construct};
}
