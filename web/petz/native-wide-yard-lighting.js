import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots} from '../shared/native-runtime-memory.js';
import {CLASSIC_ROOM_HEIGHT, WIDE_ROOM_HEIGHT, WIDE_ROOM_WING} from './wide-room-geometry.js';

const rgbKey=(bytes,at)=>bytes[at]|bytes[at+1]<<8|bytes[at+2]<<16;
const channel=(color,k)=>(color>>>(k*8))&255;

// Petz 4's outdoor fixture filmstrips contain opaque pieces of the daytime scene.
// Match stationary pixels to the current backdrop and moving pixels to the same
// material nearby. Keep the original run masks, frame coordinates and timing.
export function createWideFixtureLighting(day,dayStride,lit,litStride,palette,exactBackground=false,twig=null){
 const groups=new WeakMap(),materials=new WeakMap(),sharedFrames=new WeakMap();
 const sky=new Set();
 // This clear patch lies below every frame of the restored rightmost leaves.
 if(twig)for(let y=44;y<49;y++)for(let x=992;x<1024;x++)sky.add(rgbKey(day,(CLASSIC_ROOM_HEIGHT-1-y)*dayStride+x*3));
 function twigPixel(x,y){
  if(!twig)return -1;
  const col=x+WIDE_ROOM_WING-twig.x,row=y-twig.y;
  if(col<0||row<0||col>=twig.width||row>=twig.height)return -1;
  const at=(row*twig.width+col)*4;
  return twig.rgba[at+3]?at:-1;
 }
 function region(x,y,width,height){
  const tones=new Map();
  for(let row=0;row<height;row++){
   let b=(WIDE_ROOM_HEIGHT-1-y-row)*litStride+(WIDE_ROOM_WING+x)*3;
   for(let col=0;col<width;col++,b+=3){
    // The added twig is a separate layer, not a change to the leaf or sky materials.
    if(twigPixel(x+col,y+row)>=0)continue;
    const key=rgbKey(day,(CLASSIC_ROOM_HEIGHT-1-y-row)*dayStride+(x+col)*3);
    let sample=tones.get(key);
    if(!sample){sample=[0,0,0,0];tones.set(key,sample);}
    for(let k=0;k<3;k++)sample[k]+=lit[b+k];
    sample[3]++;
   }
  }
  return Array.from({length:256},(_,i)=>{
   const key=rgbKey(palette,4*i);
   let match=key,best=Infinity;
   if(!tones.has(key))for(const candidate of tones.keys()){
    let distance=0;
    for(let k=0;k<3;k++)distance+=(channel(candidate,k)-channel(key,k))**2;
    if(distance<best){best=distance;match=candidate;}
   }
   const sample=tones.get(match);
   return [0,1,2].map(k=>(channel(key,k)+12)*(sample[k]/sample[3]+12)/(channel(match,k)+12)-12);
  });
 }
 return function shade(film,index){
  if(film.fieldc!==1)return film;
  const shared=film.field148,vector=shared.field84,count=shared.field88;
  let sharedEntry=sharedFrames.get(shared);
  if(sharedEntry&&sharedEntry.vector===vector&&sharedEntry.count===count){
   const hit=sharedEntry.frames.get(index);
   if(hit!==undefined)return hit;
  }
  const slots=nativeRuntimePointerSlots(vector);
  let entries=null,sprite;
  if(slots!==null&&count<=slots.count){
   for(let i=0;i<count;i++){
    const entry=slots.read(i*4);
    if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;break;}
   }
  }else{
   const memory=nativeRuntimeMemoryFor(vector);
   entries=memory?memory.pointerWords(vector,0,count):vector;
   for(let i=0;i<count;i++){
    const entry=entries[i];
    if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;break;}
   }
  }
  if(!sprite)return film;
  let group=groups.get(sprite);
  if(!group){
   group={frames:new Map(),regions:new Map()};
   groups.set(sprite,group);
  }
  if(group.frames.has(index)){
   const cached=group.frames.get(index);
   if(!sharedEntry||sharedEntry.vector!==vector||sharedEntry.count!==count){
    sharedEntry={vector,count,frames:new Map()};
    sharedFrames.set(shared,sharedEntry);
   }
   sharedEntry.frames.set(index,cached);
   return cached;
  }
  const offset=(index-sprite.field14)*24,bytes=sprite.field18.slice(offset,offset+24);
  const d=new DataView(bytes.buffer,bytes.byteOffset,24);
  const x=d.getInt16(0,true),y=d.getInt16(2,true),h=d.getUint16(8,true),w=d.getUint16(10,true);
  if(d.getUint32(20,true)!==1||!w||!h||x<0||y<0||(x+w)*3>dayStride||y+h>CLASSIC_ROOM_HEIGHT)return film;
  // Repaired frame views reuse the original material sample instead of sampling
  // a backdrop that may already contain another fixture's overlay.
  const shape=[x,y,w,h].join(','),materialSource=shared.fixtureMaterialSource??shared;
  if(exactBackground&&!materials.has(materialSource)){
   // Door and lock share materials. Sampling the tiny lock against the open
   // doorway alone would tint its wooden backing like the interior floor.
   let left=x,top=y,right=x+w,bottom=y+h;
   for(let i=0;i<count;i++){
    const entry=entries?entries[i]:slots.read(i*4);
    for(let frame=0;frame<entry.field1c;frame++){
     const bytes=entry.field18,view=new DataView(bytes.buffer,bytes.byteOffset+frame*24,24);
     const fx=view.getInt16(0,true),fy=view.getInt16(2,true),fh=view.getUint16(8,true),fw=view.getUint16(10,true);
     if(view.getUint32(20,true)!==1||!fw||!fh||fx<0||fy<0||(fx+fw)*3>dayStride||fy+fh>CLASSIC_ROOM_HEIGHT)continue;
     left=Math.min(left,fx);top=Math.min(top,fy);right=Math.max(right,fx+fw);bottom=Math.max(bottom,fy+fh);
    }
   }
   materials.set(materialSource,region(left,top,right-left,bottom-top));
  }
  if(!exactBackground&&!group.regions.has(shape))group.regions.set(shape,region(x,y,w,h));
  const colors=exactBackground?materials.get(materialSource):group.regions.get(shape),stream=sprite.field8;
  let read=d.getUint32(12,true);
  const size=new DataView(stream.buffer,stream.byteOffset+read,4).getUint32(0,true);
  const end=read+size,out=new Uint8Array(4+4*w*h);
  let write=4,pixel=0;
  read+=4;
  while(read<end){
   const control=stream[read++],n=(control&127)||128;
   out[write++]=control;
   if(control&128){pixel+=n;continue;}
   for(let i=0;i<n;i++,pixel++){
    const col=x+pixel%w,row=y+Math.floor(pixel/w);
    const a=(CLASSIC_ROOM_HEIGHT-1-row)*dayStride+3*col;
    const b=(WIDE_ROOM_HEIGHT-1-row)*litStride+3*(WIDE_ROOM_WING+col);
    const color=stream[read++],p=color*4;
    const added=twigPixel(col,row),skyPixel=added>=0&&sky.has(rgbKey(palette,p));
    const reference=rgbKey(day,a);
    const similar=Math.abs(palette[p]-channel(reference,0))<=12
      &&Math.abs(palette[p+1]-channel(reference,1))<=12&&Math.abs(palette[p+2]-channel(reference,2))<=12;
    for(let k=0;k<3;k++){
     let value=similar?lit[b+k]+(exactBackground?0:palette[p+k]-day[a+k]):colors[color][k];
     if(added>=0){
      value=colors[color][k];
      // Compose over clean sky when a moving leaf reveals the twig. Sampling the
      // painted backdrop here would restore the old leaf silhouette behind it.
      if(skyPixel){const alpha=twig.rgba[added+3]/255;value=twig.rgba[added+2-k]*alpha+value*(1-alpha);}
     }
     out[write++]=Math.max(0,Math.min(255,Math.round(value)));
    }
   }
  }
  new DataView(out.buffer).setUint32(0,write,true);
  d.setUint32(12,0,true);d.setUint32(20,2,true);
  const frame={field8:out.subarray(0,write),field14:index,field18:bytes,field1c:1};
  const shaded={fieldc:1,field112:index,field148:{field84:[frame],field88:1}};
  group.frames.set(index,shaded);
  if(!sharedEntry||sharedEntry.vector!==vector||sharedEntry.count!==count){
   sharedEntry={vector,count,frames:new Map()};
   sharedFrames.set(shared,sharedEntry);
  }
  sharedEntry.frames.set(index,shaded);
  return shaded;
 };
}
