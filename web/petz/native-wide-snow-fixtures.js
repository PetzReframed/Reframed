import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {WIDE_ROOM_WIDTH,WIDE_ROOM_HEIGHT,WIDE_ROOM_WING,wideSnowSmoke} from './wide-room-geometry.js';

// The four stationary Tree_X1 frames are foreground masks over flying geese.
// Keep their native coverage and depth, but draw the completed backdrop's pixels
// through that coverage instead of repainting pieces of the original scene.
export function createWideSnowFixtureBackdrop(backdrop,stride){
 const frames=new WeakMap();
 return function shade(actor,film,index){
  if(film.fieldc!==1)return film;
  const x=actor.execution.field140,y=actor.execution.field144,cached=frames.get(actor);
  if(cached&&cached.film===film&&cached.index===index&&cached.x===x&&cached.y===y)return cached.result;
  const shared=film.field148,vector=shared.field84,memory=nativeRuntimeMemoryFor(vector);
  const entries=memory?memory.pointerWords(vector,0,shared.field88):vector;
  let sprite;
  for(let i=0;i<shared.field88;i++){
   const entry=entries[i];
   if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;break;}
  }
  if(!sprite)return film;
  const bytes=sprite.field18.slice((index-sprite.field14)*24,(index-sprite.field14+1)*24);
  const descriptor=new DataView(bytes.buffer,bytes.byteOffset,24);
  const h=descriptor.getUint16(8,true),w=descriptor.getUint16(10,true);
  if(descriptor.getUint32(20,true)!==1||!w||!h||x< -WIDE_ROOM_WING||x+w>WIDE_ROOM_WIDTH-WIDE_ROOM_WING||y<0||y+h>WIDE_ROOM_HEIGHT)return film;
  const source=sprite.field8;let read=descriptor.getUint32(12,true);
  const end=read+new DataView(source.buffer,source.byteOffset+read,4).getUint32(0,true);
  const out=new Uint8Array(4+4*w*h);let write=4,pixel=0;read+=4;
  while(read<end){
   const control=source[read++],count=(control&127)||128;out[write++]=control;
   if(control&128){pixel+=count;continue;}
   for(let i=0;i<count;i++,pixel++,read++){
    const at=(WIDE_ROOM_HEIGHT-1-y-Math.floor(pixel/w))*stride+(WIDE_ROOM_WING+x+pixel%w)*3;
    out[write++]=backdrop[at];out[write++]=backdrop[at+1];out[write++]=backdrop[at+2];
   }
  }
  new DataView(out.buffer).setUint32(0,write,true);
  descriptor.setUint32(12,0,true);descriptor.setUint32(20,2,true);
  const frame={field14:index,field1c:1,field18:bytes,field8:out.subarray(0,write)};
  const result={fieldc:1,field112:index,field148:{field84:[frame],field88:1}};
  frames.set(actor,{film,index,x,y,result});return result;
 };
}

// Native smoke contains opaque pieces of the original sky. The transparent
// replacement keeps native frame geometry and playback while its soft edges
// blend with the installed room. Empty pixels remain transparent to geese.
export function createWideSnowSmoke(backdrop,stride,rgba){
 const layout=wideSnowSmoke('p4-snowscene'),actors=new WeakMap();
 return function shade(actor,film,index){
  if(film.fieldc!==1||index<0||index>=layout.frames)return film;
  const x=actor.execution.field140,y=actor.execution.field144;
  let cached=actors.get(actor);
  if(cached&&cached.film===film&&cached.x===x&&cached.y===y){
   if(cached.frames.has(index))return cached.frames.get(index);
  }else{cached={film,x,y,frames:new Map()};actors.set(actor,cached);}
  const shared=film.field148,vector=shared.field84,memory=nativeRuntimeMemoryFor(vector);
  const entries=memory?memory.pointerWords(vector,0,shared.field88):vector;
  let sprite;
  for(let i=0;i<shared.field88;i++){
   const entry=entries[i];
   if(index>=entry.field14&&index<entry.field14+entry.field1c){sprite=entry;break;}
  }
  if(!sprite)return film;
  const bytes=sprite.field18.slice((index-sprite.field14)*24,(index-sprite.field14+1)*24);
  const descriptor=new DataView(bytes.buffer,bytes.byteOffset,24);
  const h=descriptor.getUint16(8,true),w=descriptor.getUint16(10,true);
  if(!w||!h||w>layout.frameWidth||h>layout.frameHeight||x< -WIDE_ROOM_WING||x+w>WIDE_ROOM_WIDTH-WIDE_ROOM_WING||y<0||y+h>WIDE_ROOM_HEIGHT)return film;
  const atlasX=index%layout.columns*layout.frameWidth,atlasY=Math.floor(index/layout.columns)*layout.frameHeight;
  const out=new Uint8Array(4+4*w*h);let write=4;
  for(let row=0;row<h;row++)for(let col=0;col<w;){
   const first=col,start=((atlasY+row)*layout.width+atlasX+col)*4,opaque=rgba[start+3]!==0;
   while(col<w&&(rgba[((atlasY+row)*layout.width+atlasX+col)*4+3]!==0)===opaque)col++;
   out[write++]=(opaque?0:128)|(col-first);
   if(!opaque)continue;
   for(let pixel=first;pixel<col;pixel++){
    const at=((atlasY+row)*layout.width+atlasX+pixel)*4,alpha=rgba[at+3];
    const under=(WIDE_ROOM_HEIGHT-1-y-row)*stride+(WIDE_ROOM_WING+x+pixel)*3;
    for(let channel=0;channel<3;channel++)out[write++]=Math.trunc((rgba[at+2-channel]*alpha+backdrop[under+channel]*(255-alpha))/255);
   }
  }
  new DataView(out.buffer).setUint32(0,write,true);
  descriptor.setUint32(12,0,true);descriptor.setUint32(20,2,true);
  const frame={field14:index,field1c:1,field18:bytes,field8:out.subarray(0,write)};
  const result={fieldc:1,field112:index,field148:{field84:[frame],field88:1}};
  cached.frames.set(index,result);return result;
 };
}
