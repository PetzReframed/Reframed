import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativePetHistoryReading} from './native-pet-history-reading.js';
//4ee5a0..4ee744: tagged time/value samples, strict interval gate and FIFO limit.
export function createNativePetInteractionHistory(world){
 const nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native interaction history requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native interaction history requires synchronous ${n}.`);return r;};
 const memory=x=>{const h=nativeRuntimeMemoryFor(x);if(!h)throw Error('Native interaction history requires shared storage.');return h;},get=(h,x,o)=>{const b=h.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},put=(h,x,o,v)=>{const b=h.bytes(x,o,4);new DataView(b.buffer,b.byteOffset,4).setInt32(0,v,true);};
 function allocate(n){const raw=call('allocateNativePetConstruction',Math.max(n,1));if(nil(raw)){const state=call('getRawMemoryErrorState');state.parameter=String(n|0);state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native history allocation failed'),{nativeCode:state.code});}memory(raw).bytes(raw).fill(0);return raw;}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function create(tag){const raw=allocate(32),h=memory(raw);let first=false;try{put(h,raw,0,tag);put(h,raw,4,30);h.writePointer(raw,8,null);put(h,raw,12,0);put(h,raw,16,0);h.writePointer(raw,8,allocate(0));first=true;h.writePointer(raw,20,null);put(h,raw,24,0);put(h,raw,28,0);h.writePointer(raw,20,allocate(0));return raw;}catch(e){if(Number.isInteger(e?.nativeCode)){if(first)free(h.readPointer(raw,8));free(raw);}throw e;}}
 function appendScalar(vector,value,timestamps){const h=memory(vector),needed=(get(h,vector,4)+1)|0;if(needed>get(h,vector,8))createNativePetHistoryReading(world).resize(vector,Math.max(needed,Math.max((get(h,vector,8)*2)|0,1)),timestamps);const count=(get(h,vector,4)+1)|0;let raw;if(!timestamps)raw=h.readPointer(vector,0);put(h,vector,4,count);if(timestamps)raw=h.readPointer(vector,0);const offset=(count-1)*4;put(h,raw,offset,0);if(timestamps)put(h,raw,offset,call('nextUnixTime',null));put(h,raw,offset,value);}
 function shift(vector){const h=memory(vector),raw=h.readPointer(vector,0),count=(get(h,vector,4)-1)|0;put(h,vector,4,count);if(count>0)h.bytes(raw).copyWithin(0,4,4+count*4);}
 function record(history,tag,value,interval){const h=memory(history),now=call('nextUnixTime',null),count=get(h,history,4);let found=null;if(count>0){const storage=h.readPointer(history,0);for(let i=0;i<count;i++){const row=h.readPointer(storage,i*4);if(get(h,row,0)===tag){found=row;break;}}}
  if(!nil(found)){const timestamps=h.bytes(found,8,12),last=get(h,h.readPointer(timestamps,0),get(h,timestamps,4)*4-4);if(((now-last)|0)<=interval)return;const values=h.bytes(found,20,12);if(get(h,values,4)===get(h,found,4)){shift(values);shift(timestamps);}appendScalar(values,value,false);appendScalar(timestamps,now,true);return;}
  const row=create(tag),values=h.bytes(row,20,12),timestamps=h.bytes(row,8,12);if(get(h,values,4)===get(h,row,4)){shift(values);shift(timestamps);}appendScalar(values,value,false);appendScalar(timestamps,now,true);createNativePetHistoryReading(world).append(h.bytes(history,0,12),row);
 }
 return{record,create};
}
