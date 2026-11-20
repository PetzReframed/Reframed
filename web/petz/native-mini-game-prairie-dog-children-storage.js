import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {registerNativeScenePropTables} from './native-kitchen-prop-tables.js';
const t=address=>Object.freeze({address}),rows={
 tile:[0x5c5090,0x5c505c,0x5c504c,0x5c503c,0x5c5370,0x5c5368,0x3c74,0x3c68],
 competitor:[0x5c4d30,0x5c4cfc,0x5c4cec,0x5c4cdc,0x5c5010,0x5c5008,0x3c7c,0x3c70],
 away:[0x5c4668,0x5c4634,0x5c4624,0x5c4614,0x5c4948,0x5c4940,0x3c7c,0x3c70],
 gopher:[0x5c4300,0x5c42cc,0x5c42bc,0x5c42ac,0x5c45e4,0x5c45dc,0x3c6c,0x3c60],
 grid:[0x5c49c8,0x5c4994,0x5c4984,0x5c4974,0x5c4cb0,0x5c4ca8,0x3c74,0x3c68],
},byTable=new WeakMap(),tables={};
for(const[k,r]of Object.entries(rows)){const[root,host,member,head,vb,hostVb,size,headOffset]=r;const table=Object.freeze({root:t(root),host:t(host),member:t(member),head:t(head),vb:Object.freeze({address:vb,field0:-0x130,field4:headOffset-0x130}),hostVb:Object.freeze({address:hostVb,field0:-4,field4:headOffset-0x3434}),size,headOffset});tables[k]=table;byTable.set(table.root,k);registerNativeScenePropTables('prairiedog'+k,table.root,table.host);}
export const NATIVE_PRAIRIE_DOG_CHILD_TABLES=Object.freeze(tables);
export const nativePrairieDogChildKind=table=>byTable.get(table)??null;
const projected=new WeakMap();
export function nativePrairieDogChildView(raw,kind){const t=tables[kind],h=nativeRuntimeMemoryFor(raw);if(!t||!h||h.bytes(h.owner(raw)).length!==t.size)throw Error('Native Prairie Dog child requires its exact allocation and kind.');const actor=createNativeActorStorage(h,h.owner(raw),'alpo');if(projected.has(actor)&&projected.get(actor)!==kind)throw Error('Native Prairie Dog child cannot change class projection.');if(!projected.has(actor)){const v=createNativeHeapRecordViews(h,actor),s=actor.execution;if(kind!=='gopher'){for(const o of[0x3c60,0x3c64,0x3c68])v.pointers.delete(o);const tail=v.record(0x3c60,t.headOffset-0x3c60);if(kind==='grid')v.pointers.add(0x3c60);for(let o=0x3c60;o<t.headOffset;o+=4)Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>tail['field'+(o-0x3c60).toString(16)],set:x=>{tail['field'+(o-0x3c60).toString(16)]=x;}});for(let o=0x3c60;o<t.headOffset;o++)Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>tail['flag'+(o-0x3c60).toString(16)],set:x=>{tail['flag'+(o-0x3c60).toString(16)]=x;}});for(const o of[t.headOffset,t.headOffset+4,t.headOffset+8])v.pointers.add(o);v.embed(s,'field'+t.headOffset.toString(16),v.record(t.headOffset,12));}projected.set(actor,kind);}if(raw instanceof Uint8Array&&!raw.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(raw,k,Object.getOwnPropertyDescriptor(actor,k));return actor;}
