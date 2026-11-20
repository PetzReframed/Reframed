import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
//5308a0 wrapper,5314c0 setter,535210 reserve and535050 plain36-byte rows.
export function createNativePersonalityPairWriting(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native personality pair writing requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native personality pair writing requires synchronous ${n}.`);return r;};
 const heap=x=>{const h=nativeRuntimeMemoryFor(x);if(!h)throw Error('Native personality pair writing requires shared storage.');return h;};
 const bytes=x=>nativeRuntimeMemoryFor(x)?heap(x).bytes(x):x,word=(x,n)=>{if(!(x instanceof Uint8Array)&&!nativeRuntimeMemoryFor(x))return x['field'+n.toString(16)];const b=bytes(x);return new DataView(b.buffer,b.byteOffset,b.byteLength).getInt32(n,true);},put=(x,n,v)=>{const b=bytes(x);new DataView(b.buffer,b.byteOffset,b.byteLength).setInt32(n,v,true);};
 const pointer=(x,n)=>nativeRuntimeMemoryFor(x)?heap(x).readPointer(x,n):x['field'+n.toString(16)];
 function frame(h,n,body){const b=call('getNativePersonalityPairWriteStackBytes',n);if(!(b instanceof Uint8Array)||b.length!==n)throw Error(`Native personality pair writing requires ${n} automatic bytes.`);const raw=h.registerStackStorage(b);try{const r=body(raw);h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function construct(raw,offset,count){const b=bytes(raw);b.fill(0,offset,offset+count*36);for(let i=0;i<count;i++){const at=offset+i*36;put(raw,at+16,1);put(raw,at+24,1);}}
 function reserve(manager,capacity){const h=heap(manager);return frame(h,8,local=>{
  const old=pointer(manager,60);put(manager,68,capacity);h.writePointer(local,4,old);
  const next=call('allocateNativePetConstruction',Math.imul(capacity,36)>>>0),count=word(manager,64);h.writePointer(manager,60,next);construct(next,0,count);
  const copied=word(manager,64),destination=pointer(manager,60);
  for(let i=0;i<copied;i++){h.writePointer(local,0,createNativeHeapRecordViews(h,destination).record((i+1)*36,0));for(let n=0;n<32;n+=4)put(destination,i*36+n,word(old,i*36+n));bytes(destination)[i*36+32]=bytes(old)[i*36+32];}
  //Each old plain-row destructor4098f0 is RET; its loop owns no resources.
  if(old!==null&&old!==0)call('freeNativePetConstruction',old);
 });}
 function set(personality,guid,pair){const actor=pointer(personality,20),manager=actor.execution.field4b64.field5bb7c,h=heap(manager);return frame(h,36,local=>{
  const identity=bytes(guid);let index=0,offset=0;
  while(index<word(manager,64)){const rows=pointer(manager,60);if(call('uuidEqual',identity,h.bytes(rows,offset,16),{})!==0){const live=pointer(manager,60),at=index*36,alternate=bytes(live)[at+32]!==0,first=word(pair,0);put(live,at+(alternate?24:16),first);put(live,at+(alternate?28:20),word(pair,4));return;}index++;offset=(offset+36)|0;}
  const last=word(identity,12),third=word(identity,8),first=word(identity,0),second=word(identity,4);put(local,12,last);put(local,8,third);put(local,0,first);const value=word(pair,0),other=word(pair,4);put(local,4,second);put(local,16,value);put(local,20,other);put(local,24,1);put(local,28,0);bytes(local)[32]=0;
  const capacity=word(manager,68),wanted=(word(manager,64)+1)|0;
  if(wanted>capacity){const grown=frame(h,8,tmp=>{put(tmp,0,1);put(tmp,4,word(manager,68)<<1);return Math.max(wanted,word(tmp,4),1);});reserve(manager,grown);}
  const count=(word(manager,64)+1)|0,rows=pointer(manager,60);put(manager,64,count);const at=Math.imul(count,36)-36;construct(rows,at,1);
  put(rows,at,first);put(rows,at+4,second);put(rows,at+8,word(local,8));put(rows,at+12,word(local,12));put(rows,at+16,word(local,16));put(rows,at+20,word(local,20));put(rows,at+24,1);put(rows,at+28,0);bytes(rows)[at+32]=0;
 });}
 //5308d0..53093d and530940..53099c change only an existing row's
 // temporary pair. UuidEqual overwrites the reused GUID argument DWORD;
 // the comparison identity remains captured in a register.
 function temporary(personality,guid,pair,enabled){
  const actor=pointer(personality,20),manager=actor.execution.field4b64.field5bb7c,h=heap(manager);
  return frame(h,4,status=>{h.writePointer(status,0,guid);if(word(manager,64)<=0)return;const identity=bytes(guid);let index=0,offset=0;
   do{const rows=pointer(manager,60);if(call('uuidEqual',identity,h.bytes(rows,offset,16),status)!==0){const live=pointer(manager,60),at=index*36;bytes(live)[at+32]=Number(enabled);if(enabled){put(live,at+24,word(pair,0));put(live,at+28,word(pair,4));}return;}const count=word(manager,64);index++;offset=(offset+36)|0;if(index>=count)return;}while(true);
  });
 }
 return{set,setTemporary:(personality,guid,pair)=>temporary(personality,guid,pair,true),clearTemporary:(personality,guid)=>temporary(personality,guid,null,false)};
}
