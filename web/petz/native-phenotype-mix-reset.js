import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetLnzCleanup} from './native-pet-lnz-cleanup.js';
import {createNativeLnzClothingConstruction} from './native-lnz-clothing-construction.js';
import {createNativeLnzFurLifecycle} from './native-lnz-fur-lifecycle.js';
import {nativeLnzFurAllocationView,nativeLnzFurAllocationOwner} from './native-lnz-fur-storage.js';
import {nativeLnzAdjustmentAllocationOwner} from './native-lnz-clothing-loading.js';
import {createNativeTextureOwnership} from './native-texture-ownership.js';
import {createNativeLnzLoading} from './native-lnz-loading.js';
// XSex::ResetBeforeMixTraits4867a0..486b17; only its reached members are reset.
export function createNativePhenotypeMixReset(world){
 const nil=x=>x===null||x===0,native=e=>Number.isInteger(e?.nativeCode),call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native phenotype reset requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native phenotype reset requires synchronous ${n}.`);return r;},alloc=n=>call('allocateNativePetConstruction',n>>>0),free=p=>call('freeNativePetConstruction',nativeLnzFurAllocationOwner(p)),fur=createNativeLnzFurLifecycle(world),clothing=createNativeLnzClothingConstruction(world);
 const heap=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)throw Error('Native phenotype reset requires shared backing.');return h;},bytes=(p,o,n)=>heap(p).bytes(p,o,n),data=p=>{const b=bytes(p);return new DataView(b.buffer,b.byteOffset,b.byteLength);};
 function frame(p,n,operation){const h=heap(p),b=call('getNativePhenotypeMixResetStackBytes',n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error('Native phenotype reset requires exact automatic bytes.');const raw=h.registerStackStorage(b),v=createNativeHeapRecordViews(h,raw);try{const r=operation(h,raw,v);h.releaseStackStorage(raw);return r;}catch(e){if(native(e))h.releaseStackStorage(raw);throw e;}}
 function zeroTriples(p,first,count){if(count===0)return;bytes(p,Math.imul(first,12),Math.imul(count,12)>>>0).fill(0);}
 function resizeTriples(vector,wanted){return frame(vector,16,(h,raw,v)=>{v.pointers.add(0);const saved=v.record(0,4);const capacity=vector.field8;if(wanted>capacity){v.record(8,4).field0=capacity<<1;v.record(12,4).field0=wanted;v.record(4,4).field0=1;const grown=Math.max(wanted,Math.max(capacity<<1,1)),old=vector.field0;saved.field0=old;vector.field8=grown;const fresh=alloc(Math.imul(grown,12)),count=vector.field4;vector.field0=fresh;zeroTriples(fresh,0,count);const copied=vector.field4,source=saved.field0,destination=vector.field0;if(copied>0){const src=data(source),dst=data(destination);for(let i=0;i<copied;i++)for(let j=0;j<3;j++)dst.setInt32(i*12+j*4,src.getInt32(i*12+j*4,true),true);}const discardedCount=vector.field4,discardedOld=saved.field0;void discardedCount;void discardedOld;const previous=saved.field0;if(!nil(previous)){free(previous);saved.field0=null;}}const previous=vector.field4;if(wanted>previous)zeroTriples(vector.field0,previous,(wanted-previous)|0);vector.field4=wanted;return vector;});}
 function releaseVector(vector,markings=false){if(markings)fur.destroyMarkings(vector.field0,vector.field4);const p=vector.field0;if(!nil(p)){free(p);vector.field0=null;}}
 function reset(receiver){return frame(receiver,8,(h,raw,v)=>{v.pointers.add(4);const fill=v.record(0,4),saved=v.record(4,4);let stage=-1;
  const pending=()=>nativeLnzFurAllocationView(saved.field0,'fur');
  try{createNativePetLnzCleanup(null,world).clearSection(receiver.field8b0);const section=receiver.field8b0;section.field0.set([75,105,100,0]);section.field104=1;const clothes=receiver.field3218;clothing.clearVector(clothes,0,'flat');clothing.clearVector(clothes,12,'added');const adjustment=receiver.field3210;if(!nil(adjustment)){free(nativeLnzAdjustmentAllocationOwner(adjustment));receiver.field3210=null;}const previous=receiver.field3214;if(!nil(previous)){fur.destroy(nativeLnzFurAllocationView(previous,'fur'));free(previous);receiver.field3214=null;}
   const allocated=alloc(0xb0),value=nil(allocated)?null:nativeLnzFurAllocationView(allocated,'fur');saved.field0=value;stage=0;if(!nil(value)){value.field0=receiver;for(let i=0;i<5;i++){value.field4[i*2]=-1;value.field4[i*2+1]=-1;}
    value.field68.field8=0;value.field68.field0=null;value.field68.field4=0;value.field68.field0=nativeLnzFurAllocationView(alloc(0),'ints');stage=1;
    value.field74.field0=null;value.field74.field4=0;value.field74.field8=0;value.field74.field0=alloc(0);stage=2;
    value.field80.field0=null;value.field80.field4=0;value.field80.field8=0;value.field80.field0=nativeLnzFurAllocationView(alloc(0),'markings');stage=3;
    value.field8c=100;value.field90=100;value.field94.field8=0;value.field94.field0=null;value.field94.field4=0;value.field94.field0=nativeLnzFurAllocationView(alloc(0),'ints');stage=4;
    value.fielda0.field8=0;value.fielda0.field0=null;value.fielda0.field4=0;value.fielda0.field0=nativeLnzFurAllocationView(alloc(0),'ints');stage=5;value.fieldac=0;fill.field0=-1;for(let i=0;i<15;i++)value.field2c[i]=fill.field0;
   }stage=-1;receiver.field3214=value;receiver.field33a8[0]=0;
   const owned=receiver.field8cc,count=owned.field4,base=owned.field0,pointers=nativeRuntimeMemoryFor(base)?.pointerWords(base)??base;for(let i=0,remaining=count;remaining!==0;i++,remaining=(remaining-1)|0){const entry=pointers[i];if(!nil(entry)){createNativeTextureOwnership(world).destroy(entry,1);pointers[i]=null;}}owned.field4=0;receiver.field8d8=0;
   for(let i=511;i>=0;i--){const row=receiver.field8dc[i];row.field0=-1;row.field4=1;const oldCount=row.field8.field4;row.field8.field4=0;void oldCount;}
   if(receiver.field8>0)for(let i=0;;){if(receiver.field74[i]>0)receiver.field35cc[i]=0;const count=receiver.field8;i++;if(i>=count)break;}
   receiver.field14=2;receiver.field37cc=0;receiver.field37d0=0;receiver.field37d4.fill(0,0,5120);receiver.field87d4.fill(0,0,5120);receiver.field10014.fill(0,0,48);receiver.field100d4.fill(0,0,1536);
   for(const [key,value]of[['field118d8',0],['field118dc',0],['field118e0',100],['field118e4',0],['field118e8',0],['field118ec',100],['field118f0',0],['field118f4',100],['field118f8',0],['field118fc',100],['field11900',130]])receiver[key]=value;
   receiver.field11904.fill(0,0,512);receiver.field12104.fill(0,0,512);receiver.field12904=0;receiver.field15108=0;receiver.fieldc=10;receiver.field10=10;receiver.field1510c=0;
   const triples=receiver.field1ec74,n=triples.field4,p=triples.field0;zeroTriples(p,0,n);const wanted=receiver.fieldc;resizeTriples(triples,wanted);receiver.field1b268=0;receiver.field1b26c=0;receiver.field1ca70.fill(0,0,512);receiver.field1d270.fill(0,0,512);receiver.field1da70.fill(0,0,512);
   for(let i=0;i<512;i++){receiver.fieldd7d4[i]=248;receiver.fielde7d4[i]=244;receiver.fieldefd4[i]=2;}for(let i=0;i<512;i++)receiver.fielddfd4[i]=receiver.fieldd7d4[i];receiver.fieldf7d4.fill(-1,0,512);createNativeLnzLoading(world).availableGroups(receiver);
  }catch(e){if(native(e)&&stage>=0){if(stage>=5)releaseVector(pending().fielda0);if(stage>=4)releaseVector(pending().field94);if(stage>=3)releaseVector(pending().field80,true);if(stage>=2)releaseVector(pending().field74);if(stage>=1)releaseVector(pending().field68);free(saved.field0);}throw e;}
 });}
 return{reset,resizeTriples};
}
