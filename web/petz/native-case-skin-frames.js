import {createNativeSpritePixelEncoding} from './native-sprite-pixel-encoding.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSpriteLoading} from './native-sprite-loading.js';
import {getNativeFilmstripCache} from './native-filmstrip-loading.js';
//438540 creates/finishes Case sprite sequences;43b290 appends a cropped frame.
//43b210 preserves the original name allocation/free order. Pixel compression
//43b420 is a required real child, never replaced with an empty frame.
export function createNativeCaseSkinFrames(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case skin frames requires ${n}.`);return world[n](...a);},sprites=createNativeSpriteLoading(world),nil=x=>x===null||x===0;
 const bytes=x=>nativeRuntimeMemoryFor(x)?.bytes(x)??x;
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Case skin allocation failed'),{nativeCode:e.code});}bytes(p).fill(0);return p;}
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 const copy=(to,t,from,f,n)=>{const a=bytes(to),b=bytes(from),x=new DataView(a.buffer,a.byteOffset,a.length),y=new DataView(b.buffer,b.byteOffset,b.length);let i=0;for(;i+4<=n;i+=4)x.setUint32(t+i,y.getUint32(f+i,true),true);for(;i<n;i++)a[t+i]=b[f+i];};
 function setName(sprite,name){const source=typeof name==='string'?Uint8Array.from([...name].map(c=>c.charCodeAt(0)).concat(0)):bytes(name);if(nil(name)||source[0]===0)return false;const length=()=>{const n=source.indexOf(0);if(n<0)throw Error('Native Case skin name requires NUL.');return n+1;};length();free(sprite.field10);const out=allocate(length());sprite.field10=out;copy(out,0,source,0,length());return true;}
 function appendFrame(sprite,dib,rect,anchor){if(rect.field0>=rect.field8)return false;if(rect.field4>=rect.fieldc)return false;const heap=nativeRuntimeMemoryFor(sprite),scratch=call('getNativeCaseSkinFrameStackBytes',28),stack=heap.registerStackStorage(scratch),frame=heap.bytes(stack).subarray(0,24),d=new DataView(frame.buffer,frame.byteOffset,frame.length);
  d.setUint16(0,rect.field0-anchor.field0,true);d.setUint16(2,rect.field4-anchor.field4,true);d.setUint16(4,0,true);d.setUint16(6,0,true);d.setUint16(8,rect.fieldc-rect.field4,true);d.setUint16(10,rect.field8-rect.field0,true);d.setInt32(12,sprite.field4,true);d.setInt32(16,0,true);d.setInt32(20,2,true);
  try{if(!(world.encodeNativeSpritePixels43b420?call('encodeNativeSpritePixels43b420',sprite,frame,dib,rect):createNativeSpritePixelEncoding(world).encode(sprite,frame,dib,rect))){heap.releaseStackStorage(stack);return false;}
   const needed=(sprite.field1c+1)|0;if(needed>sprite.field20){const cap=Math.max(needed,1,(sprite.field20*2)|0),old=sprite.field18;sprite.field20=cap;const fresh=allocate(Math.imul(cap,24)),count=sprite.field1c;sprite.field18=fresh;bytes(fresh).fill(0,0,count*24);const live=sprite.field1c,target=sprite.field18;for(let i=0;i<live;i++)copy(target,i*24,old,i*24,24);free(old);}
   const count=sprite.field1c,backing=sprite.field18;sprite.field1c=(count+1)|0;bytes(backing).fill(0,count*24,(count+1)*24);copy(backing,count*24,frame,0,24);heap.releaseStackStorage(stack);return true;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 function appendPointer(row,value){const needed=(row.field4+1)|0;if(needed>row.field8){const cap=Math.max(needed,1,(row.field8*2)|0),old=row.field0;row.field8=cap;const fresh=allocate(cap*4),heap=nativeRuntimeMemoryFor(fresh),count=row.field4;row.field0=heap.pointerWords(fresh);for(let i=0;i<count;i++)row.field0[i]=null;const live=row.field4,target=row.field0;for(let i=0;i<live;i++)target[i]=old[i];free(old);}const count=row.field4,backing=row.field0;row.field4=(count+1)|0;backing[count]=null;backing[count]=value;}
 function append(strip,name,left,top,right,bottom,anchorX,anchorY,mode){
  const memory=nativeRuntimeMemoryFor(strip);if(memory&&!Object.hasOwn(strip,'field144')){Object.defineProperty(strip,'field144',{get:()=>memory.readPointer(strip,0x144),set:x=>memory.writePointer(strip,0x144,x)});Object.defineProperty(strip,'field14c',{get:()=>new DataView(memory.bytes(strip).buffer,memory.bytes(strip).byteOffset).getInt32(0x14c,true),set:x=>new DataView(memory.bytes(strip).buffer,memory.bytes(strip).byteOffset).setInt32(0x14c,x,true)});}
  if(mode===0||mode===1){const raw=allocate(0x28);let sprite;try{sprite=sprites.construct(raw);}catch(e){if(Number.isInteger(e?.nativeCode))free(raw);throw e;}strip.field144=sprite;setName(sprite,name);}
  appendFrame(strip.field144,strip.field11c,{field0:left,field4:top,field8:right,fieldc:bottom},{field0:anchorX,field4:anchorY});
  if(mode!==1&&mode!==3)return true;
  strip.field144.field14=strip.field14c;
  if(nil(strip.field148)){const raw=allocate(0x90),heap=nativeRuntimeMemoryFor(raw),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0x84);const entry=v.record(0,0x90),row=v.record(0x84,12);entry.field84=null;entry.field88=0;entry.field8c=0;try{row.field0=heap.pointerWords(allocate(0));}catch(error){if(Number.isInteger(error?.nativeCode))free(raw);throw error;}entry.field0=0;const nameBytes=heap.bytes(raw).subarray(4,0x84);nameBytes[0]=0;Object.defineProperty(entry,'name',{value:nameBytes});Object.defineProperty(entry,'vector',{value:row});strip.field148=entry;nameBytes.set([83,107,105,110,122,0]);entry.field0=(entry.field0+1)|0;appendPointer(getNativeFilmstripCache(world),strip.field148);}
  const entry=strip.field148,sprite=strip.field144;appendPointer(entry.vector,sprite);strip.field14c=(strip.field14c+strip.field144.field1c)|0;return true;
 }
 return{append,appendFrame,setName};
}
