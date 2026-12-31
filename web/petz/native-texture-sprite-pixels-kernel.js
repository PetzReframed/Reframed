import {nativeByteDataView,nativeRuntimeSpan} from '../shared/native-runtime-memory.js';
import {nativeHeapRecordHasDirectFields} from './native-actor-storage.js';
import {copyNativeTextureBytes,copyShortNativeTextureBytes} from './native-texture-images.js';
import {tryCopyPackedNativeTextureSpan} from './native-palette-spans.js';

// The run decoder of 43a970 over its typed arrays. The checked loop in
// native-texture-sprite-pixels.js reads the sprite's live +8 allocation and
// the descriptor's +c offset before every run and its +a width after it, and
// checks every byte access through a helper. Here those two reads are kept
// from the last time they were made until something could change them: the
// only call the runs make is the palette's (views.palette(), at the first
// indexed pixel), and the only stores are into the destination. So the kernel
// runs only when
// - the destination is a Uint8Array over a buffer other than the descriptors'
//   (encoded bytes are still read in order, so they may share its buffer);
// - the sprite is a native heap record whose +8 is a direct field over a buffer
//   other than the destination's, and whose heap's methods are its own (so
//   reading it has no effect and its value depends only on the record's bytes,
//   the heap's pointer tokens and the owner's lifetime).
// After the palette call both values are read again, through the record.
// Every access is bounds-checked where the checked loop checks it, with the
// same failure; reads and stores happen in the same order with the same values.
// Returns false, before doing anything, when the kernel cannot run.
const fail=name=>{throw new Error(`Native texture sprite pixels requires ${name}.`);};
const ACCESS='in-bounds encoded or pixel access',KERNEL_LENGTH=256;
const repeatBytes=Function.prototype.call.bind(Uint8Array.prototype.copyWithin);
const fillRunBytes=Function.prototype.call.bind(Uint8Array.prototype.fill);
function privateRunBytes(bytes){
 return ArrayBuffer.isView(bytes)&&Object.getPrototypeOf(bytes)===Uint8Array.prototype&&
  !Object.hasOwn(bytes,'length')&&!Object.hasOwn(bytes,'buffer')&&
  bytes.buffer instanceof ArrayBuffer&&!bytes.buffer.resizable;
}
const SPRITE_FIELD8=Object.freeze(['field8']);
function steady(sprite,destination){
 if(!nativeHeapRecordHasDirectFields(sprite,SPRITE_FIELD8))return false;
 const span=nativeRuntimeSpan(sprite);
 return span!==null&&span.bytes.buffer!==destination.buffer;
}
export function runNativeTextureSpriteKernel(views,sprite,descriptors,descriptor,source,destination,sourceOffset,destinationOffset,length,stride,mode,descriptorAt=0){
 // Short frames take the checked loop: validation costs more than it saves there.
 if(length<KERNEL_LENGTH||!(destination instanceof Uint8Array)||destination.buffer===descriptors.buffer||!steady(sprite,destination))return false;
 const base=source.byteOffset,mask=mode===3?63:127,full=mode===3?64:128;
 let column=0,palette=null,runs=0,end=null,width=null,blendInput,blendOutput,transparentInput;
 let entries=null,indexedViews,shortViews;
 const writeIndex=index=>{
  if(palette===null||palette===undefined){palette=views.palette();entries=palette instanceof Uint8Array?palette:null;end=null;width=null;}
  // A whole in-bounds pixel: the three checked stores below, without their checks.
  const at=index*4;
  if(entries!==null&&at>=0&&at+2<entries.length&&destinationOffset>=0&&destinationOffset+2<destination.length){
   destination[destinationOffset]=entries[at];destination[destinationOffset+1]=entries[at+1];destination[destinationOffset+2]=entries[at+2];
   destinationOffset=(destinationOffset+3)|0;return;
  }
  for(let component=0;component<3;component++){
   const at=index*4+component;
   if(!(palette instanceof Uint8Array)||at<0||at>=palette.length)fail(ACCESS);
   if(destinationOffset<0||destinationOffset>=destination.length)fail(ACCESS);
   destination[destinationOffset]=palette[at];destinationOffset=(destinationOffset+1)|0;
  }
 };
 function literal(left,skipTransparent){
  if(skipTransparent&&entries===null&&left>=16&&sourceOffset>=0&&sourceOffset+left<=source.length&&
     privateRunBytes(source)&&!Object.hasOwn(source,'byteOffset')&&!Object.hasOwn(source,'byteLength')){
   transparentInput??=nativeByteDataView(source);
   while(left>=4&&transparentInput.getUint32(sourceOffset,true)===0xfdfdfdfd){
    sourceOffset+=4;destinationOffset=(destinationOffset+12)|0;left-=4;
   }
  }
  // Start with live scalar reads until the first visible index has obtained
  // the palette. Its callback can replace data that later indices will use.
  while(left>0&&entries===null){
   if(sourceOffset<0||sourceOffset>=source.length)fail(ACCESS);
   const index=source[sourceOffset++];left--;
   if(skipTransparent&&index===253)destinationOffset=(destinationOffset+3)|0;
   else writeIndex(index);
  }
  if(left<=0)return;
  // The palette callback invalidates both width and end. Only after
  // reloading both can later literals share the three private views.
  // They still check their own source and destination ranges.
  const after=destinationOffset+left*3;
  if(left>=16&&entries.length>=1024&&after<=0x7fffffff&&destinationOffset>=0&&
     after<=destination.length&&source.buffer!==destination.buffer&&entries.buffer!==destination.buffer&&
     tryCopyPackedNativeTextureSpan(destination,entries,destinationOffset,source,sourceOffset,left,false,0,skipTransparent,
       width===null||end===null?undefined:indexedViews??={input:null,colors:null,out:null})){
   sourceOffset+=left;destinationOffset=after;return;
  }
  if(source instanceof Uint8Array&&Number.isInteger(sourceOffset)&&Number.isInteger(destinationOffset)&&
     entries.length>=1024&&sourceOffset>=0&&sourceOffset+left<=source.length&&
     destinationOffset>=0&&after<=destination.length&&after<=0x7fffffff){
   if(skipTransparent){
    for(let i=0;i<left;i++){
     const index=source[sourceOffset++];
     if(index!==253){
      const at=index*4;
      destination[destinationOffset]=entries[at];
      destination[destinationOffset+1]=entries[at+1];
      destination[destinationOffset+2]=entries[at+2];
     }
     destinationOffset+=3;
    }
   }else{
    for(let i=0;i<left;i++){
     const at=source[sourceOffset++]*4;
     destination[destinationOffset]=entries[at];
     destination[destinationOffset+1]=entries[at+1];
     destination[destinationOffset+2]=entries[at+2];
     destinationOffset+=3;
    }
   }
   return;
  }
  for(let i=0;i<left;i++){
   if(sourceOffset<0||sourceOffset>=source.length)fail(ACCESS);
   const index=source[sourceOffset++];
   if(skipTransparent&&index===253)destinationOffset=(destinationOffset+3)|0;
   else writeIndex(index);
  }
 }
 for(;;){
  if(end===null){
   const live=sprite.field8;
   if(live===undefined||typeof live==='boolean')fail('explicit pointer or null');
   if(!(live instanceof Uint8Array)||live.buffer!==source.buffer)fail('comparable live encoded allocation');
   end=live.byteOffset+descriptor.getUint32(descriptorAt+12,true)+length;
  }
  if(!(base+sourceOffset<end))break;
  if(++runs>1048576)fail('bounded encoded run traversal');
  if(sourceOffset<0||sourceOffset>=source.length)fail(ACCESS);
  const control=source[sourceOffset++],count=(control&mask)||full;
  if(mode===1){
   if(control&128)destinationOffset=(destinationOffset+Math.imul(count,3))|0;
   else literal(count,false);
  }else if(mode===2){
   if(control&128)destinationOffset=(destinationOffset+Math.imul(count,3))|0;
   else{
    const size=Math.imul(count,3),d=destinationOffset,s=sourceOffset;
    // Where both tails are in range and copyNativeTextureBytes would copy the run between disjoint bytes, the
    // same bytes are copied here without the two tails and with at most one view (it made three per literal run):
    // a short run directly, a longer one through one view of the source.
    if(d>=0&&d<=destination.length&&s>=0&&s<=source.length&&source instanceof Uint8Array&&size<=source.length-s&&size<=destination.length-d&&
     (destination.buffer!==source.buffer||destination.byteOffset+d+size<=source.byteOffset+s||source.byteOffset+s+size<=destination.byteOffset+d)){
     if(size<=48){
      // BGR runs never call the palette. After reading the width, reuse
      // the two private views until a potentially custom bulk copy.
      if(size>=12&&width!==null)shortViews??={input:null,output:null};
      copyShortNativeTextureBytes(destination,source,d,s,size,shortViews);
     }else{
      if(shortViews)shortViews=undefined;
      destination.set(source.subarray(s,s+size),d);
     }
    }else{
     if(shortViews)shortViews=undefined;
     if(d<0||d>destination.length||s<0||s>source.length)fail(ACCESS);
     copyNativeTextureBytes(destination.subarray(d),source.subarray(s),size);
    }
    sourceOffset=(s+size)|0;destinationOffset=(d+size)|0;
   }
  }else if(mode===3){
   const operation=control>>>6;
   if(operation===0)destinationOffset=(destinationOffset+Math.imul(count,3))|0;
   else if(operation===3){
    const size=Math.imul(count,3),d=destinationOffset,s=sourceOffset;
    if(d>=0&&d<=destination.length&&s>=0&&s<=source.length&&source instanceof Uint8Array&&size<=source.length-s&&size<=destination.length-d&&
     (destination.buffer!==source.buffer||destination.byteOffset+d+size<=source.byteOffset+s||source.byteOffset+s+size<=destination.byteOffset+d)){
     if(size<=48){
      if(size>=12&&width!==null)shortViews??={input:null,output:null};
      copyShortNativeTextureBytes(destination,source,d,s,size,shortViews);
     }else{
      if(shortViews)shortViews=undefined;
      destination.set(source.subarray(s,s+size),d);
     }
    }else{
     if(shortViews)shortViews=undefined;
     if(d<0||d>destination.length||s<0||s>source.length)fail(ACCESS);
     copyNativeTextureBytes(destination.subarray(d),source.subarray(s),size);
    }
    sourceOffset=(s+size)|0;destinationOffset=(d+size)|0;
   }else if(count>=2&&Number.isInteger(sourceOffset)&&Number.isInteger(destinationOffset)&&sourceOffset>=0&&sourceOffset+count*3<=source.length&&destinationOffset>=0&&
     destinationOffset+count*3<=Math.min(destination.length,0x7fffffff)&&privateRunBytes(source)&&privateRunBytes(destination)&&
     source.buffer!==destination.buffer&&!Object.hasOwn(source,'byteOffset')&&!Object.hasOwn(source,'byteLength')&&
     !Object.hasOwn(destination,'byteOffset')&&!Object.hasOwn(destination,'byteLength')){
    blendInput??=nativeByteDataView(source);blendOutput??=nativeByteDataView(destination);
    const stop=sourceOffset+count*3;
    for(;sourceOffset+4<=stop;sourceOffset+=4,destinationOffset+=4){
     const src=blendInput.getUint32(sourceOffset,true),dst=blendOutput.getUint32(destinationOffset,true);
     // Both one-third blends reproduce each channel when these four bytes match.
     if(src===dst)continue;
     const two=operation===1?dst:src,one=operation===1?src:dst;
     const a=Math.imul((two&255)*2+(one&255),0x5556)>>>16;
     const b=Math.imul(((two>>>8)&255)*2+((one>>>8)&255),0x5556)>>>16;
     const c=Math.imul(((two>>>16)&255)*2+((one>>>16)&255),0x5556)>>>16;
     const d=Math.imul((two>>>24)*2+(one>>>24),0x5556)>>>16;
     blendOutput.setUint32(destinationOffset,a|(b<<8)|(c<<16)|(d<<24),true);
    }
    for(;sourceOffset<stop;sourceOffset++,destinationOffset++){
     const src=source[sourceOffset],dst=destination[destinationOffset];
     destination[destinationOffset]=Math.imul(operation===1?src+dst*2:dst+src*2,0x5556)>>>16;
    }
   }else for(let i=0;i<count*3;i++){
    let old,value;
    if(operation===1){
     if(destinationOffset<0||destinationOffset>=destination.length)fail(ACCESS);
     old=destination[destinationOffset];
     if(sourceOffset<0||sourceOffset>=source.length)fail(ACCESS);
     value=source[sourceOffset++];
    }else{
     if(sourceOffset<0||sourceOffset>=source.length)fail(ACCESS);
     value=source[sourceOffset++];
     if(destinationOffset<0||destinationOffset>=destination.length)fail(ACCESS);
     old=destination[destinationOffset];
    }
    destination[destinationOffset]=Math.imul(operation===1?value+old*2:old+value*2,0x5556)>>>16;
    destinationOffset=(destinationOffset+1)|0;
   }
  }else if(control&128){
   if(sourceOffset<0||sourceOffset>=source.length)fail(ACCESS);
   const index=source[sourceOffset++];
   if(index===253)destinationOffset=(destinationOffset+Math.imul(count,3))|0;
   else{
    writeIndex(index);
    const end=destinationOffset+(count-1)*3;
    if(count>=32&&privateRunBytes(entries)&&privateRunBytes(destination)&&
       entries.buffer!==destination.buffer&&destinationOffset>=3&&end<=0x7fffffff&&end<=destination.length){
     // The first checked BGR triple is already in place. Expand only inside
     // this complete run; truncated destinations retain the checked prefix.
     const start=destinationOffset-3;
     const blue=destination[start];
     if(blue===destination[start+1]&&blue===destination[start+2]){
      fillRunBytes(destination,blue,destinationOffset,end);destinationOffset=end;
     }else while(destinationOffset<end){
      const n=Math.min(destinationOffset-start,end-destinationOffset);
      repeatBytes(destination,destinationOffset,start,start+n);destinationOffset+=n;
     }
    }else for(let i=1;i<count;i++)writeIndex(index);
   }
  }else literal(count,true);
  column=(column+count)>>>0;
  if(width===null)width=descriptor.getUint16(descriptorAt+10,true);
  if(column>=width){
   if(width===0)fail('nonzero run row divisor');
   if((column-=width)>=width)column%=width;
   destinationOffset=(((destinationOffset-stride)|0)-width*3)|0;
  }
 }
 return true;
}
