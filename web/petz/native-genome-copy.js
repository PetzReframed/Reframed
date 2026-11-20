import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeRelationshipIdentityRows} from './native-relationship-identity-rows.js';
// Genome copy4bcc00..4bcdc0 and chromosome clones4be5d0..4be6fc,
//4bc7b0..4bc8dc,4bc8f0..4bca1c. These consume no random samples.
export function createNativeGenomeCopy(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native genome copy requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native genome copy requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,contexts=new WeakMap(),tables=[0x5b68b8,0x5b6870,0x5b6864],rtti=[0x6489e8,0x6489a0,0x648980];
 function record(raw,size){const heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native genome copy requires shared storage.');heap.bytes(raw,0,size);let views=contexts.get(raw);if(!views){views=createNativeHeapRecordViews(heap,raw);contexts.set(raw,views);}for(const o of size===24?[0,12]:size===16?[4]:[])views.pointers.add(o);const view=views.record(0,size);if(raw instanceof Uint8Array&&size<=24)for(let o=0;o<size;o+=4){const k='field'+o.toString(16);if(!Object.hasOwn(raw,k))Object.defineProperty(raw,k,{get:()=>view[k],set:v=>{view[k]=v;}});}return view;}
 const bytes=(raw,o=0,n)=>{const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native genome copy requires shared array backing.');return h.bytes(raw,o,n);},words=raw=>nativeRuntimeMemoryFor(raw).pointerWords(raw);
 function cloneChromosome(source,table=record(source,16).field0){
  const address=table?.address??table;if(!tables.includes(address))return call('invokeNativeGenomeCopyChromosomeVirtual',source,table,4);
  const raw=call('allocateNativePetConstruction',16);if(nil(raw))return null;
  try{const to=record(raw,16),from=record(source,16);to.field4=null;to.field8=from.field8;const capacity=from.field8;to.fieldc=capacity;const values=call('allocateNativePetConstruction',Math.imul(capacity,20)),initial=to.field8;to.field4=values;bytes(values,0,Math.imul(initial,20)).fill(0);const view=createNativeHeapRecordViews(nativeRuntimeMemoryFor(values),values);
   for(let i=0;i<(initial>>>0);i++){const v=view.record(i*20,20);v.fieldc=100;v.flag10=1;v.flag11=0;v.flag12=0;v.field0=0x5b6888;v.field4=-1;v.field8=0;}
   const count=to.field8,destination=to.field4,input=from.field4,sourceViews=count>0?createNativeHeapRecordViews(nativeRuntimeMemoryFor(input),input):null,destViews=count>0?createNativeHeapRecordViews(nativeRuntimeMemoryFor(destination),destination):null;
   for(let i=0;i<count;i++){const a=sourceViews.record(i*20,20),b=destViews.record(i*20,20),flag=a.flag12;b.flag12=flag;b.field4=a.field4;if(flag===0)b.field8=a.field8;b.fieldc=a.fieldc;b.flag10=a.flag10;b.flag11=a.flag11;}to.field0=address;return raw;
  }catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
 }
 function cast(raw,index){if(nil(raw))return raw;const t=record(raw,16).field0,a=t?.address??t;if(tables.includes(a))return a===tables[index]?raw:null;return call('castNativeGenomeCopyChromosome',raw,0,0x6489c8,rtti[index],0);}
 function construct(raw,source){const out=record(raw,24);let stage=-1;
  const vector=offset=>({get pointer(){return out['field'+offset.toString(16)];},set pointer(v){out['field'+offset.toString(16)]=v;},get count(){return out['field'+(offset+4).toString(16)];},set count(v){out['field'+(offset+4).toString(16)]=v;},get capacity(){return out['field'+(offset+8).toString(16)];},set capacity(v){out['field'+(offset+8).toString(16)]=v;}}),release=key=>{const p=out[key];if(!nil(p)){call('freeNativePetConstruction',p);out[key]=null;}};
  try{out.field0=null;out.field4=0;out.field8=3;out.field0=call('allocateNativePetConstruction',12);stage=0;out.fieldc=null;out.field10=0;out.field14=3;out.fieldc=call('allocateNativePetConstruction',12);stage=1;
   const rows=createNativeRelationshipIdentityRows(world);for(const offset of[0,12]){const v=vector(offset);rows.reserveIndexes(v,3);const count=v.count;if(count<3)bytes(v.pointer,count*4,(3-count)*4).fill(0);v.count=3;}
   const from=record(source,24);
   for(let index=0;index<3;index++)for(const key of['field0','fieldc']){let destination,input;if(index===0&&key==='field0'){destination=out[key];input=from[key];}else{input=from[key];destination=out[key];}const chromosome=words(input)[index],table=record(chromosome,16).field0,result=cloneChromosome(chromosome,table);words(destination)[index]=cast(result,index);}
   return raw;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage>=1)release('fieldc');if(stage>=0)release('field0');}throw error;}
 }
 return{construct,cloneChromosome};
}
