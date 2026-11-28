import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
// PetzInfo4dbd34..4dc1f0 and timed24-byte records4dc5a0/4dc6a0/4dc720.
// read(info,input,readChild): readChild is the full PetzInfo virtual+8 (4db7d0)
// supplied by its composer, keeping the saved-offspring recursion import-free.
// The marker that begins every saved PetzInfo record (writeBase, native-pet-save-writing.js).
const RECORD=Uint8Array.from('p.f.magicpetzIII\0',c=>c.charCodeAt(0));
export function createNativePetzInfoTailReading(world){
 const fail=n=>{throw Error(`Native PetzInfo tail reading requires ${n}.`);},nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);return world[n](...args);};
 const heap=x=>nativeRuntimeMemoryFor(x)??fail('shared PetzInfo storage'),dv=(h,x,o)=>{const b=h.bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4);},get=(h,x,o)=>dv(h,x,o).getInt32(0,true),put=(h,x,o,v)=>dv(h,x,o).setInt32(0,v,true);
 function initialize(h,raw,start,count,dynamicClock=false){h.bytes(raw,start*24,count*24).fill(0);if(count===0)return;const clock=world.nextUnixTime;if(!dynamicClock&&typeof clock!=='function')fail('nextUnixTime');for(let i=0;i<count;i++){const offset=(start+i)*24;for(let k=0;k<16;k+=4)put(h,raw,offset+k,0);put(h,raw,offset+16,dynamicClock?call('nextUnixTime',null):clock.call(world,null));}}
 function reserve(vector,capacity){const h=heap(vector),old=h.readPointer(vector,0);put(h,vector,8,capacity);const next=call('allocateNativePetConstruction',capacity*24);h.writePointer(vector,0,next);initialize(h,next,0,get(h,vector,4));const count=get(h,vector,4),target=h.readPointer(vector,0);for(let i=0;i<count;i++)for(let k=0;k<24;k+=4)put(h,target,i*24+k,get(h,old,i*24+k));if(old!==null&&old!==0)call('freeNativePetConstruction',old);}
 function resize(vector,count,dynamicClock=false){const h=heap(vector),capacity=get(h,vector,8);if(count>capacity)reserve(vector,Math.max(count,Math.max((capacity*2)|0,1)));const previous=get(h,vector,4);if(count>previous)initialize(h,h.readPointer(vector,0),previous,count-previous,dynamicClock);put(h,vector,4,count);}
 // Port recovery (petz/pets/bugs/port/a-family-file-with-an-empty-child-slot-stopped-the-start.md). The writer
 // 4db450 sets the has-children byte from slot 0 alone and writes a record for each child among the first +5bb8c
 // slots; this reader takes +5bb8c records whenever the byte is set. A litter saved with an empty slot (part of it
 // grown up) holds fewer records than its count, or records after a clear byte, and the original then reads the
 // mother's tail (+5bc44, the mini-game scores) as a child. Every record begins with RECORD and the tail never
 // does: after the record the byte promises for slot 0, a further record is read only while one follows, and with
 // a clear byte the records that follow fill slots 1 on, slot 0 staying empty. Read back so, the PetzInfo writes
 // the same bytes again, which the payload checksum of 4d8150 verifies. null: no peekNativePetSaveStream, so the
 // reader is the original's.
 function follows(input){const peek=world.peekNativePetSaveStream;if(typeof peek!=='function')return null;const next=new Uint8Array(17);return peek.call(world,input,next,17)===17&&RECORD.every((b,i)=>b===next[i]);}
 //4dbd3a..4dbe80 saved offspring: stack+8 index (count re-read at4dbe70),
 // +0x18 pending new(0x5bc88), +0x20 local5a79ec reference. EH 0xc frees only the
 // unconstructed pending storage; 0xd/0xe run4acbf0 on the local reference; the
 // child read at -1 retains its owner. 4dbd97 dereferences NULL (explicit here).
 // first: the slot of the first record, 1 only for the recovery of records after a clear byte (follows).
 function readOffspring(h,info,input,stack,readChild,first=0){const views=createNativeHeapRecordViews(h,stack),links=createNativeReferenceLink(world);for(const o of [0x20,0x24,0x28,0x2c])views.pointers.add(o);const ref=views.record(0x20,16);let state=-1;
  put(h,stack,8,0);if(get(h,info,0x5bb8c)<=0)return;if(typeof readChild!=='function')fail('full saved offspring PetzInfo reader');
  try{for(let i=0;;i++){if(i>0&&follows(input)===false)break;if(first+i>3)fail('one of four saved offspring reference slots');const raw=call('allocateNativePetConstruction',0x5bc88);h.writePointer(stack,0x18,raw);state=0xc;const child=nil(raw)?null:constructNativePetzInfo(raw,world);state=-1;
    if(nil(child))fail('non-null saved offspring PetzInfo (original NULL vtable read at4dbd97)');readChild(child,input);
    ref.field8=ref;ref.field4=ref;state=0xd;ref.fieldc=null;ref.field0=NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE;ref.fieldc=child;links.link(ref,child.field1408);
    const captured=ref.fieldc,slot=info['field'+(0x5bc04+(first+i)*16).toString(16)];state=0xe;if(captured!==slot.fieldc){links.detach(slot);slot.fieldc=captured;if(!nil(captured)){const table=slot.field0;if(table?.address===0x5a79ec)links.link(slot,captured.field1408);else call('invokeNativeSavedOffspringReference',slot,table,4,captured.field1408);}}
    state=-1;ref.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(ref);put(h,stack,8,(get(h,stack,8)+1)|0);if(get(h,stack,8)>=get(h,info,0x5bb8c))break;}
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(state===0xc)call('freeNativePetConstruction',h.readPointer(stack,0x18));else if(state===0xd||state===0xe)links.destroy(ref,0);}throw error;}
 }
 function read(info,input,readChild){const h=heap(info),initial=call('getNativePetSaveStackBytes',0x44);if(!(initial instanceof Uint8Array)||initial.length!==0x44)fail('exact stack bytes');const stack=h.registerStackStorage(initial);
  try{call('readNativePetSaveStream',input,h.bytes(stack,3,1),1);if(h.bytes(stack,3,1)[0]!==0)readOffspring(h,info,input,stack,readChild);else if(get(h,info,0x5bb8c)>0&&follows(input))readOffspring(h,info,input,stack,readChild,1);
   const captured=world.readNativePetSaveStream;if(typeof captured!=='function')fail('readNativePetSaveStream');if(world.global66aa28===0xacb0003){captured.call(world,input,h.bytes(info,0x5bc44,40),40);captured.call(world,input,h.bytes(info,0x5bc6c,24),24);}else{h.bytes(info,0x5bc44,40).fill(0);h.bytes(info,0x5bc6c,24).fill(0);}
   for(const[offset,size]of [[0x5bbcc,4],[0x5bbd0,4],[0x5bbd4,4],[0x5bbd8,1]])captured.call(world,input,h.bytes(info,offset,size),size);
   for(const offset of [0x5bbdc,0x5bbe8,0x5bbf4]){if(offset===0x5bbdc)captured.call(world,input,h.bytes(stack,4,4),4);else call('readNativePetSaveStream',input,h.bytes(stack,4,4),4);const vector=h.bytes(info,offset,12);resize(vector,get(h,stack,4),offset===0x5bbdc);for(let i=0;i<get(h,stack,4);i++)call('readNativePetSaveStream',input,h.bytes(h.readPointer(vector,0),i*24,24),24);}
  }finally{h.releaseStackStorage(stack);}
 }
 // Port recovery, which 4d8150 (native-pet-save-deserialization.js) runs once the payload checksum has verified a
 // read (follows): the children of a litter read with an empty slot move to the first slots, in order, and +5bb8c
 // becomes their number, as a litter of that many is saved. The mother's next save is then a file the original
 // reads, and a child behind an empty slot 0 comes out with her again (4d1270 restores children only when slot 0
 // holds one). A litter without a gap, and a mother without children, stay as they are. Answers whether it changed.
 function compact(info){
  const h=heap(info),links=createNativeReferenceLink(world),slot=i=>info['field'+(0x5bc04+i*16).toString(16)],children=[0,1,2,3].map(i=>slot(i).fieldc).filter(c=>!nil(c));
  if(!children.length||children.length===get(h,info,0x5bb8c)&&children.every((c,i)=>slot(i).fieldc===c))return false;
  for(let i=0;i<4;i++){const r=slot(i);if(!nil(r.fieldc)&&r.fieldc!==children[i]){links.detach(r);r.fieldc=null;}}
  children.forEach((c,i)=>{const r=slot(i);if(r.fieldc===c)return;r.fieldc=c;const table=r.field0;if(table?.address===0x5a79ec)links.link(r,c.field1408);else call('invokeNativeSavedOffspringReference',r,table,4,c.field1408);});
  put(h,info,0x5bb8c,children.length);return true;
 }
 return{read,reserve,resize,compact};
}
