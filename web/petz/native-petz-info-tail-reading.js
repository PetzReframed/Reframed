import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
// PetzInfo4dbd34..4dc1f0 and timed24-byte records4dc5a0/4dc6a0/4dc720.
// read(info,input,readChild): readChild is the full PetzInfo virtual+8 (4db7d0)
// supplied by its composer, keeping the saved-offspring recursion import-free.
export function createNativePetzInfoTailReading(world){
 const fail=n=>{throw Error(`Native PetzInfo tail reading requires ${n}.`);},nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared PetzInfo storage'),dv=(h,x,o)=>{const b=h.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4);},get=(h,x,o)=>dv(h,x,o).getInt32(0,true),put=(h,x,o,v)=>dv(h,x,o).setInt32(0,v,true);
 function initialize(h,raw,start,count,dynamicClock=false){h.bytes(raw,start*24,count*24).fill(0);if(count===0)return;const clock=world.nextUnixTime;if(!dynamicClock&&typeof clock!=='function')fail('nextUnixTime');for(let i=0;i<count;i++){const offset=(start+i)*24;for(let k=0;k<16;k+=4)put(h,raw,offset+k,0);put(h,raw,offset+16,dynamicClock?call('nextUnixTime',null):clock.call(world,null));}}
 function reserve(vector,capacity){const h=heap(vector),old=h.readPointer(vector,0);put(h,vector,8,capacity);const next=call('allocateNativePetConstruction',capacity*24);h.writePointer(vector,0,next);initialize(h,next,0,get(h,vector,4));const count=get(h,vector,4),target=h.readPointer(vector,0);for(let i=0;i<count;i++)for(let k=0;k<24;k+=4)put(h,target,i*24+k,get(h,old,i*24+k));if(old!==null&&old!==0)call('freeNativePetConstruction',old);}
 function resize(vector,count,dynamicClock=false){const h=heap(vector),capacity=get(h,vector,8);if(count>capacity)reserve(vector,Math.max(count,Math.max((capacity*2)|0,1)));const previous=get(h,vector,4);if(count>previous)initialize(h,h.readPointer(vector,0),previous,count-previous,dynamicClock);put(h,vector,4,count);}
 //4dbd3a..4dbe80 saved offspring: stack+8 index (count re-read at4dbe70),
 // +0x18 pending new(0x5bc88), +0x20 local5a79ec reference. EH 0xc frees only the
 // unconstructed pending storage; 0xd/0xe run4acbf0 on the local reference; the
 // child read at -1 retains its owner. 4dbd97 dereferences NULL (explicit here).
 function readOffspring(h,info,input,stack,readChild){const views=createNativeHeapRecordViews(h,stack),links=createNativeReferenceLink(world);for(const o of [0x20,0x24,0x28,0x2c])views.pointers.add(o);const ref=views.record(0x20,16);let state=-1;
  put(h,stack,8,0);if(get(h,info,0x5bb8c)<=0)return;if(typeof readChild!=='function')fail('full saved offspring PetzInfo reader');
  try{for(let i=0;;i++){if(i>3)fail('one of four saved offspring reference slots');const raw=call('allocateNativePetConstruction',0x5bc88);h.writePointer(stack,0x18,raw);state=0xc;const child=nil(raw)?null:constructNativePetzInfo(raw,world);state=-1;
    if(nil(child))fail('non-null saved offspring PetzInfo (original NULL vtable read at4dbd97)');readChild(child,input);
    ref.field8=ref;ref.field4=ref;state=0xd;ref.fieldc=null;ref.field0=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;ref.fieldc=child;links.link(ref,child.field1408);
    const captured=ref.fieldc,slot=info['field'+(0x5bc04+i*16).toString(16)];state=0xe;if(captured!==slot.fieldc){links.detach(slot);slot.fieldc=captured;if(!nil(captured)){const table=slot.field0;if(table?.address===0x5a79ec)links.link(slot,captured.field1408);else call('invokeNativeSavedOffspringReference',slot,table,4,captured.field1408);}}
    state=-1;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(ref);put(h,stack,8,(get(h,stack,8)+1)|0);if(get(h,stack,8)>=get(h,info,0x5bb8c))break;}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(state===0xc)call('freeNativePetConstruction',h.readPointer(stack,0x18));else if(state===0xd||state===0xe)links.destroy(ref,0);}throw error;}
 }
 function read(info,input,readChild){const h=heap(info),initial=call('getNativePetSaveStackBytes',0x44);if(!(initial instanceof Uint8Array)||initial.length!==0x44)fail('exact stack bytes');const stack=h.registerStackStorage(initial);
  try{call('readNativePetSaveStream',input,h.bytes(stack,3,1),1);if(h.bytes(stack,3,1)[0]!==0)readOffspring(h,info,input,stack,readChild);
   const captured=world.readNativePetSaveStream;if(typeof captured!=='function')fail('readNativePetSaveStream');if(world.global66aa28===0xacb0003){captured.call(world,input,h.bytes(info,0x5bc44,40),40);captured.call(world,input,h.bytes(info,0x5bc6c,24),24);}else{h.bytes(info,0x5bc44,40).fill(0);h.bytes(info,0x5bc6c,24).fill(0);}
   for(const[offset,size]of [[0x5bbcc,4],[0x5bbd0,4],[0x5bbd4,4],[0x5bbd8,1]])captured.call(world,input,h.bytes(info,offset,size),size);
   for(const offset of [0x5bbdc,0x5bbe8,0x5bbf4]){if(offset===0x5bbdc)captured.call(world,input,h.bytes(stack,4,4),4);else call('readNativePetSaveStream',input,h.bytes(stack,4,4),4);const vector=h.bytes(info,offset,12);resize(vector,get(h,stack,4),offset===0x5bbdc);for(let i=0;i<get(h,stack,4);i++)call('readNativePetSaveStream',input,h.bytes(h.readPointer(vector,0),i*24,24),24);}
  }finally{h.releaseStackStorage(stack);}
 }
 return{read,reserve,resize};
}
