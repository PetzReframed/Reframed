import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {CLASSIC_ROOM_HEIGHT, WIDE_ROOM_HEIGHT, WIDE_ROOM_WING} from './wide-room-geometry.js';

const rgbKey=(bytes,at)=>bytes[at]|bytes[at+1]<<8|bytes[at+2]<<16;
const channel=(color,k)=>(color>>>(k*8))&255;

// Petz 4's outdoor fixture filmstrips contain opaque pieces of the daytime scene.
// Match stationary pixels to the current backdrop and moving pixels to the same
// material nearby. Keep the original run masks, frame coordinates and timing.
export function createWideFixtureLighting(day,dayStride,lit,litStride,palette){
 const groups=new WeakMap();
 function region(x,y,width,height){
  const tones=new Map();
  for(let row=0;row<height;row++){
   let a=(CLASSIC_ROOM_HEIGHT-1-y-row)*dayStride+x*3;
   let b=(WIDE_ROOM_HEIGHT-1-y-row)*litStride+(WIDE_ROOM_WING+x)*3;
   for(let col=0;col<width;col++,a+=3,b+=3){
    const key=rgbKey(day,a);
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
  const shared=film.field148,vector=shared.field84,memory=nativeRuntimeMemoryFor(vector);
  const entries=memory?memory.pointerWords(vector,0,shared.field88):vector;
  let sprite;
  for(let i=0;i<shared.field88;i++){
   const entry=entries[i];
   if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;break;}
  }
  if(!sprite)return film;
  let group=groups.get(sprite);
  if(!group){group={frames:new Map(),regions:new Map()};groups.set(sprite,group);}
  if(group.frames.has(index))return group.frames.get(index);
  const offset=(index-sprite.field14)*24,bytes=sprite.field18.slice(offset,offset+24);
  const d=new DataView(bytes.buffer,bytes.byteOffset,24);
  const x=d.getInt16(0,true),y=d.getInt16(2,true),h=d.getUint16(8,true),w=d.getUint16(10,true);
  if(d.getUint32(20,true)!==1||!w||!h||x<0||y<0||(x+w)*3>dayStride||y+h>CLASSIC_ROOM_HEIGHT)return film;
  const shape=[x,y,w,h].join(',');
  if(!group.regions.has(shape))group.regions.set(shape,region(x,y,w,h));
  const colors=group.regions.get(shape),stream=sprite.field8;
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
    const similar=Math.abs(palette[p]-day[a])<=12
      &&Math.abs(palette[p+1]-day[a+1])<=12&&Math.abs(palette[p+2]-day[a+2])<=12;
    for(let k=0;k<3;k++){
     const value=similar?lit[b+k]+palette[p+k]-day[a+k]:colors[color][k];
     out[write++]=Math.max(0,Math.min(255,Math.round(value)));
    }
   }
  }
  new DataView(out.buffer).setUint32(0,write,true);
  d.setUint32(12,0,true);d.setUint32(20,2,true);
  const frame={field8:out.subarray(0,write),field14:index,field18:bytes,field1c:1};
  const shaded={fieldc:1,field112:index,field148:{field84:[frame],field88:1}};
  group.frames.set(index,shaded);
  return shaded;
 };
}
