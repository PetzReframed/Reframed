import {createNativeStackRand} from './native-stack-rand.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {nativeStackStorage,appendNativeFilmstripWord,readNativeFilmstripWord} from './native-stack-storage.js';
import {compressNativeStack} from './native-stack-compress.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
//435b00 reset33bytes;4351a0 named sequence300bytes. Selection compacts
//unread stack entries before appending a sequence.
export function createNativeFilmstripPlayback(world){
 const frames=createNativeFilmstripFrames(world),strip=p=>p instanceof Uint8Array?createNativeTextureBitmapStorage(p):p;
 const entries=p=>{const heap=nativeRuntimeMemoryFor(p);return heap?heap.pointerWords(p):p;};
 function reset(film,value){const s=strip(film),stack=nativeStackStorage(s.field114);stack.field98=0;stack.field90=0;s.field118=Number(value)&255;}
 // Imported filmstrips can exceed the original 256 frames, including
 // when a second sequence follows unread frames. Keep at most one full
 // filmstrip's budget queued and never append a partial sequence.
 function reserve(stack,length){
  const required=stack.field90+length,capacity=stack.field94;
  if(required<=capacity||required<=256)return true;
  if(required>4096)return false;
  const heap=nativeRuntimeMemoryFor(stack),previous=heap.readPointer(stack,0x9c);
  const size=Math.min(4096,Math.max(required,capacity*2));
  const next=world.allocateNativePetConstruction(size*4);
  if(!next)return false;
  next.set(heap.bytes(previous,0,stack.field90*4));
  stack.words=next;
  stack.field94=size;
  world.freeNativePetConstruction(previous);
  return true;
 }
 function selectNamed(film,name){
  const s=strip(film),first=frames.find(s,name);if(first<0)return;
  compressNativeStack(nativeStackStorage(s.field114));
  const shared=s.field148,count=shared.field88>>>0;let next=1;
  if(count>1){const list=entries(shared.field84);while(next<count&&(first>>>0)>=(list[next].field14>>>0))next++;}
  const sprite=entries(shared.field84)[next-1];let length;
  if(next!==count||(first>>>0)<((sprite.field14+sprite.field1c)>>>0))length=(sprite.field1c-((first-sprite.field14)|0))|0;
  else length=1;
  if(!reserve(nativeStackStorage(s.field114),length))return;
  const end=(first+length)|0;
  for(let frame=first;frame<end;frame=(frame+1)|0){
   const stack=nativeStackStorage(s.field114),position=stack.field90;
   if(!appendNativeFilmstripWord(stack,position,frame))throw new Error('Native filmstrip playback requires allocated stack word.');
   stack.field90=(stack.field90+1)|0;
  }
  if((s.field112&0xffff)===0xffff)s.field112=(first<<16)>>16;
 }
 //4353a0: append the named sequence in reverse; this does not remove frames.
 function selectReverse(film,name){
  const s=strip(film),first=frames.find(s,name);if(first<0)return;
  compressNativeStack(nativeStackStorage(s.field114));
  const shared=s.field148,count=shared.field88>>>0;let next=1;
  if(count>1){const list=entries(shared.field84);while(next<count&&(first>>>0)>=(list[next].field14>>>0))next++;}
  const sprite=entries(shared.field84)[next-1];let length;
  if(next!==count||(first>>>0)<((sprite.field14+sprite.field1c)>>>0))length=(sprite.field1c-((first-sprite.field14)|0))|0;else length=1;
  const end=(first+length)|0;
  if(!reserve(nativeStackStorage(s.field114),length))return;
  for(let frame=(end-1)|0;frame>=first;frame=(frame-1)|0){
   const stack=nativeStackStorage(s.field114),position=stack.field90;
   if(!appendNativeFilmstripWord(stack,position,frame))throw Error('Native reverse Filmstrip requires allocated stack word.');
   stack.field90=(stack.field90+1)|0;
  }
  if((s.field112&65535)===65535)s.field112=(end<<16)>>16;
 }
 function step(film,output){
  const s=strip(film),stack=nativeStackStorage(s.field114);
  // Read the initial WORD before the queue check. Its remaining 254 bytes
  // are zero until a sequence name is copied into the native local.
  const initial=world.global662140??0,low=initial&255,high=(initial>>>8)&255;
  if(stack.field90<=stack.field98){s.field118=1;return false;}
  const cursor=stack.field98,value=readNativeFilmstripWord(stack,cursor);
  if(value===undefined)throw new Error('Native filmstrip step requires reached stack word.');
  let index;
  if(value===0x4000002f)index=createNativeStackRand(()=>world.nextRandom())(stack);
  else {index=value;stack.field98=(cursor+1)|0;}
  const rectangle=(frame)=>{
   const out={field0:0,field4:0,field8:0,fieldc:0};
   if(s.fieldc===1||s.fieldc===2)return frames.rectangle(s,out,frame);
   const bytes=world.getNativeFilmstripPlaybackStackBytes?.(0x158);
   if(!(bytes instanceof Uint8Array)||bytes.length!==0x158)throw new Error('Native filmstrip step requires original 0x158 stack bytes for this bitmap mode.');
   const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
   for(const [i,key] of ['field0','field4','field8','fieldc'].entries())out[key]=data.getInt32(0x18+i*4,true);
   return out;
  };
  if(s.field118!==0){
   const old=rectangle(s.field112),next={};frames.rectangle(s,next,index);
   const dx=(next.field0-old.field0)|0,dy=(next.field4-old.field4)|0;
   //406370 captures top before the first output store, then reads right/bottom.
   const left=output.field0,top=output.field4;
   output.field0=(left+dx)|0;output.field4=(top+dy)|0;
   output.field8=(output.field8+dx)|0;output.fieldc=(output.fieldc+dy)|0;
   output.field8=((output.field0-next.field0)+next.field8)|0;
   output.fieldc=((output.field4-next.field4)+next.fieldc)|0;
  }else{
   const next=rectangle(index),half=(a,b)=>Math.trunc(((a+b)|0)/2);
   const cx=half(next.field0,next.field8),cy=half(next.field4,next.fieldc);
   const dx=(half(output.field0,output.field8)-cx)|0,dy=(half(output.field4,output.fieldc)-cy)|0;
   next.field0=(next.field0+dx)|0;next.field4=(next.field4+dy)|0;
   next.field8=(next.field8+dx)|0;next.fieldc=(next.fieldc+dy)|0;
   output.field0=next.field0;output.field8=next.field8;output.field4=next.field4;output.fieldc=next.fieldc;
  }
  //434600 uses the signed frame WORD with unsigned comparisons; it does
  //not clamp negatives as the preceding rectangle lookup does.
  const signed=(index<<16)>>16,shared=s.field148;
  s.field112=signed;s.field118=1;
  const count=shared.field88>>>0;let next=1;
  if(count>1){const rows=entries(shared.field84);while(next<count&&(signed>>>0)>=(rows[next].field14>>>0))next++;}
  const sprite=entries(shared.field84)[next-1];
  let name=null;
  if((next!==count||(signed>>>0)<((sprite.field14+sprite.field1c)>>>0))&&((signed-sprite.field14)|0)===0){
   const pointer=entries(shared.field84)[next-1].field10,heap=nativeRuntimeMemoryFor(pointer);
   const source=heap?heap.bytes(pointer):pointer;
   if(!(source instanceof Uint8Array))throw new Error('Native filmstrip step requires sequence name bytes.');
   name=new Uint8Array(256);
   let i=0;do {if(i>=source.length||i>=name.length)throw new Error('Native filmstrip step name exceeds available native stack bytes.');name[i]=source[i];}while(name[i++]!==0);
  }else if(low!==0)name=[low,high,0];
  if(name!==null&&name[0]!==0){const destination=s.field10;let i=0;do{if(!(destination instanceof Uint8Array)||i>=destination.length)throw new Error('Native filmstrip step requires writable filename bytes.');destination[i]=name[i];}while(name[i++]!==0);}
  return true;
 }
 return {reset,selectNamed,selectReverse,step,hostServices:{stepNativeToyFilmstrip435da0:step,resetNativeToyFilmstrip435b00:reset,selectNativeToyFilmstrip4351a0:selectNamed}};
}

