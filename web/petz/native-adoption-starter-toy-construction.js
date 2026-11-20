import { nativeRuntimeMemoryFor } from '../shared/native-runtime-memory.js';
import { createNativeActorStorage, createNativeHeapRecordViews } from './native-actor-storage.js';
import { createNativeAlpoConstruction } from './native-alpo-construction.js';
import { createNativeReferenceLink, NATIVE_REFERENCE_LINK_BASE_VTABLE } from './native-reference-link.js';

const table=address=>Object.freeze({address}), modules=new WeakMap(), roots=new WeakMap(), hosts=new WeakMap(), banners=new WeakSet();
export const nativeStarterToyKind=value=>roots.get(value)??null;
export const nativeStarterToyHostKind=value=>hosts.get(value)??null;
export const isNativeStarterToyBannerTable=value=>banners.has(value);
// A ToySprite3D class built elsewhere (Sprite_Clot_More 496fa0) routes its inherited slots as these toys do.
export function registerNativeStarterToyTables(tables,kind){roots.set(tables.root,kind);hosts.set(tables.host,kind);banners.add(tables.member);}
const definitions={
 milk:{container:'Toyz/Milk Bottle.toy',sha256:'82d67511974b7fc800da6090d969c97929a4fd4e904e17573ee047875b30c278',exe:[0x5b0e28,0x5b0df4,0x5b0de4,0x5b0dd4],vb:[0x5b1168,0x5b1160],rva:[0x24dc,0x24a8,0x2498,0x2488],moduleVb:[0x281c,0x2814]},
 bone:{container:'Toyz/Bone.toy',sha256:'559076922e909179faf98434b84f7654dc2540aff2dbbb007fe006ba614d4c53',exe:[0x5ac3e8,0x5ac3b4,0x5ac3a4,0x5ac394],vb:[0x5ac724,0x5ac71c],rva:[0x24cc,0x2498,0x2488,0x2478],moduleVb:[0x2808,0x2800]},
 // Sprite_Stic4a3c90 mirrors Bone494530 with its own tables and mouth ball 0 / +3c6c 6.
 stick:{container:'Toyz/Stick.toy',sha256:'d44b774b51614f1fef1ff407763bfacab946bd396078ff840de262e7dd31ab94',exe:[0x5b3c18,0x5b3be4,0x5b3bd4,0x5b3bc4],vb:[0x5b3f58,0x5b3f50],rva:[0x24e4,0x24b0,0x24a0,0x2490],moduleVb:[0x2824,0x281c]},
 // Sprite_Tugs4a5a00: Edible plus its own tail (mouth ball13, +3c6c 16, 3c74 100, +2d38).
 tug:{container:'Toyz/Tug Toy.toy',sha256:'22b741b5c8320091ce926f4a217ee8bbd649a6b958f7b5fbc4cc09b5182affc0',exe:[0x5b4da8,0x5b4d74,0x5b4d64,0x5b4d54],vb:[0x5b50e8,0x5b50e0],rva:[0x24dc,0x24a8,0x2498,0x2488],moduleVb:[0x281c,0x2814]},
 // Auto-Rolling Ball (Sprite_Ball_A1) has no EXE family: GetSprite100028f0 allocates 0x3d1c and
 // 10001110 runs ToySprite3D4ebf50 with the module tables, reference head 3d10 and its own tail.
 autoroll:{container:'Toyz/Auto-Rolling Ball.toy',sha256:'6a20731506cbcf6009b419d76918a159bf1fc8fe7f5ca40e1f4eb0cf1f116516',exe:null,rva:[0x4530,0x44fc,0x44ec,0x44dc],moduleVb:[0x4874,0x486c],size:0x3d1c,head:0x3d10,vbField4:[0x3be0,0x8dc]},
 // Sprite_Dirt499ef0 is EXE-only: EdibleSprite plus type0xcb (+188) and Init +334.
 dirt:{exe:[0x5aeec0,0x5aee8c,0x5aee7c,0x5aee6c],vb:[0x5af200,0x5af1f8]}
};
// Fish Bone GetSprite10001280 publishes Bone's RVAs; only its +2a8 and +2e4 static name differ.
const fishBone={container:'Toyz/Fish Bone.toy',sha256:'16a12dc42ee91fcc18c94a45a28c6026a481c5352ba4b925ae863395bc7d39e1'};
// Driftwood shares Stick's .text and GetSprite RVAs; only its +2e4 static name differs.
const driftwood={container:'Toyz/Driftwood.toy',sha256:'5bb3c9f4ffc4621516e6bfc6d4ce291973bbf68b53af608474063ccbc460ea0a'};
for(const d of Object.values(definitions)){if(!d.exe)continue;d.tables=d.exe.map(table);d.virtuals=[Object.freeze({address:d.vb[0],field0:-0x130,field4:0x3b78}),Object.freeze({address:d.vb[1],field0:-4,field4:0x874})];}
for(const [kind,d] of Object.entries(definitions)){if(!d.tables)continue;roots.set(d.tables[0],kind);hosts.set(d.tables[1],kind);banners.add(d.tables[2]);}
export const NATIVE_EDIBLE_TOY_TABLES=[0x5bc1c8,0x5bc194,0x5bc184,0x5bc174].map(table);
const intermediate=[0x5ab954,0x5ab920,0x5ab910,0x5ab900].map(table), edible=NATIVE_EDIBLE_TOY_TABLES;
// Edible4ebf50, Milk49d0d0, Bone494530, Stick4a3c90, Tugs4a5a00 and Dirt499ef0; module GetSprite publishes only
// verified owner-relative tables. This constructor does not initialize a toy.
export function createNativeAdoptionStarterToyConstruction(world){
 const fail=n=>{throw new Error(`Native starter toy construction requires ${n}.`);};
 function construct(raw,kind,module=null){
  const d=definitions[kind],heap=nativeRuntimeMemoryFor(raw),size=d?.size??0x3cb4,at=d?.head??0x3ca8,[vb0,vb1]=d?.vbField4??[0x3b78,0x874];if(!d||!heap||heap.bytes(raw).length!==size)fail(`known kind and actual0x${size.toString(16)} allocation`);if(!d.exe&&module===null)fail('verified module for a module-only class');
  let derived=null;
  if(module!==null){
   const source=kind==='bone'&&module.container===fishBone.container?fishBone:kind==='stick'&&module.container===driftwood.container?driftwood:d;
   if(module.container!==source.container||module.sha256!==source.sha256)fail('verified canonical toy module');
   if(!modules.has(module)){const opaque=rva=>Object.freeze({module,rva});modules.set(module,{tables:d.rva.map(opaque),virtuals:[Object.freeze({module,rva:d.moduleVb[0],field0:-0x130,field4:vb0}),Object.freeze({module,rva:d.moduleVb[1],field0:-4,field4:vb1})]});}
   derived=modules.get(module);
   roots.set(derived.tables[0],kind);hosts.set(derived.tables[1],kind);banners.add(derived.tables[2]);
  }
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  views.pointers.add(0x3c60);views.pointers.add(0x3c9c);const tail=views.record(0x3c60,0x48);
  for(let offset=0x3c60;offset<0x3ca8;offset+=4){const key=`field${offset.toString(16)}`,relative=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,key,{configurable:true,get:()=>tail[relative],set:value=>{tail[relative]=value;}});}
  for(const offset of [at,at+4,at+8])views.pointers.add(offset);
  const head=views.record(at,12);Object.defineProperty(s,`field${at.toString(16)}`,{configurable:true,value:head});
  [s.field130,s.field3434]=derived?.virtuals??d.virtuals;
  head.field8=head;head.field4=head;head.field0=table(0x5a76d0);
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const publish=t=>{s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];head.field0=t[3];};
  publish(intermediate);s.field3c60=0;publish(edible);
  s.field3c68=-1;s.field3c6c=-1;tail.flag10=0;s.field3c74=1000;s.field3c78=12;
  s.field3c84=0;s.field3c90=64;s.field3c7c=0;s.field3c88=0;s.field3c94=0;s.field3c80=0;s.field3c8c=-64;s.field3c98=0;s.field3c9c=0;s.field3ca0=0;s.field3ca4=1;
  if(d.tables)publish(d.tables);
  if(kind==='autoroll'){autoRollTail(s,heap.bytes(raw));publish(derived.tables);return actor;}
  if(kind==='dirt'){for(const offset of [0x3665,0x3667,0x366a])s[`flag${offset.toString(16)}`]=0;return actor;} //499f8c..499f98
  for(const offset of [0x365c,0x365d,0x365e,0x3660])s[`flag${offset.toString(16)}`]=1;
  if(kind==='milk'){s.field366c=5;s.field3c68=3;s.field3c6c=1;tail.flag10=1;}
  else if(kind==='stick'){s.field3c68=0;s.field3c6c=6;}
  else if(kind==='tug'){for(const offset of [0x3c84,0x3c90,0x3c7c,0x3c88,0x3c94,0x3c80,0x3c98])s[`field${offset.toString(16)}`]=0;s.flag2d38=1;s.field3c68=13;s.field3c6c=16;tail.flag10=1;s.field3c74=100;s.field3c78=-64;s.field3c8c=64;}
  else{s.field3c68=2;s.field3c6c=4;}
  if(derived)publish(derived.tables);
  return actor;
 }
 // 100011b7..10001302: flags, 3c68/3c6c = 0, one rand for the heading 3bd8 = r%6-3,
 // zero speed ramp and drift, identity orientation 3cb8 and zero counters 3d00..3d0c.
 function autoRollTail(s,bytes){
  for(const offset of [0x365d,0x365c,0x365e,0x3660,0x366a])s[`flag${offset.toString(16)}`]=1;s.field366c=5;s.field3c68=0;s.field3c6c=0;
  const value=world.nextRandom?.();if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');
  const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);data.setFloat64(0x3bd8,(value>>2)%6-3,true);
  for(let i=0;i<9;i++)data.setFloat64(0x3cb8+i*8,i%4===0?1:0,true);data.setFloat64(0x3ca8,0,true);data.setFloat64(0x3cb0,0,true);
  for(const offset of [0x3d00,0x3d04,0x3d08])data.setInt32(offset,0,true);data.setUint8(0x3d0c,0);
 }
 return {construct};
}
