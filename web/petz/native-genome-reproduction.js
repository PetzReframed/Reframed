import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGenomeCopy} from './native-genome-copy.js';
import {randomSample} from './goal-selection.js';
// Gamete4bd3e0 and two-gamete Genome constructor4bca20. The crossover
// retains one chromosome prefix and assigns the other parent's suffix.
export function createNativeGenomeReproduction(world){
 const fail=n=>{throw Error(`Native genome reproduction requires ${n}.`);},nil=p=>p===null||p===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const contexts=new WeakMap(),tables=[0x5b68b8,0x5b6870,0x5b6864],rtti=[0x6489e8,0x6489a0,0x648980];
 const heap=p=>nativeRuntimeMemoryFor(p)??fail('shared allocation');
 function record(raw,size){const h=heap(raw),base=h.owner(raw),offset=h.bytes(raw).byteOffset-base.byteOffset;let c=contexts.get(base);if(!c){c=createNativeHeapRecordViews(h,base);contexts.set(base,c);}for(const o of size===24?[0,12]:size===16?[4]:size===12?[0]:[])c.pointers.add(offset+o);const v=c.record(offset,size);if(raw instanceof Uint8Array)for(let o=0;o<size;o+=4){const k='field'+o.toString(16);if(!Object.hasOwn(raw,k))Object.defineProperty(raw,k,{get:()=>v[k],set:x=>{v[k]=x;}});}return v;}
 const pointer=(p,i)=>heap(p).readPointer(p,i*4),put=(p,i,v)=>heap(p).writePointer(p,i*4,v);
 const alloc=n=>call('allocateNativePetConstruction',n>>>0),free=p=>call('freeNativePetConstruction',p);
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function grow(v,capacity){const old=v.field0;v.field8=capacity;const fresh=alloc(Math.imul(capacity,4)),count=v.field4;v.field0=fresh;heap(fresh).bytes(fresh,0,Math.imul(count,4)).fill(0);const copies=v.field4,target=v.field0;for(let i=0;i<copies;i++)put(target,i,pointer(old,i));if(!nil(old))free(old);return v;}
 function reserve(v,wanted){const capacity=v.field8;if(wanted>capacity)grow(v,Math.max(1,(capacity<<1)|0,wanted));}
 function cast(raw,index){if(nil(raw))return raw;const t=record(raw,16).field0,a=t?.address??t;if(tables.includes(a))return a===tables[index]?raw:null;return call('castNativeGenomeCopyChromosome',raw,0,0x6489c8,rtti[index],0);}
 function clone(raw){const table=record(raw,16).field0;return createNativeGenomeCopy(world).cloneChromosome(raw,table);}
 function assignAllele(to,from){const flag=from.flag12;to.flag12=flag;to.field4=from.field4;if(flag===0)to.field8=from.field8;to.fieldc=from.fieldc;to.flag10=from.flag10;to.flag11=from.flag11;}
 function allele(raw,index){let c=contexts.get(raw);if(!c){c=createNativeHeapRecordViews(heap(raw),raw);contexts.set(raw,c);}return c.record(index*20,20);}
 function createGamete(input,output){const genome=record(input,24),h=heap(input),bytes=call('getNativeGenomeGameteStackBytes',20);if(!(bytes instanceof Uint8Array)||bytes.length!==20)fail('20 automatic/argument bytes');const raw=h.registerStackStorage(bytes);h.writePointer(raw,16,output);let v;
  try{for(let kind=0;kind<3;kind++){
    const first=genome.field0,second=genome.fieldc,a=pointer(first,kind),b=pointer(second,kind),ao=kind===1?12:8,bo=kind===0?4:kind===1?8:12,flagOffset=kind===0?3:16;
    h.writePointer(raw,ao,a);h.writePointer(raw,bo,b);const chooseA=draw()%100<50;h.bytes(raw,flagOffset,1)[0]=Number(chooseA);const result=clone(chooseA?a:b);if(kind===1)h.writePointer(raw,4,result);
    const count=record(result,16).field8,start=count>0?draw()%((count+1)|0):0;
    for(let i=start;i<count;i++){const selected=h.bytes(raw,flagOffset,1)[0]!==0,other=h.readPointer(raw,selected?bo:ao),source=record(other,16).field4,target=record(kind===1?h.readPointer(raw,4):result,16).field4;assignAllele(allele(target,i),allele(source,i));}
    const value=cast(kind===1?h.readPointer(raw,4):result,kind);if(kind===0)v=record(h.readPointer(raw,16),12);if(kind===2){const capacity=v.field8,wanted=(v.field4+1)|0;if(wanted>capacity)grow(v,Math.max(1,(v.field8<<1)|0,wanted));}else reserve(v,(v.field4+1)|0);const countAfter=(v.field4+1)|0;let backing;if(kind===1)backing=v.field0;v.field4=countAfter;if(kind!==1)backing=v.field0;put(backing,countAfter-1,null);put(backing,countAfter-1,value);
   }
  }finally{h.releaseStackStorage(raw);}
 }
 // Port addition (Behavior Options > Affinity Goals' litter rules of two kinds, native-affinity-rules.js): a litter of
 // two kinds takes the carrier's kind. gamete is the other parent's, carrier a second gamete of the
 // carrier's own genome. carrier gives gamete the alleles at genes ([kind, [gene indices]] rows) and, unless a row is
 // of chromosome 2, its chromosome 2 (the LnZ genes BodyDef 4c8260 reads) whole; the chromosome 2 gamete gives up goes
 // to carrier, whose rows the caller destroys as it destroys its own. Nothing is drawn.
 function takeCarrierLine(gamete,carrier,genes){
  const a=record(gamete,12).field0,b=record(carrier,12).field0;
  if(!genes.some(([kind])=>kind===2)){const own=pointer(a,2);put(a,2,pointer(b,2));put(b,2,own);}
  for(const [kind,indices] of genes){const to=record(pointer(a,kind),16),from=record(pointer(b,kind),16);for(const i of indices)if(i<to.field8&&i<from.field8)assignAllele(allele(to.field4,i),allele(from.field4,i));}
 }
 // Port addition (Affinity Goals' part mixing of a dog and a pig, native-affinity-rules.js): each of gamete's
 // chromosome 2 genes (indices) whose breed id (the allele's value) foreign refuses takes the allele of that gene in
 // from (a gamete) or, without from, the breed id and seed own() gives ({breed, seed}, asked once). Nothing is drawn, and
 // a gamete without such a gene is not written. Returns how many genes changed.
 function keepBreedKind(gamete,indices,foreign,{from=null,own=null}={}){
  const chromosome=g=>record(pointer(record(g,12).field0,2),16),to=chromosome(gamete),source=from===null?null:chromosome(from);let changed=0,value=null;
  for(const i of indices){
   if(i>=to.field8)continue;const target=allele(to.field4,i);if(target.flag12!==0||target.field4<0||!foreign(target.field4&65535))continue;
   if(source!==null){if(i>=source.field8)continue;assignAllele(target,allele(source.field4,i));}
   else{value??=own();target.field4=value.breed;target.field8=value.seed;}
   changed++;
  }
  return changed;
 }
 // Whether a genome (both sides' chromosome 2) holds the breed id at one of the genes (indices).
 function holdsBreed(genome,indices,id){
  const g=record(genome,24);
  for(const side of [g.field0,g.fieldc]){const c=record(pointer(side,2),16);for(const i of indices)if(i<c.field8){const a=allele(c.field4,i);if(a.flag12===0&&a.field4>=0&&(a.field4&65535)===id)return true;}}
  return false;
 }
 function combine(raw,maternal,paternal){const out=record(raw,24),a=record(maternal,12),b=record(paternal,12);let stage=-1;
  const vector=offset=>({get field0(){return out['field'+offset.toString(16)];},set field0(v){out['field'+offset.toString(16)]=v;},get field4(){return out['field'+(offset+4).toString(16)];},set field4(v){out['field'+(offset+4).toString(16)]=v;},get field8(){return out['field'+(offset+8).toString(16)];},set field8(v){out['field'+(offset+8).toString(16)]=v;}}),left=vector(0),right=vector(12),release=v=>{const p=v.field0;if(!nil(p)){free(p);v.field0=null;}};
  try{const initial=a.field4;out.field8=initial;out.field0=null;out.field4=0;out.field0=alloc(Math.imul(initial,4));stage=0;const count=b.field4;out.fieldc=null;out.field10=0;out.field14=count;out.fieldc=alloc(Math.imul(count,4));stage=1;
   for(const v of [left,right]){reserve(v,3);const before=v.field4;if(before<3)heap(v.field0).bytes(v.field0,before*4,(3-before)*4).fill(0);v.field4=3;}
   for(let kind=0;kind<3;kind++)for(let side=0;side<2;side++){let source,target;if(side===0){source=a.field0;target=left.field0;}else{target=right.field0;source=b.field0;}const chromosome=pointer(source,kind),value=cast(clone(chromosome),kind);put(target,kind,value);}return raw;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage>=1)release(right);if(stage>=0)release(left);}throw error;}
 }
 return{createGamete,combine,takeCarrierLine,keepBreedKind,holdsBreed,vector:raw=>record(raw,12),grow,reserve};
}
