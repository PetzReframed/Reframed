import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {registerNativeScenePropTables} from './native-kitchen-prop-tables.js';
// Scarab Crunch child classes from Petz 5.exe: root, Host, sound member, head,
// vbtable, Host vbtable, allocation size, head offset and owned pointer slots.
// Sprite_MrCobra5870c0, Sprite_Scarab587470, Sprite_ScarabCrunchyButton588000,
// Sprite_ScarabCrunchyBackground5882e0, Sprite_ScarabCrunchDisplay5885b0,
// Sprite_ScarabSmoke588ab0 and Sprite_VaseLid588e40.
const t=address=>Object.freeze({address}),rows={
 cobra:[0x5c2498,0x5c2464,0x5c2454,0x5c2444,0x5c2780,0x5c2778,0x3c74,0x3c68,[0x3c60]],
 scarab:[0x5c2800,0x5c27cc,0x5c27bc,0x5c27ac,0x5c2ae8,0x5c2ae0,0x3c84,0x3c78,[0x3c70,0x3c74]],
 button:[0x5c2b68,0x5c2b34,0x5c2b24,0x5c2b14,0x5c2e50,0x5c2e48,0x3c74,0x3c68,[]],
 background:[0x5c2eb0,0x5c2e7c,0x5c2e6c,0x5c2e5c,0x5c3198,0x5c3190,0x3c74,0x3c68,[]],
 display:[0x5c31f8,0x5c31c4,0x5c31b4,0x5c31a4,0x5c34e8,0x5c34e0,0x3c94,0x3c88,[0x3c60,0x3c64,0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78]],
 smoke:[0x5c3568,0x5c3534,0x5c3524,0x5c3514,0x5c3850,0x5c3848,0x3c74,0x3c68,[]],
 vase:[0x5c38d0,0x5c389c,0x5c388c,0x5c387c,0x5c3bb4,0x5c3bac,0x3c74,0x3c68,[]],
},byTable=new WeakMap(),tables={};
for(const[k,r]of Object.entries(rows)){const[root,host,member,head,vb,hostVb,size,headOffset,pointers]=r;const table=Object.freeze({root:t(root),host:t(host),member:t(member),head:t(head),vb:Object.freeze({address:vb,field0:-0x130,field4:headOffset-0x130}),hostVb:Object.freeze({address:hostVb,field0:-4,field4:headOffset-0x3434}),size,headOffset,pointers:Object.freeze(pointers)});tables[k]=table;byTable.set(table.root,k);registerNativeScenePropTables('scarab'+k,table.root,table.host);}
export const NATIVE_SCARAB_CRUNCH_CHILD_TABLES=Object.freeze(tables);
export const nativeScarabCrunchChildKind=table=>byTable.get(table)??null;
const projected=new WeakMap();
export function nativeScarabCrunchChildView(raw,kind){const t=tables[kind],h=nativeRuntimeMemoryFor(raw);if(!t||!h||h.bytes(h.owner(raw)).length!==t.size)throw Error('Native Scarab Crunch child requires its exact allocation and kind.');const actor=createNativeActorStorage(h,h.owner(raw),'alpo');if(projected.has(actor)&&projected.get(actor)!==kind)throw Error('Native Scarab Crunch child cannot change class projection.');
 if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),s=actor.execution;for(let o=0x3c60;o<t.headOffset;o+=4)v.pointers.delete(o);for(const o of t.pointers)v.pointers.add(o);const tail=v.record(0x3c60,t.headOffset-0x3c60);
  for(let o=0x3c60;o<t.headOffset;o+=4)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>tail['field'+(o-0x3c60).toString(16)],set:x=>{tail['field'+(o-0x3c60).toString(16)]=x;}});
  for(let o=0x3c60;o<t.headOffset;o++)Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x3c60).toString(16)],set:x=>{tail['flag'+(o-0x3c60).toString(16)]=x;}});
  for(const o of[t.headOffset,t.headOffset+4,t.headOffset+8])v.pointers.add(o);v.embed(s,'field'+t.headOffset.toString(16),v.record(t.headOffset,12));projected.set(actor,kind);}
 if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(actor,k));return actor;}
