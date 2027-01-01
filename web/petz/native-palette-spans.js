import {nativeByteDataView} from '../shared/native-runtime-memory.js';

// 24-bit DIB spans shared by the circle and line rasterizers. Callers pass the
// byte views they acquired through checked access for the current primitive;
// span loops make no calls, so that storage cannot move or be freed mid-span.
// Every pixel reads palette[index*4..+2] and writes blue, green, red in order.
// A span that leaves any view, or shares a buffer with the destination, uses
// the per-byte DataView path, so it fails at the same byte after the same
// partial writes.
// A view's buffer never changes, so each check reuses its last view pair.
const bufferCheck=()=>{let last=null,other=null,apart=false;return (pixels,source)=>{if(pixels!==last||source!==other){last=pixels;other=source;apart=pixels.buffer!==source.buffer;}return apart;};};
const paletteApart=bufferCheck(),textureApart=bufferCheck();
const copySolidBytes=Uint8Array.prototype.copyWithin;

// XDrawPort's colour table (663388, 256 bytes) as the circle bodies 4651e0,
// 4657c0, 465a70, 466000 and 466920 and the line routine 4684a0 read it: after
// the aliases of 255, 0, 8 and 9, the whole colour DWORD indexes the table with
// no range check. map is the table's checked view, index the aliased colour.
// An index outside 0..255 reads the original's storage beside the table instead
// of failing. Below it lie the eight 12-byte vectors of
// sCircleDeltaOffsetMemory (663328): a data pointer, then a count and a
// capacity that 464870 sets to 0x20c1 (469730), bytes c1 20 00 00 in every run.
// The pointers and what lies above the table (Vertex4List::s_vinfo at 663488: a
// pointer, then a count and a capacity that follow the polygons drawn so far)
// differ from run to run: the port reads 0 there and further out
// (petz/engine/bugs/port/a-colour-outside-the-colour-table-stopped-the-game.md).
const DELTA_VECTOR_COUNT=[0xc1,0x20,0,0];
export function nativeColorTableByte(map,index){
 if(index>=0&&index<256)return map.getUint8(index);
 if(index>=-96&&index<0){const at=(index+96)%12;if(at>=4)return DELTA_VECTOR_COUNT[at&3];}
 return 0;
}

// One private BGR edge after the caller has checked both surfaces, the
// inclusive address range and its native Bresenham arithmetic.
export function drawNativeBgrEdge(pixels,first,rowStep,xStep,dx,dy,blue,green,red){
 const shallow=dx>dy,major=shallow?dx:dy,minor=shallow?dy:dx;
 const majorStep=shallow?xStep:rowStep,minorStep=shallow?rowStep:xStep;
 let at=first,error=minor-major/2;
 for(let remaining=major/2;;remaining--){
  pixels[at]=blue;pixels[at+1]=green;pixels[at+2]=red;
  if(remaining===0)break;
  if(error>=0){at+=minorStep;error-=major;}
  at+=majorStep;error+=minor;
 }
}

// The original indexed renderer can leave a destination pixel untouched.
// In the 24-bit renderer this decision has to precede the BGR lookup.
// Ballz draws are synchronous. Scope the key to the active draw's palette
// and restore it across nested draws and exceptional exits.
let keyedPalette=null,keyedParts=null;
export const nativeTransparencyActive=()=>keyedPalette!==null;
export function withNativeTransparentPalette(palette,draw,parts=null){
 const previous=keyedPalette,prior=keyedParts;
 keyedPalette=palette;keyedParts=parts?.worn?parts:null;
 try{return draw();}finally{keyedPalette=previous;keyedParts=prior;}
}
// A worn part changes the current pet's colour table, not its transparency setting.
// Switch the key once per part so the inner pixel loops still compare one table.
export function selectNativePartPalette(world,parts,table){
 const next=table??parts.base;
 world.global662cd8=next;
 if(parts.gameMap)world.global663388=next===parts.game?parts.gameMap:parts.identityMap;
 if(parts===keyedParts)keyedPalette=next;
}
export const transparentNativeColor=(palette,index)=>palette===keyedPalette&&(index&255)===253;
export function fillNativePaletteSpan(pixels,palette,at,count,index){
 if(count<=0||transparentNativeColor(palette,index))return;
 const color=(index&255)*4,end=at+count*3;
 if(at>=0&&end<=pixels.length&&color+3<=palette.length&&paletteApart(pixels,palette)){
  const blue=palette[color],green=palette[color+1],red=palette[color+2];
  // A grey BGR scanline is one contiguous run of identical bytes.
  if(count>=8&&blue===green&&blue===red&&typeof blue==='number'&&Number.isInteger(at)&&Number.isInteger(count)
   &&ArrayBuffer.isView(pixels)&&pixels instanceof Uint8Array&&pixels.buffer instanceof ArrayBuffer){
   Uint8Array.prototype.fill.call(pixels,blue,at,end);return;
  }
  if(count>=8&&Number.isInteger(at)&&Number.isInteger(count)
   &&ArrayBuffer.isView(pixels)&&pixels instanceof Uint8Array&&pixels.buffer instanceof ArrayBuffer&&!pixels.buffer.resizable
   &&ArrayBuffer.isView(palette)&&palette instanceof Uint8Array){
   // Four BGR pixels span three little-endian words, even at an unaligned start.
   const bgrb=blue|(green<<8)|(red<<16)|(blue<<24);
   const grbg=green|(red<<8)|(blue<<16)|(green<<24);
   const rbgr=red|(blue<<8)|(green<<16)|(red<<24);
   const out=nativeByteDataView(pixels);
   let p=at;
   if(count>=64&&privateBytes(pixels)){
    out.setUint32(p,bgrb,true);out.setUint32(p+4,grbg,true);out.setUint32(p+8,rbgr,true);
    p+=12;
    while(p<end){
     // The completed prefix always ends on a BGR pixel boundary.
     const n=Math.min(p-at,end-p);
     copySolidBytes.call(pixels,p,at,at+n);p+=n;
    }
    return;
   }
   for(;p+12<=end;p+=12){
    out.setUint32(p,bgrb,true);out.setUint32(p+4,grbg,true);out.setUint32(p+8,rbgr,true);
   }
   for(;p<end;p+=3){pixels[p]=blue;pixels[p+1]=green;pixels[p+2]=red;}
   return;
  }
  for(let p=at;p<end;p+=3){pixels[p]=blue;pixels[p+1]=green;pixels[p+2]=red;}
  return;
 }
 const out=nativeByteDataView(pixels),colors=nativeByteDataView(palette);
 for(let i=0;i<count;i++)for(let c=0;c<3;c++)out.setUint8(at+i*3+c,colors.getUint8(color+c));
}

// Indexed texture span: indices below 10 are shifted only in selective mode,
// otherwise every index is shifted when the shift is nonzero.
function privateBytes(value){
 return ArrayBuffer.isView(value)&&Object.getPrototypeOf(value)===Uint8Array.prototype&&
  !Object.hasOwn(value,'length')&&!Object.hasOwn(value,'buffer')&&!Object.hasOwn(value,'byteOffset')&&
  !Object.hasOwn(value,'byteLength')&&value.buffer instanceof ArrayBuffer&&!value.buffer.resizable;
}
// Two identical four-texel groups have already been written. Every copy
// ends on a group boundary and reads only the finished part of this run.
function repeatTextureGroups(pixels,start,end){
 for(let at=start+24;at<end;){
  const bytes=Math.min(at-start,end-at);
  copySolidBytes.call(pixels,at,start,start+bytes);at+=bytes;
 }
}
const typedPrototype=Object.getPrototypeOf(Uint8Array.prototype);
const typedGetter=name=>Object.getOwnPropertyDescriptor(typedPrototype,name).get;
const bufferOf=typedGetter('buffer'),offsetOf=typedGetter('byteOffset'),lengthOf=typedGetter('byteLength'),kindOf=typedGetter(Symbol.toStringTag);
const isResizable=Object.getOwnPropertyDescriptor(ArrayBuffer.prototype,'resizable')?.get;
const origGetUint32=DataView.prototype.getUint32,origSetUint32=DataView.prototype.setUint32;
const littleEndian=new Uint16Array(Uint8Array.of(1,0).buffer)[0]===1;
class TextureWordView extends DataView {}
// These views never escape the rasterizer. Short rows previously made plain
// byte writes, with no calls out to a replacement DataView method.
Object.defineProperties(TextureWordView.prototype,{
 getUint32:{value:origGetUint32},setUint32:{value:origSetUint32},
});
let wordPixels,wordPalette,wordTexture,pixelView,paletteView,paletteU32;
let packedPalette=null,packedPaletteU32=null;
function paletteWordsFor(palette,colors){
 if(DataView.prototype.getUint32!==origGetUint32||DataView.prototype.setUint32!==origSetUint32||!littleEndian)return null;
 if(Object.getPrototypeOf(colors)!==DataView.prototype||Object.hasOwn(colors,'getUint32'))return null;
 let words;
 if(palette===wordPalette)words=paletteU32;
 else if(palette===packedPalette)words=packedPaletteU32;
 else{
  const off=offsetOf.call(palette),len=lengthOf.call(palette);
  packedPalette=palette;
  words=packedPaletteU32=(off&3)===0&&len>=1024?new Uint32Array(bufferOf.call(palette),off,256):null;
 }
 return words!==null&&lengthOf.call(words)===1024?words:null;
}
// Callers have checked a complete palette, destination bounds, and disjoint
// input/output storage. Keep the scalar path for nonstandard byte views.
// Only the indexed sprite decoder supplies a cache, local to its draw
// with fixed input, palette and destination and no intervening callbacks.
export function tryCopyPackedNativeTextureSpan(pixels,palette,at,texture,source,count,selective,shift,skipTransparent=false,views){
 if(!Number.isInteger(shift)||!Number.isInteger(at)||!Number.isInteger(source)||!Number.isInteger(count)||source<0||
    (!views?.input&&(!privateBytes(pixels)||!privateBytes(palette)||!privateBytes(texture)))||source+count>texture.length)return false;
 const input=views?.input??nativeByteDataView(texture),colors=views?.colors??nativeByteDataView(palette),out=views?.out??nativeByteDataView(pixels);
 if(views&&!views.input){views.input=input;views.colors=colors;views.out=out;}
 const end=source+count;
 // Keep packed words in signed 32-bit arithmetic. Every bit pattern,
 // including -1 (four indices of 255), is a valid first group.
 let previous=0,firstWord=0,secondWord=0,thirdWord=0,haveGroup=false;
 let runAt=at,pending=false,canRepeat;
 if(shift===0&&!skipTransparent){
  const palWords=paletteWordsFor(palette,colors);
  if(palWords!==null){
   for(;source+4<=end;source+=4,at+=12){
    const indices=input.getUint32(source,true)|0;
    if(haveGroup&&indices===previous){
     if(at-runAt>=24){
      if(canRepeat===undefined){
       const buffer=pixels.buffer;
       canRepeat=runAt>=0&&at+(end-source)*3<=pixels.length&&buffer!==texture.buffer&&buffer!==palette.buffer;
      }
      if(canRepeat){pending=true;continue;}
     }
    }else{
     if(pending){repeatTextureGroups(pixels,runAt,at);pending=false;}
     runAt=at;
     const ia=indices&255,ib=(indices>>>8)&255;
     const a=palWords[ia]|0;
     let b=a,c=a,d=a;
     if((indices&65535)===(indices>>>16)){
      if(ib!==ia)b=d=palWords[ib]|0;
     }else{
      b=palWords[ib]|0;c=palWords[(indices>>>16)&255]|0;d=palWords[indices>>>24]|0;
     }
     haveGroup=true;previous=indices;firstWord=(a&0xffffff)|(b<<24);
     secondWord=((b>>>8)&65535)|(c<<16);thirdWord=((c>>>16)&255)|(d<<8);
    }
    out.setUint32(at,firstWord,true);out.setUint32(at+4,secondWord,true);out.setUint32(at+8,thirdWord,true);
   }
  }else{
   for(;source+4<=end;source+=4,at+=12){
    const indices=input.getUint32(source,true)|0;
    if(haveGroup&&indices===previous){
     if(at-runAt>=24){
      if(canRepeat===undefined){
       const buffer=pixels.buffer;
       canRepeat=runAt>=0&&at+(end-source)*3<=pixels.length&&buffer!==texture.buffer&&buffer!==palette.buffer;
      }
      if(canRepeat){pending=true;continue;}
     }
    }else{
     if(pending){repeatTextureGroups(pixels,runAt,at);pending=false;}
     runAt=at;
     const ia=indices&255,ib=(indices>>>8)&255;
     const a=colors.getUint32(ia*4,true)|0;
     let b=a,c=a,d=a;
     if((indices&65535)===(indices>>>16)){
      if(ib!==ia)b=d=colors.getUint32(ib*4,true)|0;
     }else{
      b=colors.getUint32(ib*4,true)|0;c=colors.getUint32(((indices>>>16)&255)*4,true)|0;d=colors.getUint32((indices>>>24)*4,true)|0;
     }
     haveGroup=true;previous=indices;firstWord=(a&0xffffff)|(b<<24);
     secondWord=((b>>>8)&65535)|(c<<16);thirdWord=((c>>>16)&255)|(d<<8);
    }
    out.setUint32(at,firstWord,true);out.setUint32(at+4,secondWord,true);out.setUint32(at+8,thirdWord,true);
   }
  }
  if(pending)repeatTextureGroups(pixels,runAt,at);
  for(;source<end;source++,at+=3){
   const color=texture[source]*4;
   pixels[at]=palette[color];pixels[at+1]=palette[color+1];pixels[at+2]=palette[color+2];
  }
  return true;
 }
 const limit=selective?10:256;
 for(;source+4<=end;source+=4,at+=12){
  const indices=input.getUint32(source,true)|0;
  if(haveGroup&&indices===previous){
   if(at-runAt>=24){
    if(canRepeat===undefined){
     const buffer=pixels.buffer;
     canRepeat=runAt>=0&&at+(end-source)*3<=pixels.length&&buffer!==texture.buffer&&buffer!==palette.buffer;
    }
    if(canRepeat){pending=true;continue;}
   }
  }else{
   if(pending){repeatTextureGroups(pixels,runAt,at);pending=false;}
   runAt=at;
   let ia=indices&255,ib=(indices>>>8)&255,ic=(indices>>>16)&255,id=indices>>>24;
   if(skipTransparent&&(ia===253||ib===253||ic===253||id===253)){
    runAt=at+12;
    if(indices===(0xfdfdfdfd|0))continue;
    for(let lane=0;lane<4;lane++){
     const index=(indices>>>(lane*8))&255;
     if(index===253)continue;
     const color=(shift!==0&&index<limit?(index+shift)&255:index)*4,p=at+lane*3;
     pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
    }
    continue;
   }
   if(shift!==0){
    if(ia<limit)ia=(ia+shift)&255;
    if(ib<limit)ib=(ib+shift)&255;
    if(ic<limit)ic=(ic+shift)&255;
    if(id<limit)id=(id+shift)&255;
   }
   const a=colors.getUint32(ia*4,true)|0;
   let b=a,c=a,d=a;
   // Identical low and high pairs need at most two palette entries.
   // Both occurrences of each index undergo the same recolour rule.
   if((indices&65535)===(indices>>>16)){
    if(ib!==ia)b=d=colors.getUint32(ib*4,true)|0;
   }else{
    b=colors.getUint32(ib*4,true)|0;c=colors.getUint32(ic*4,true)|0;d=colors.getUint32(id*4,true)|0;
   }
   // Four BGR triples span three words. Drop each palette entry's fourth byte.
   // A repeated opaque group can reuse these words within this disjoint span.
   haveGroup=true;previous=indices;firstWord=(a&0xffffff)|(b<<24);
   secondWord=((b>>>8)&65535)|(c<<16);thirdWord=((c>>>16)&255)|(d<<8);
  }
  out.setUint32(at,firstWord,true);out.setUint32(at+4,secondWord,true);out.setUint32(at+8,thirdWord,true);
 }
 if(pending)repeatTextureGroups(pixels,runAt,at);
 for(;source<end;source++,at+=3){
  const index=texture[source];
  if(skipTransparent&&index===253)continue;
  const color=(shift!==0&&index<limit?(index+shift)&255:index)*4;
  pixels[at]=palette[color];pixels[at+1]=palette[color+1];pixels[at+2]=palette[color+2];
 }
 return true;
}
// Short circle and line spans already have a bounds-checked scalar loop. Setting
// up packed views costs more there than writing three bytes for each texel.
const packedPaletteSpanMin=256;

// Medium-length fur spans share their byte views across scanlines. A four-byte
// write paints one BGR pixel and overlaps the next. Paint the last pixel by
// hand so neither end of the span changes. The destination must be private.
const shortTextureSpanMin=8;
function prepareTextureWords(pixels,palette,texture){
 if(!ArrayBuffer.isView(pixels)||kindOf.call(pixels)!=='Uint8Array'||
    !ArrayBuffer.isView(palette)||kindOf.call(palette)!=='Uint8Array'||
    !ArrayBuffer.isView(texture)||kindOf.call(texture)!=='Uint8Array')return false;
 const output=bufferOf.call(pixels),colors=bufferOf.call(palette),source=bufferOf.call(texture);
 if(output===colors||output===source)return false;
 if(!(output instanceof ArrayBuffer)||isResizable?.call(output)||
    !(colors instanceof ArrayBuffer)||isResizable?.call(colors)||
    !(source instanceof ArrayBuffer)||isResizable?.call(source))return false;
 // Detached views are empty. Constructing a DataView over one would throw
 // before the caller can use its existing partial-write path.
 const pixelsLen=lengthOf.call(pixels),paletteLen=lengthOf.call(palette),textureLen=lengthOf.call(texture);
 if(!pixelsLen||!paletteLen||!textureLen)return false;
 if(pixels!==wordPixels)pixelView=new TextureWordView(output,offsetOf.call(pixels),pixelsLen);
 if(palette!==wordPalette){
  const paletteOff=offsetOf.call(palette);
  paletteView=new TextureWordView(colors,paletteOff,paletteLen);
  paletteU32=littleEndian&&(paletteOff&3)===0&&paletteLen>=1024?new Uint32Array(colors,paletteOff,256):null;
 }
 wordPixels=pixels;wordPalette=palette;wordTexture=texture;
 return true;
}
function copyMediumTextureSpan(pixels,palette,at,texture,source,count,selective,shift){
 if(!Number.isInteger(count)||!Number.isInteger(at)||!Number.isInteger(source)||!Number.isInteger(shift)||at<0||source<0)return false;
 if((pixels!==wordPixels||palette!==wordPalette||texture!==wordTexture)&&!prepareTextureWords(pixels,palette,texture))return false;
 const last=source+count-1;
 // Indexed reads check the actual extent even if .length was shadowed, and
 // an already cached source or destination may have been detached since.
 if(pixels[at+3*count-1]===undefined||texture[last]===undefined||palette[1023]===undefined)return false;
 const limit=selective?10:256;
 const words=DataView.prototype.getUint32===origGetUint32&&DataView.prototype.setUint32===origSetUint32?paletteU32:null;
 if(words!==null){
  if(shift===0)for(;source<last;source++,at+=3)pixelView.setUint32(at,words[texture[source]],true);
  else if(selective)for(;source<last;source++,at+=3){
   let index=texture[source];
   if(index<10)index=(index+shift)&255;
   pixelView.setUint32(at,words[index],true);
  }else for(;source<last;source++,at+=3)pixelView.setUint32(at,words[(texture[source]+shift)&255],true);
 }else if(shift===0)for(;source<last;source++,at+=3)pixelView.setUint32(at,paletteView.getUint32(texture[source]*4,true),true);
 else for(;source<last;source++,at+=3){
  let index=texture[source];
  if(index<limit)index=(index+shift)&255;
  pixelView.setUint32(at,paletteView.getUint32(index*4,true),true);
 }
 let lastIndex=texture[last];
 if(shift&&lastIndex<limit)lastIndex=(lastIndex+shift)&255;
 const color=lastIndex*4;pixels[at]=palette[color];pixels[at+1]=palette[color+1];pixels[at+2]=palette[color+2];
 return true;
}
// Overlapping four-byte writes and repeated groups could overwrite the
// scenery behind a transparent texel. Only copy the three opaque bytes.
function copyKeyed(pixels,palette,at,texture,source,count,selective,shift){
 const limit=selective?10:256;
 for(let i=0;i<count;i++,at+=3){
  let index=texture[source+i];
  if(index<limit)index=(index+shift)&255;
  if(index===253)continue;
  const c=index*4;
  pixels[at]=palette[c];pixels[at+1]=palette[c+1];pixels[at+2]=palette[c+2];
 }
}
export function copyNativeTextureSpan(pixels,palette,at,texture,source,count,selective,shift){
 if(count<=0)return;
 const end=at+count*3;
 if(at>=0&&end<=pixels.length&&source>=0&&source+count<=texture.length&&palette.length>=1024&&paletteApart(pixels,palette)&&textureApart(pixels,texture)){
  if(palette===keyedPalette)return copyKeyed(pixels,palette,at,texture,source,count,selective,shift);
  // One loop per shift mode: selective, every index shifted, or none.
  if(count>=shortTextureSpanMin&&count<packedPaletteSpanMin&&copyMediumTextureSpan(pixels,palette,at,texture,source,count,selective,shift))return;
  if(count>=packedPaletteSpanMin&&tryCopyPackedNativeTextureSpan(pixels,palette,at,texture,source,count,selective,shift))return;
  if(selective)for(let p=at,s=source;p<end;p+=3,s++){
   let index=texture[s];if(index<10)index=(index+shift)&255;
   const color=index*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else if(shift!==0)for(let p=at,s=source;p<end;p+=3,s++){
   const color=((texture[s]+shift)&255)*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else for(let p=at,s=source;p<end;p+=3,s++){
   const color=texture[s]*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  return;
 }
 const out=nativeByteDataView(pixels),colors=nativeByteDataView(palette),input=nativeByteDataView(texture);
 for(let i=0;i<count;i++){
  let index=input.getUint8(source+i);if(selective?index<10:shift!==0)index=(index+shift)&255;
  if(transparentNativeColor(palette,index))continue;
  for(let c=0;c<3;c++)out.setUint8(at+i*3+c,colors.getUint8((index&255)*4+c));
 }
}

// copyNativeTextureSpan over the size bytes of texture from base (the view
// texture.subarray(base,base+size)), without making that view unless the
// span takes the per-byte path.
export function copyNativeTextureSpanAt(pixels,palette,at,texture,base,size,source,count,selective,shift){
 if(count<=0)return;
 const end=at+count*3;
 if(at>=0&&end<=pixels.length&&source>=0&&source+count<=size&&palette.length>=1024&&paletteApart(pixels,palette)&&textureApart(pixels,texture)){
  const first=base+source;
  if(palette===keyedPalette)return copyKeyed(pixels,palette,at,texture,first,count,selective,shift);
  if(count>=shortTextureSpanMin&&count<packedPaletteSpanMin&&copyMediumTextureSpan(pixels,palette,at,texture,first,count,selective,shift))return;
  if(count>=packedPaletteSpanMin&&tryCopyPackedNativeTextureSpan(pixels,palette,at,texture,first,count,selective,shift))return;
  if(selective)for(let p=at,s=first;p<end;p+=3,s++){
   let index=texture[s];if(index<10)index=(index+shift)&255;
   const color=index*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else if(shift!==0)for(let p=at,s=first;p<end;p+=3,s++){
   const color=((texture[s]+shift)&255)*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  else for(let p=at,s=first;p<end;p+=3,s++){
   const color=texture[s]*4;pixels[p]=palette[color];pixels[p+1]=palette[color+1];pixels[p+2]=palette[color+2];
  }
  return;
 }
 copyNativeTextureSpan(pixels,palette,at,base===0&&size===texture.length?texture:texture.subarray(base,base+size),source,count,selective,shift);
}
