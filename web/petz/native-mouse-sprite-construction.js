import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_UTILITY_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
const referenceTables=new Map([[0x5b63b4,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE],[0x5b57ec,NATIVE_SPRITE_REFERENCE_LINK_VTABLE],[0x5b75e0,NATIVE_UTILITY_REFERENCE_LINK_VTABLE]]);
const table=address=>referenceTables.get(address)??Object.freeze({address});
export const NATIVE_MOUSE_SPRITE_TABLES=Object.freeze({root:table(0x5b7124),host:table(0x5b70f0),member:table(0x5b70e0),state:table(0x5b70bc),head:table(0x5b70ac),vb:Object.freeze({address:0x5b7a88,field0:-0x130,field4:0x3c98}),hostVb:Object.freeze({address:0x5b7a80,field0:-4,field4:0x994})});
// Full4cab10..4cadba, including inlined CharacterSprite construction.
// The original four trait records are owned; this does not initialize their LNZ.
export function createNativeMouseSpriteConstruction(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native MouseSprite construction requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native MouseSprite construction requires synchronous ${n}.`);return r;},nil=p=>p===null||p===0;
 function construct(raw,flag=1){const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x3dd4)throw Error('Native MouseSprite requires shared0x3dd4 allocation.');const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw),bytes=heap.bytes(raw);
  for(const o of [0x3c60,0x3c64,0x3c68])v.pointers.delete(o);
  for(const o of [0x3cd0,0x3d70,0x3d80,0x3d90,0x3da8,0x3db8])for(let d=0;d<16;d+=4)v.pointers.add(o+d);
  for(const o of [0x3d00,0x3d44,0x3d48,0x3d4c,0x3d58,0x3dc8,0x3dcc,0x3dd0])v.pointers.add(o);
  const tail=v.record(0x3c60,0x174);for(let o=0x3c60;o<0x3dd4;o+=4){const key=`field${(o-0x3c60).toString(16)}`;Object.defineProperty(s,`field${o.toString(16)}`,{configurable:true,get:()=>tail[key],set:x=>{tail[key]=x;}});}for(let o=0x3c60;o<0x3dd4;o++)Object.defineProperty(s,`flag${o.toString(16)}`,{configurable:true,get:()=>bytes[o],set:x=>{bytes[o]=x;}});
  const records=new Map();for(const [o,n] of [[0x3cd0,16],[0x3d00,0x44],[0x3d4c,12],[0x3d70,16],[0x3d80,16],[0x3d90,16],[0x3da8,16],[0x3db8,16],[0x3dc8,12]]){const r=v.record(o,n,o===0x3d00?{unsigned:[0x38,0x3c]}:{});records.set(o,r);Object.defineProperty(s,`field${o.toString(16)}`,{configurable:true,value:r});}
  const head=records.get(0x3dc8),state=records.get(0x3d00),traits=records.get(0x3d4c),links=createNativeReferenceLink(world),completed=[];
  actor.stateMachine=state;
  const retire=h=>{while(h.field4!==h)links.unlink(h.field4);links.destroy(h,0);};
  const setTables=(root,host,member,h)=>{s.field0=table(root);s.field3430.field0=table(host);s.field364c.field0=table(member);s[`field${(s.field130.field4+0x130).toString(16)}`].field0=table(h);};
  function reference(o,address){const r=records.get(o);r.field8=r;r.field4=r;r.fieldc=null;r.field0=table(address);completed.push(()=>links.destroy(r,0));return r;}
  try{
   if(flag!==0){s.field130=NATIVE_MOUSE_SPRITE_TABLES.vb;s.field3434=NATIVE_MOUSE_SPRITE_TABLES.hostVb;head.field8=head;head.field4=head;head.field0=table(0x5a76d0);completed.push(()=>retire(head));}
   createNativeAlpoConstruction(actor,world).construct(0);completed.push(()=>createNativeAlpoDestruction(world).destroy(actor));
   const character=records.get(0x3cd0);character.field8=character;character.field4=character;character.fieldc=null;character.field0=table(0x5b63b4);
   setTables(0x5b7648,0x5b7614,0x5b7604,0x5b75f4);completed[completed.length-1]=()=>{setTables(0x5b7648,0x5b7614,0x5b7604,0x5b75f4);links.destroy(character,0);createNativeAlpoDestruction(world).destroy(actor);};
   state.field0=table(0x5ab4b4);state.field38=0;state.field3c=0;state.flag40=0;state.flag41=0;state.field4=0;for(let o=12;o<52;o+=4)state[`field${o.toString(16)}`]=0;
   completed.push(()=>{state.field0=table(0x5ab4b4);for(const key of ['field38','field3c'])if(!nil(state[key]))call('invokeNativeMouseStateDeletingVirtual',call('resolveRawMemoryPointer',state[key]),0,1);});
   traits.field0=null;traits.field4=0;traits.field8=4;const allocation=call('allocateNativePetConstruction',0xb0);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='176';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native MouseSprite trait allocation failed'),{nativeCode:e.code});}heap.bytes(allocation).fill(0);traits.field0=allocation;completed.push(()=>{if(!nil(traits.field0))call('freeNativePetConstruction',traits.field0);});
   for(const o of [0x3d70,0x3d80,0x3d90])reference(o,0x5b57ec);for(const o of [0x3da8,0x3db8])reference(o,0x5b75e0);
   s.field0=NATIVE_MOUSE_SPRITE_TABLES.root;s.field3430.field0=NATIVE_MOUSE_SPRITE_TABLES.host;s.field364c.field0=NATIVE_MOUSE_SPRITE_TABLES.member;state.field0=NATIVE_MOUSE_SPRITE_TABLES.state;s[`field${(s.field130.field4+0x130).toString(16)}`].field0=NATIVE_MOUSE_SPRITE_TABLES.head;s.field3d44=null;s.field3d48=null;
   if(traits.field8<4)call('reserveNativeMouseTraits4cc500',traits,4);
   const count=traits.field4;if(count<4){const backing=traits.field0;heap.bytes(backing,count*44,(4-count)*44).fill(0);const tv=createNativeHeapRecordViews(heap,backing);for(let i=count;i<4;i++){tv.pointers.add(i*44);const t=tv.record(i*44,44);t.field0=table(0x5a95bc);t.field1c=0;t.field18=0;t.field10=50;t.field8=50;t.field4=50;t.field24=0;t.field28=0;}}else if(count>4)call('destroyNativeMouseTraits4cc690',traits,4,count-4);traits.field4=4;
   for(const o of [0x3d58,0x3d60,0x3d68,0x3d6c])s[`field${o.toString(16)}`]=0;s.flag3d5c=0;s.flag3d64=0;
   for(const o of [0x3d70,0x3d80,0x3d90])links.assign(records.get(o),null);for(let o=0x3da0;o<=0x3da4;o++)s[`flag${o.toString(16)}`]=0;links.assign(records.get(0x3da8),null);links.assign(records.get(0x3db8),null);
   s.field2d3c=47;s.flag2d3a=1;s.flag3663=0;return actor;
  }catch(error){if(Number.isInteger(error?.nativeCode))for(const cleanup of completed.reverse())cleanup();throw error;}
 }
 return{construct};
}
