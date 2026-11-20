import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetHistoryReading} from './native-pet-history-reading.js';

// Complete4ee750..4ee8dd: one nine-trait snapshot per local day-of-year.
// The original compares tm_yday alone, including when years differ.
// Original-bug correction: retire the evicted owned40-byte sample before shift.
export function createNativePetHistorySnapshot(world){
 const fail=n=>{throw Error(`Native pet history snapshot requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const memory=x=>nativeRuntimeMemoryFor(x)??fail('shared history storage');
 const data=(h,x,o=0,n=4)=>{const b=h.bytes(x,o,n);return new DataView(b.buffer,b.byteOffset,n);};
 const get=(h,x,o)=>data(h,x,o).getInt32(0,true),put=(h,x,o,v)=>data(h,x,o).setInt32(0,v,true);
 const day=tm=>{const h=nativeRuntimeMemoryFor(tm);if(h)return get(h,tm,0x1c);if(Number.isInteger(tm?.field1c))return tm.field1c;fail('localtime tm_yday');};
 function snapshot(history,info){
  const h=memory(history),bytes=call('getNativePetHistorySnapshotStackBytes',12);if(!(bytes instanceof Uint8Array)||bytes.length!==12)fail('12 automatic bytes');const raw=h.registerStackStorage(bytes);
  const clock=world.nextUnixTime;if(typeof clock!=='function')fail('nextUnixTime');const now=()=>{const r=clock.call(world,null);if(r?.then)fail('synchronous nextUnixTime');return r;};
  let sample=null,constructing=false;
  try{
   const count=get(h,history,16);
   if(count!==0){const localtime=world.localtime;if(typeof localtime!=='function')fail('localtime');const convert=p=>{const r=localtime.call(world,p);if(r?.then)fail('synchronous localtime');return day(r);};
    const previous=h.readPointer(h.readPointer(history,12),(count-1)*4),oldDay=convert(h.bytes(previous,0,4));put(h,raw,0,now());
    if(oldDay===convert(h.bytes(raw,0,4))){h.releaseStackStorage(raw);return;}
   }
   if(get(h,history,16)===10){const vector=h.readPointer(history,12),remaining=get(h,history,16)-1;put(h,history,16,remaining);const evicted=h.readPointer(vector,0);if(!nil(evicted))call('freeNativePetConstruction',evicted);if(remaining>0)h.bytes(vector).copyWithin(0,4,4+remaining*4);}
   sample=call('allocateNativePetConstruction',40);h.writePointer(raw,0,sample);constructing=true;
   if(!nil(sample)){
    put(h,sample,0,now());
    for(let i=0;i<9;i++){
     const trait=nativePetzInfoTraits(info.field9b0.field0)[i],table=trait.field0;
     const value=world.invokeNativeHistorySnapshotTrait===undefined?createNativePetBiorhythmUpdate(world).traitVirtual(trait,table,0xc):call('invokeNativeHistorySnapshotTrait',trait,table,0xc);
     put(h,sample,4+i*4,value);
    }
   }
   // The constructor's exception guard ends before vector growth.
   sample=nil(sample)?null:h.readPointer(raw,0);constructing=false;
   const vector=h.bytes(history,12,12),needed=(get(h,vector,4)+1)|0,capacity=get(h,vector,8);
   if(needed>capacity)createNativePetHistoryReading(world).resize(vector,Math.max(needed,Math.max(capacity<<1,1)),false);
   const countAfter=(get(h,vector,4)+1)|0,destination=h.readPointer(vector,0);put(h,vector,4,countAfter);h.writePointer(destination,(countAfter-1)*4,null);h.writePointer(destination,(countAfter-1)*4,sample);
   h.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructing){const partial=h.readPointer(raw,0);if(!nil(partial))call('freeNativePetConstruction',partial);}h.releaseStackStorage(raw);}throw error;}
 }
 return{snapshot};
}
