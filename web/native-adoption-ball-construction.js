import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
const fixed=address=>Object.freeze({address}),canonical=new WeakMap(),kinds=new WeakMap(),hosts=new WeakMap(),heads=new WeakMap(),banners=new WeakSet();
export const isNativeAdoptionBallBannerTable=table=>banners.has(table);
export const nativeAdoptionBallKind=table=>kinds.get(table)??null;
export const nativeAdoptionBallHostKind=table=>hosts.get(table)??null;
const ball=[0x5ab600,0x5ab5cc,0x5ab5bc,0x5ab5ac].map(fixed),base=[0x5ab954,0x5ab920,0x5ab910,0x5ab900].map(fixed);
const chew=[0x5ad220,0x5ad1ec,0x5ad1dc,0x5ad1cc].map(fixed),toss=[0x5b4a30,0x5b49fc,0x5b49ec,0x5b49dc].map(fixed),crab=[0x5ae078,0x5ae044,0x5ae034,0x5ae024].map(fixed),bttl=[0x5acea8,0x5ace74,0x5ace64,0x5ace54].map(fixed);
// Sprite_Chew495910 (Chewy Sneaker, Leprechaun, Wool Chew Doll), Sprite_Toss4a5060
// (both Flying Disks) and Beach Ball's own Sprite_Ball layout share the ToySprite path.
const definitions={star:{container:'Toyz/Rubber Star Ball.toy',size:0x3c7c,head:0x3c70,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788]},yarn:{container:'Toyz/Yarn Ball.toy',size:0x3cdc,head:0x3cd0,tables:[0x34a0,0x346c,0x345c,0x344c],vb:[0x3794,0x378c]},
 chew:{containers:['Toyz/Chewy Sneaker.toy','Toyz/Leprechaun.toy','Toyz/Wool Chew Doll.toy'],size:0x3c74,head:0x3c68,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788]},
 toss:{containers:['Toyz/Green Flying Disk.toy','Toyz/Yellow Flying Disk.toy'],size:0x3ccc,head:0x3cc0,tables:[0x24ac,0x2478,0x2468,0x2458],vb:[0x27a4,0x279c]},
 beach:{container:'Toyz/Beach Ball.toy',size:0x3c84,head:0x3c78,tables:[0x34a0,0x346c,0x345c,0x344c],vb:[0x3794,0x378c]},
 // Scarecrow Ragdoll and Unicorn GetSprite10001760/100017a0: Sprite_Chew495910 with their own tables.
 ragdoll:{containers:['Toyz/Scarecrow Ragdoll.toy','Toyz/Unicorn.toy'],size:0x3c74,head:0x3c68,tables:[0x350c,0x34d8,0x34c8,0x34b8],vb:[0x3800,0x37f8]},
 // Red Boomerang GetSprite 10001c00 / constructor 10001110: ToySprite 4eb7d0 and the module tables, no EXE family class.
 boom:{container:'Toyz/Red Boomerang.toy',size:0x3cd4,head:0x3cc8,tables:[0x34c0,0x348c,0x347c,0x346c],vb:[0x37b4,0x37ac]},
 // Hermit Crab GetSprite 10001230: the EXE Sprite_Crab 4974b0, then the module tables.
 crab:{container:'Toyz/Hermit Crab.toy',size:0x3c8c,head:0x3c80,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788]},
 // The three message bottles GetSprite 100012b0: the EXE Sprite_Bttl 4955c0, then the module tables.
 bttl:{containers:['Toyz/Green Message Bottle.toy','Toyz/Clear Message Bottle.toy','Toyz/Brown Message Bottle.toy'],size:0x3c7c,head:0x3c70,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788]}};
// Catz Plush GetSprite (wrapper10001110) and the Dogz/Parrot Plush layout four bytes lower.
const plush={'Toyz/Catz Plush.toy':{size:0x3cb4,head:0x3ca8,tables:[0x5568,0x5534,0x5524,0x5514],vb:[0x585c,0x5854],tail:0x3c70},
 'Toyz/Dogz Plush.toy':{size:0x3cac,head:0x3ca0,tables:[0x4548,0x4514,0x4504,0x44f4],vb:[0x483c,0x4834],tail:0x3c6c},
 'Toyz/Parrot Plush.toy':{size:0x3cac,head:0x3ca0,tables:[0x4548,0x4514,0x4504,0x44f4],vb:[0x483c,0x4834],tail:0x3c6c}};
export const nativeAdoptionBallHeadOffset=table=>{const kind=kinds.get(table);return kind?heads.get(table)??definitions[kind].head:null;};
// Hair Ball GetSprite10001360 publishes the Rubber Star Ball RVAs; only its +2a8
// and +2e4 bodies differ, so it constructs as the star layout. The other standard
// Sprite_Ball modules (Tennis, Jingle, Soccer, Duo and both Circus balls) do the same.
const starLayout=['Toyz/Rubber Star Ball.toy','Toyz/Hair Ball.toy','Toyz/Tennis Ball.toy','Toyz/Jingle Ball.toy','Toyz/Soccer Ball.toy','Toyz/Rubber Duo Ball.toy','Toyz/Red And Yellow Circus Ball.toy','Toyz/Striped Circus Ball.toy'];
// Ball492c10 (ToySprite4eb7d0→Alpo) and Yarn10001110. Module tables are
// opaque identities; matching relocated numeric addresses are never sufficient.
export function createNativeAdoptionBallConstruction(world){
 const fail=n=>{throw new Error(`Native adoption ball construction requires ${n}.`);};
 function construct(raw,kind,module){
  const d=kind==='plush'?plush[module?.container]:definitions[kind],heap=nativeRuntimeMemoryFor(raw),containers=kind==='star'?starLayout:kind==='plush'?Object.keys(plush):d?.containers??[d?.container],source=NATIVE_TOY_RESOURCE_INVENTORY.find(row=>containers.includes(row.container)&&row.container===module?.container);
  if(!d||!heap||heap.bytes(raw).length!==d.size||!source||module.sha256!==source.sha256)fail('original module and actual allocation');
  if(!canonical.has(module)){const opaque=rva=>Object.freeze({module,rva});canonical.set(module,{tables:d.tables.map(opaque),vb:[Object.freeze({module,rva:d.vb[0],field0:-0x130,field4:d.head-0x130}),Object.freeze({module,rva:d.vb[1],field0:-4,field4:d.head-0x3434})]});}
  const tables=canonical.get(module);kinds.set(tables.tables[0],kind);heads.set(tables.tables[0],d.head);hosts.set(tables.tables[1],kind);banners.add(tables.tables[2]);const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  views.pointers.add(0x3c60);for(const offset of [d.head,d.head+4,d.head+8])views.pointers.add(offset);
  const tail=views.record(0x3c60,d.head-0x3c60),head=views.record(d.head,12);
  for(let offset=0x3c60;offset<d.head;offset+=4){const field=`field${offset.toString(16)}`,local=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,field,{configurable:true,get:()=>tail[local],set:value=>{tail[local]=value;}});}
  Object.defineProperty(s,`field${d.head.toString(16)}`,{value:head,configurable:true});
  [s.field130,s.field3434]=tables.vb;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const publish=t=>{s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];head.field0=t[3];};
  publish(base);s.field3c60=null;if(kind!=='boom')publish(kind==='chew'||kind==='ragdoll'||kind==='plush'?chew:kind==='toss'?toss:kind==='crab'?crab:kind==='bttl'?bttl:ball);
  for(const offset of [0x365c,0x365d,0x365e,0x3660])s[`flag${offset.toString(16)}`]=1;
  // Sprite_Toss leaves +366c and sets its flight fields, an empty +3c7d group name.
  if(kind==='toss'){for(const offset of [0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78])s[`field${offset.toString(16)}`]=0;tail.flag1c=0;tail.flag1d=0;}
  // The Red Boomerang leaves +366c and clears its flight fields (+3c68..+3c7f, landed byte +3c80); +366a is set.
  else if(kind==='boom'){s.flag366a=1;for(const offset of [0x3c70,0x3c78,0x3c68,0x3c74,0x3c7c])s[`field${offset.toString(16)}`]=0;tail.flag20=0;}
  // Sprite_Crab 4974b0 leaves +366c and makes one draw: the wait +3c68 = (rand>>2)%2000 + 300; speed +3c70 and heading +3c78 cleared, +3c6c/+3c6d clear, +3c6e and +3664 set.
  else if(kind==='crab'){const n=world.nextRandom();if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');s.field3c70=0;s.field3c78=0;tail.flagc=0;tail.flagd=0;tail.flage=1;s.flag3664=1;s.field3c74=0;s.field3c7c=0;s.field3c68=((n>>2)%2000+300)|0;}
  // Sprite_Bttl 4955c0: the banner index +3c68 = -1; +3669, +365d, +365c, +366a and +3667 set, +365e and +3660 cleared, +366c = 5.
  else if(kind==='bttl'){s.field3c68=-1;for(const o of[0x3669,0x365d,0x365c,0x366a,0x3667])s['flag'+o.toString(16)]=1;s.flag365e=0;s.flag3660=0;s.field366c=5;}
  else{s.field366c=5;if(kind!=='chew'&&kind!=='ragdoll'&&kind!=='plush')tail.flag8=1;}
  publish(tables.tables);
  if(kind==='beach'){s.field3c70=0;s.field3c74=0;} //GetSprite100017c0
  if(kind==='plush'){for(const offset of[d.tail,d.tail+4])s[`field${offset.toString(16)}`]=0;s[`field${(d.tail+8).toString(16)}`]=-1;} //match count, countdown, sound id
  if(kind==='yarn'){
   for(let i=0;i<10;i++){s[`field${(0x3c74+i*8).toString(16)}`]=0;s[`field${(0x3c78+i*8).toString(16)}`]=0;}
   s.field3c70=0;s.field3ccc=0;tail.flag64=0x50;tail.flag65=0x59;s.field3cc8=300;
  }
  return actor;
 }
 return {construct};
}
