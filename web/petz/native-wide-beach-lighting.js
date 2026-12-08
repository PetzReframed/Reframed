import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// The authored lookup has one RGBA pixel per native palette index. Moving Beach
// fixtures keep their frame coordinates and coverage while using these colours.
export function createWideBeachLighting(rgba){
 const latest=new WeakMap();
 return function shade(film,index){
  if(film.fieldc!==1)return film;
  const shared=film.field148,vector=shared.field84,memory=nativeRuntimeMemoryFor(vector);
  const entries=memory?memory.pointerWords(vector,0,shared.field88):vector;
  let sprite;
  for(let i=0;i<shared.field88;i++){
   const entry=entries[i];
   if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;break;}
  }
  if(!sprite)return film;
  const source=sprite.field8,descriptors=sprite.field18,cached=latest.get(sprite);
  if(cached&&cached.source===source&&cached.descriptors===descriptors&&cached.index===index)return cached.result;
  const bytes=descriptors.slice((index-sprite.field14)*24,(index-sprite.field14+1)*24);
  const d=new DataView(bytes.buffer,bytes.byteOffset,24),mode=d.getUint32(20,true);
  if(mode!==1&&mode!==4)return film;
  const width=d.getUint16(10,true),height=d.getUint16(8,true);
  if(!width||!height)return film;
  let read=d.getUint32(12,true);
  const end=read+new DataView(source.buffer,source.byteOffset+read,4).getUint32(0,true);
  const out=new Uint8Array(4+4*width*height);let write=4;read+=4;
  function color(index){const at=index*4;out[write++]=rgba[at+2];out[write++]=rgba[at+1];out[write++]=rgba[at];}
  while(read<end){
   const control=source[read++],count=(control&127)||128;
   if(mode===1){
    out[write++]=control;
    if(!(control&128))for(let i=0;i<count;i++)color(source[read++]);
   }else if(control&128){
    const index=source[read++];out[write++]=(index===253?128:0)|(count&127);
    if(index!==253)for(let i=0;i<count;i++)color(index);
   }else for(let i=0;i<count;i++){
    const index=source[read++];out[write++]=index===253?129:1;
    if(index!==253)color(index);
   }
  }
  new DataView(out.buffer).setUint32(0,write,true);
  d.setUint32(12,0,true);d.setUint32(20,2,true);
  const frame={field14:index,field1c:1,field18:bytes,field8:out.subarray(0,write)};
  const result={fieldc:1,field112:index,field148:{field84:[frame],field88:1}};
  latest.set(sprite,{source,descriptors,index,result});return result;
 };
}

// A Wanted Poster portrait is a rebuilt 24-bit DIB, not indexed game art.
// Interpolate authored palette deltas in RGB space, retaining its fine colour
// variation instead of snapping a player's picture to the 256 game colours.
export function createWidePaletteBitmapLighting(rgba,palette){
 const latest=new WeakMap(),colors=new Map();
 function shadeColor(b,g,r){
  const key=(r<<16)|(g<<8)|b,cached=colors.get(key);if(cached)return cached;
  let weight=0,db=0,dg=0,dr=0,result;
  for(let i=0;i<256;i++){
   if(i===253)continue;
   const at=i*4,sb=palette[at],sg=palette[at+1],sr=palette[at+2];
   const distance=(b-sb)**2+(g-sg)**2+(r-sr)**2;
   if(distance===0){result=[rgba[at+2],rgba[at+1],rgba[at]];break;}
   const w=1/(distance*distance);weight+=w;
   db+=(rgba[at+2]-sb)*w;dg+=(rgba[at+1]-sg)*w;dr+=(rgba[at]-sr)*w;
  }
  const channel=value=>Math.max(0,Math.min(255,Math.round(value)));
  result??=[channel(b+db/weight),channel(g+dg/weight),channel(r+dr/weight)];
  if(colors.size===4096)colors.clear();colors.set(key,result);return result;
 }
 return function shade(bitmap){
  if(bitmap.fieldc!==2||bitmap.field11c.field8!==24)return bitmap;
  const dib=bitmap.field11c,source=dib.fieldc,cached=latest.get(bitmap),width=dib.field4,height=dib.field0;
  // PictureFrame::Build replaces the DIB allocation whenever its picture or
  // dimensions change. One cached projection per bitmap follows that lifetime.
  if(cached&&cached.source===source&&cached.width===width&&cached.height===height)return cached.result;
  const pixels=(nativeRuntimeMemoryFor(source)?.bytes(source)??source).slice();
  for(let offset=0;offset<width*height*3;offset+=3)pixels.set(shadeColor(pixels[offset],pixels[offset+1],pixels[offset+2]),offset);
  const result={fieldc:2,field112:bitmap.field112,field11c:{field0:height,field4:width,field8:24,fieldc:pixels,field20:dib.field20}};
  latest.set(bitmap,{source,width,height,result});return result;
 };
}
