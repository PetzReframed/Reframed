import {createNativeTextureBitmapStorage} from './native-texture-bitmap-storage.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativeTextureSprite} from './native-texture-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Stretch the current native frame only. Indexed pixels retain the live game palette,
// and RGB sprites retain their original transparent, third and two-thirds coverage.
function stretch(sprite,frame,width,height){
 const descriptor=sprite.field18,at=frame*24;
 const d=new DataView(descriptor.buffer,descriptor.byteOffset+at,24);
 const sourceWidth=d.getUint16(10,true),mode=d.getUint32(20,true),source=sprite.field8;
 if(mode===5)return null;
 if(mode<1||mode>4)throw Error('Wide Beach wave requires a supported sprite mode.');
 const indexed=mode===1||mode===4,channels=indexed?1:3,pixels=sourceWidth*height;
 const colors=new Uint8Array(pixels*channels),coverage=new Uint8Array(pixels);
 let read=d.getUint32(12,true),pixel=0;
 const end=read+new DataView(source.buffer,source.byteOffset+read,4).getUint32(0,true);
 if(end>source.length)throw Error('Wide Beach wave frame exceeds its sprite stream.');
 read+=4;
 while(read<end){
  const control=source[read++],count=(control&(mode===3?63:127))||(mode===3?64:128);
  const opacity=mode===3?control>>>6:mode===4?3:control&128?0:3;
  if(pixel+count>pixels)throw Error('Wide Beach wave run exceeds its frame.');
  if(mode===4&&(control&128)){
   if(read>=end)throw Error('Wide Beach wave requires its repeated palette index.');
   const index=source[read++];
   if(index!==253){colors.fill(index,pixel,pixel+count);coverage.fill(3,pixel,pixel+count);}
  }else if(opacity){
   const size=count*channels;
   if(read+size>end)throw Error('Wide Beach wave requires complete sprite pixels.');
   colors.set(source.subarray(read,read+size),pixel*channels);
   if(mode===4){for(let i=0;i<count;i++)coverage[pixel+i]=source[read+i]===253?0:3;}
   else coverage.fill(opacity,pixel,pixel+count);
   read+=size;
  }
  pixel+=count;
 }
 if(pixel!==pixels)throw Error('Wide Beach wave stream does not fill its frame.');
 const outputMode=indexed?1:mode,limit=outputMode===3?64:128;
 const stream=new Uint8Array(4+width*height*(channels+1));
 let write=4;
 for(let y=0;y<height;y++)for(let x=0;x<width;){
  const offset=y*sourceWidth,first=offset+Math.floor(x*sourceWidth/width),opacity=coverage[first];
  let count=1;
  while(count<limit&&x+count<width&&coverage[offset+Math.floor((x+count)*sourceWidth/width)]===opacity)count++;
  stream[write++]=outputMode===3?(opacity<<6)|(count&63):(opacity?0:128)|(count&127);
  if(opacity)for(let i=0;i<count;i++){
   const from=(offset+Math.floor((x+i)*sourceWidth/width))*channels;
   for(let channel=0;channel<channels;channel++)stream[write++]=colors[from+channel];
  }
  x+=count;
 }
 new DataView(stream.buffer).setUint32(0,write,true);
 const bounds=new Uint8Array(24),view=new DataView(bounds.buffer);
 view.setUint16(8,height,true);view.setUint16(10,width,true);view.setUint32(20,outputMode,true);
 const transformed={field8:stream.subarray(0,write),field14:0,field18:bounds,field1c:1};
 return{fieldc:1,field112:0,field148:{field84:[transformed],field88:1}};
}

export function createWideBeachWaveDrawing(world){
 const sprites=createNativeTextureSprite(world),drawing=createNativeTextureDrawing(world),latest=new WeakMap();
 return{draw(actor,clip,bounds,destination){
  const original=actor.execution.field3c24;
  if(original===null||original===0)return;
  let film=original instanceof Uint8Array?createNativeTextureBitmapStorage(original):original;
  if(world.shadeWideRoomFixture)film=world.shadeWideRoomFixture(actor,film,film.field112);
  const owner=film.field148,pointer=owner.field84,heap=nativeRuntimeMemoryFor(pointer);
  const shared=heap?{field84:heap.pointerWords(pointer,0,Math.floor(heap.bytes(pointer).length/4)),field88:owner.field88}:owner;
  const frame={},selected=sprites.bounds(shared,frame,film.field112);
  const width=bounds.field8-bounds.field0,height=frame.fieldc-frame.field4;
  if(!selected||frame.field8<=frame.field0||height<=0||width<=0)return;
  if(!Number.isInteger(width)||width>65535)throw Error('Wide Beach wave requires a bounded integer width.');
  const sprite=shared.field84[selected.index],source=sprite.field8,descriptor=sprite.field18;
  let cached=latest.get(actor);
  if(!cached||cached.sprite!==sprite||cached.source!==source||cached.descriptor!==descriptor||cached.frame!==selected.frame||cached.width!==width){
   cached={sprite,source,descriptor,frame:selected.frame,width,film:stretch(sprite,selected.frame,width,height)};
   latest.set(actor,cached);
  }
  if(cached.film===null)return;
  return drawing.draw(cached.film,0,destination,bounds,clip,253,true);
 }};
}
