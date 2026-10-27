import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
const fixed=address=>Object.freeze({address}),canonical=new WeakMap(),kinds=new WeakMap(),hosts=new WeakMap(),banners=new WeakSet();
export const isNativeAdoptionBallBannerTable=table=>banners.has(table);
export const nativeAdoptionBallKind=table=>kinds.get(table)??null;
export const nativeAdoptionBallHostKind=table=>hosts.get(table)??null;
const ball=[0x5ab600,0x5ab5cc,0x5ab5bc,0x5ab5ac].map(fixed),base=[0x5ab954,0x5ab920,0x5ab910,0x5ab900].map(fixed);
const chew=[0x5ad220,0x5ad1ec,0x5ad1dc,0x5ad1cc].map(fixed),toss=[0x5b4a30,0x5b49fc,0x5b49ec,0x5b49dc].map(fixed);
// Sprite_Chew495910 (Chewy Sneaker, Leprechaun, Wool Chew Doll), Sprite_Toss4a5060
// (both Flying Disks) and Beach Ball's own Sprite_Ball layout share the ToySprite path.
const definitions={star:{container:'Toyz/Rubber Star Ball.toy',size:0x3c7c,head:0x3c70,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788]},yarn:{container:'Toyz/Yarn Ball.toy',size:0x3cdc,head:0x3cd0,tables:[0x34a0,0x346c,0x345c,0x344c],vb:[0x3794,0x378c]},
 chew:{containers:['Toyz/Chewy Sneaker.toy','Toyz/Leprechaun.toy','Toyz/Wool Chew Doll.toy'],size:0x3c74,head:0x3c68,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788]},
 toss:{containers:['Toyz/Green Flying Disk.toy','Toyz/Yellow Flying Disk.toy'],size:0x3ccc,head:0x3cc0,tables:[0x24ac,0x2478,0x2468,0x2458],vb:[0x27a4,0x279c]},
 beach:{container:'Toyz/Beach Ball.toy',size:0x3c84,head:0x3c78,tables:[0x34a0,0x346c,0x345c,0x344c],vb:[0x3794,0x378c]}};
export const nativeAdoptionBallHeadOffset=table=>{const kind=kinds.get(table);return kind?definitions[kind].head:null;};
// Hair Ball GetSprite10001360 publishes the Rubber Star Ball RVAs; only its +2a8
// and +2e4 bodies differ, so it constructs as the star layout. The other standard
// Sprite_Ball modules (Tennis, Jingle, Soccer, Duo and both Circus balls) do the same.
const starLayout=['Toyz/Rubber Star Ball.toy','Toyz/Hair Ball.toy','Toyz/Tennis Ball.toy','Toyz/Jingle Ball.toy','Toyz/Soccer Ball.toy','Toyz/Rubber Duo Ball.toy','Toyz/Red And Yellow Circus Ball.toy','Toyz/Striped Circus Ball.toy'];
// Ball492c10 (ToySprite4eb7d0→Alpo) and Yarn10001110. Module tables are
// opaque identities; matching relocated numeric addresses are never sufficient.
export function createNativeAdoptionBallConstruction(world){
 const fail=n=>{throw new Error(`Native adoption ball construction requires ${n}.`);};
 function construct(raw,kind,module){
  const d=definitions[kind],heap=nativeRuntimeMemoryFor(raw),containers=kind==='star'?starLayout:d?.containers??[d?.container],source=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>containers.includes(row.container)&&row.container===module?.container);
  if(!d||!heap||heap.bytes(raw).length!==d.size||!source||module.sha256!==source.sha256)fail('original module and actual allocation');
  if(!canonical.has(module)){const opaque=rva=>Object.freeze({module,rva});canonical.set(module,{tables:d.tables.map(opaque),vb:[Object.freeze({module,rva:d.vb[0],field0:-0x130,field4:d.head-0x130}),Object.freeze({module,rva:d.vb[1],field0:-4,field4:d.head-0x3434})]});}
  const tables=canonical.get(module);kinds.set(tables.tables[0],kind);hosts.set(tables.tables[1],kind);banners.add(tables.tables[2]);const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  views.pointers.add(0x3c60);for(const offset of [d.head,d.head+4,d.head+8])views.pointers.add(offset);
  const tail=views.record(0x3c60,d.head-0x3c60),head=views.record(d.head,12);
  for(let offset=0x3c60;offset<d.head;offset+=4){const field=`field${offset.toString(16)}`,local=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,field,{configurable:true,get:()=>tail[local],set:value=>{tail[local]=value;}});}
  Object.defineProperty(s,`field${d.head.toString(16)}`,{value:head,configurable:true});
  [s.field130,s.field3434]=tables.vb;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const publish=t=>{s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];head.field0=t[3];};
  publish(base);s.field3c60=null;publish(kind==='chew'?chew:kind==='toss'?toss:ball);
  for(const offset of [0x365c,0x365d,0x365e,0x3660])s[`flag${offset.toString(16)}`]=1;
  // Sprite_Toss leaves +366c and sets its flight fields, an empty +3c7d group name.
  if(kind==='toss'){for(const offset of [0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78])s[`field${offset.toString(16)}`]=0;tail.flag1c=0;tail.flag1d=0;}
  else{s.field366c=5;if(kind!=='chew')tail.flag8=1;}
  publish(tables.tables);
  if(kind==='beach'){s.field3c70=0;s.field3c74=0;} //GetSprite100017c0
  if(kind==='yarn'){
   for(let i=0;i<10;i++){s[`field${(0x3c74+i*8).toString(16)}`]=0;s[`field${(0x3c78+i*8).toString(16)}`]=0;}
   s.field3c70=0;s.field3ccc=0;tail.flag64=0x50;tail.flag65=0x59;s.field3cc8=300;
  }
  return actor;
 }
 return {construct};
}
