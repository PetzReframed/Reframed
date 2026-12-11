import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {wideCircusFixtures} from './wide-room-geometry.js';

// The restored pump and dial films include opaque pieces of the original tent
// and floor. The authored matte removes that backing while retaining the
// original machine pixels, frame geometry and playback in both lighting states.
export function createWideCircusFixtures(mask){
 const films=new WeakMap(),layout=wideCircusFixtures('p4-circus');
 return function shade(film,index,row){
  if(film.fieldc!==1)return film;
  if(index<0||index>=5||row<0||row>=3)return film;
  let cached=films.get(film);if(!cached){cached=new Map();films.set(film,cached);}
  const key=row*5+index;if(cached.has(key))return cached.get(key);
  const shared=film.field148,vector=shared.field84,memory=nativeRuntimeMemoryFor(vector);
  const entries=memory?memory.pointerWords(vector,0,shared.field88):vector;
  let sprite;
  for(let i=0;i<shared.field88;i++){const entry=entries[i];if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;break;}}
  if(!sprite)return film;
  const bytes=sprite.field18.slice((index-sprite.field14)*24,(index-sprite.field14+1)*24),d=new DataView(bytes.buffer,bytes.byteOffset,24);
  const h=d.getUint16(8,true),w=d.getUint16(10,true);
  if(d.getUint32(20,true)!==1||!w||!h||w>120||h>120)return film;
  const source=sprite.field8,indices=new Uint8Array(w*h),visible=new Uint8Array(w*h);
  let read=d.getUint32(12,true),pixel=0;
  const end=read+new DataView(source.buffer,source.byteOffset+read,4).getUint32(0,true);read+=4;
  while(read<end){
   const control=source[read++],count=(control&127)||128;
   if(control&128){pixel+=count;continue;}
   for(let i=0;i<count;i++,pixel++){
    indices[pixel]=source[read++];
    const at=((row*128+8+Math.floor(pixel/w))*layout.width+index*128+8+pixel%w)*4;
    visible[pixel]=Number(mask[at]>=128);
   }
  }
  const out=new Uint8Array(4+2*w*h);let write=4;
  for(let y=0;y<h;y++)for(let col=0;col<w;){
   const first=y*w+col,opaque=visible[first];let count=1;
   while(count<128&&col+count<w&&visible[first+count]===opaque)count++;
   out[write++]=(opaque?0:128)|(count&127);
   if(opaque){out.set(indices.subarray(first,first+count),write);write+=count;}
   col+=count;
  }
  new DataView(out.buffer).setUint32(0,write,true);d.setUint32(12,0,true);
  const frame={field14:index,field1c:1,field18:bytes,field8:out.subarray(0,write)};
  const result={fieldc:1,field112:index,field148:{field84:[frame],field88:1}};
  cached.set(key,result);return result;
 };
}
