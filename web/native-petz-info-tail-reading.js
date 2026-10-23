import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
// PetzInfo4dbe86..4dc1f0 and timed24-byte records4dc5a0/4dc6a0/4dc720.
export function createNativePetzInfoTailReading(world){
 const fail=n=>{throw Error(`Native PetzInfo tail reading requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared PetzInfo storage'),dv=(h,x,o)=>{const b=h.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4);},get=(h,x,o)=>dv(h,x,o).getInt32(0,true),put=(h,x,o,v)=>dv(h,x,o).setInt32(0,v,true);
 function initialize(h,raw,start,count,dynamicClock=false){h.bytes(raw,start*24,count*24).fill(0);if(count===0)return;const clock=world.nextUnixTime;if(!dynamicClock&&typeof clock!=='function')fail('nextUnixTime');for(let i=0;i<count;i++){const offset=(start+i)*24;for(let k=0;k<16;k+=4)put(h,raw,offset+k,0);put(h,raw,offset+16,dynamicClock?call('nextUnixTime',null):clock.call(world,null));}}
 function reserve(vector,capacity){const h=heap(vector),old=h.readPointer(vector,0);put(h,vector,8,capacity);const next=call('allocateNativePetConstruction',capacity*24);h.writePointer(vector,0,next);initialize(h,next,0,get(h,vector,4));const count=get(h,vector,4),target=h.readPointer(vector,0);for(let i=0;i<count;i++)for(let k=0;k<24;k+=4)put(h,target,i*24+k,get(h,old,i*24+k));if(old!==null&&old!==0)call('freeNativePetConstruction',old);}
 function resize(vector,count,dynamicClock=false){const h=heap(vector),capacity=get(h,vector,8);if(count>capacity)reserve(vector,Math.max(count,Math.max((capacity*2)|0,1)));const previous=get(h,vector,4);if(count>previous)initialize(h,h.readPointer(vector,0),previous,count-previous,dynamicClock);put(h,vector,4,count);}
 function read(info,input){const h=heap(info),initial=call('getNativePetSaveStackBytes',0x44);if(!(initial instanceof Uint8Array)||initial.length!==0x44)fail('exact stack bytes');const stack=h.registerStackStorage(initial);
  try{call('readNativePetSaveStream',input,h.bytes(stack,3,1),1);if(h.bytes(stack,3,1)[0]!==0&&get(h,info,0x5bb8c)>0)fail('recursive saved offspring PetzInfo owner construction');
   const captured=world.readNativePetSaveStream;if(typeof captured!=='function')fail('readNativePetSaveStream');if(world.global66aa28===0xacb0003){captured.call(world,input,h.bytes(info,0x5bc44,40),40);captured.call(world,input,h.bytes(info,0x5bc6c,24),24);}else{h.bytes(info,0x5bc44,40).fill(0);h.bytes(info,0x5bc6c,24).fill(0);}
   for(const[offset,size]of [[0x5bbcc,4],[0x5bbd0,4],[0x5bbd4,4],[0x5bbd8,1]])captured.call(world,input,h.bytes(info,offset,size),size);
   for(const offset of [0x5bbdc,0x5bbe8,0x5bbf4]){if(offset===0x5bbdc)captured.call(world,input,h.bytes(stack,4,4),4);else call('readNativePetSaveStream',input,h.bytes(stack,4,4),4);const vector=h.bytes(info,offset,12);resize(vector,get(h,stack,4),offset===0x5bbdc);for(let i=0;i<get(h,stack,4);i++)call('readNativePetSaveStream',input,h.bytes(h.readPointer(vector,0),i*24,24),24);}
  }finally{h.releaseStackStorage(stack);}
 }
 return{read,reserve,resize};
}
