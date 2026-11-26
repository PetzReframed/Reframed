// Pose drawing replica: one pet's Ballz drawn at in-between poses away from the game's heap (the pose drawing
// worker, browser-ballz-pose-worker.js). Presentation only.
//
// The replica is a small native heap of its own holding copies of exactly the allocations the pet's Ballz draw
// reads. Bytes are copied as they are: every copy is named with the pointer token its allocation has in the game's
// heap, so the pointer words inside the copies resolve here without being rewritten. The game's side
// (browser-ballz-pose-source.js) sends, with every job, the bytes each copy had when the pet's native draw began.
//
// A word the draw dereferences that the replica has no value for raises BallzPoseMissing; the worker asks the
// game's side for it and the job gives no pose. A global of the world the draw reads is asked for the same way.
// What the game's side cannot copy (an object that is not heap storage, such as a sprite the pet holds) raises
// BallzPoseUnsupported, and so does a world service the replica does not have. Nothing is drawn from a guess.
//
// The draw goes into a private bitmap of the destination's size filled with a colour that is not in the palette
// (every Ballz pixel is a palette colour, native-palette-spans.js), so the mask of a pose is the pixels the draw
// wrote. browser-frame-motion.js composes the same picture from that mask as from the changed-pixel mask of
// browser-ballz-pose-frames.js: a written pixel that mask leaves out has the colour already showing there.
import {createNativeRuntimeMemory} from '../shared/native-runtime-memory.js';
import {createNativeBallzDrawing} from './native-ballz-drawing.js';
import {prepareNativeBallzStorage} from './native-ballz-storage.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBallFrameStorage} from './native-ball-frame-construction.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {NATIVE_TEXTURE_VTABLE,createNativeTextureDataStorage} from './native-texture-images.js';
import {NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {NativeRandom} from './goal-selection.js';
import {BALLZ_POSE_SIZES,ballzPoseRect,ballzPoseLerp,interpolateBallzPose} from './browser-ballz-pose-frames.js';

const {FRAME_BYTES,STATE_BYTES,POINT_BYTES,MAX_BALLS,MARGIN}=BALLZ_POSE_SIZES;
export class BallzPoseMissing extends Error{constructor(kind,key){super(`Pose replica has no ${kind} ${typeof key==='number'?key.toString(16):key}.`);this.kind=kind;this.key=key;}}
export class BallzPoseUnsupported extends Error{constructor(reason){super(`Pose replica cannot draw: ${reason}.`);this.reason=reason;}}
// The replica's own references (automatic frames, locked blocks) are numbered from here, away from the game's.
const FIRST_TOKEN=0xc0000000;
// Tables the drawing code compares by identity.
const TABLES=new Map([NATIVE_TEXTURE_VTABLE,NATIVE_RAW_MEMORY_VTABLE].map(table=>[table.address,table]));
const GLOBAL=/^global[0-9a-f]{6}$/,STACK=/^getNative[A-Za-z0-9]+StackBytes$/;
const rowSet=Uint8Array.prototype.set,rowCopyWithin=Uint8Array.prototype.copyWithin;

function restorePackedRows(raw,info,line,bytes,first,last){
 const rows=last-first;
 if(rows<8||!Number.isSafeInteger(rows)||!Number.isSafeInteger(bytes)||bytes<=0||Object.getPrototypeOf(raw)!==Uint8Array.prototype||
    Object.hasOwn(raw,'set')||Object.hasOwn(raw,'copyWithin')||Object.hasOwn(raw,'buffer')||Object.hasOwn(raw,'length')||
    !(raw.buffer instanceof ArrayBuffer)||raw.buffer.resizable||raw.set!==rowSet||raw.copyWithin!==rowCopyWithin)return false;
 const stride=Object.getOwnPropertyDescriptor(info,'stride')?.value,down=Object.getOwnPropertyDescriptor(info,'topDown')?.value;
 const height=Object.getOwnPropertyDescriptor(info,'height')?.value;
 if(stride!==bytes||typeof down!=='boolean'||!Number.isSafeInteger(height))return false;
 const start=(down?first:height-last)*bytes,length=rows*bytes;
 if(!Number.isSafeInteger(start)||start<0||start+length>raw.length)return false;
 // Every physical row in this band is identical. Seed the first row, then
 // double the initialized bytes without allocating a larger tile.
 raw.set(line,start);
 for(let written=bytes;written<length;written*=2){
  const count=Math.min(written,length-written);
  raw.copyWithin(start+written,start,start+count);
 }
 return true;
}

export function createBrowserBallzPoseReplica({clonedGlobals=false}={}){
 const nodes=new Map(),numbers=new Set(),refused=new Set(),named=new Set(),blocks=new Map(),views=new Map();
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size),firstToken:FIRST_TOKEN,unresolvedPointer(word){
  if(numbers.has(word))return word;
  if(refused.has(word))throw new BallzPoseUnsupported('pointer '+word.toString(16));
  throw new BallzPoseMissing('token',word);
 }});
 // The world the drawing code sees: a name it has not been given is a missing global (asked for), an automatic
 // frame provider (the Application's: n fresh zero bytes), or undefined as in a world without that hook.
 const world={};
 Object.setPrototypeOf(world,new Proxy(Object.create(null),{get(_target,key,receiver){
  if(typeof key!=='string')return undefined;
  if(GLOBAL.test(key))throw new BallzPoseMissing('global',key);
  const value=STACK.test(key)?(...args)=>new Uint8Array(args.at(-1)):undefined;
  Object.defineProperty(receiver,key,{value,writable:true,configurable:true,enumerable:false});
  return value;
 }}));
 let shell=null,frame=null,draws=null,drawIndex=0,random=null,sentinel=null,line=null,drawing=null;
 world.getShell=()=>shell??(()=>{throw new BallzPoseMissing('root','shell');})();
 world.globalLock=handle=>{const block=blocks.get(handle);if(!block)throw new BallzPoseUnsupported('lock of an unknown block');block.locks++;return block.raw;};
 world.globalUnlock=handle=>{const block=blocks.get(handle);if(!block)throw new BallzPoseUnsupported('unlock of an unknown block');if(block.locks===0)return false;return --block.locks!==0;};
 world.getNativeBallzDrawingCartesian=()=>frame;
 // What a pet holds or wears as a sprite is drawn by that sprite's own code (DrawStacked), which is not here, and
 // the clip effect's temporary surface is not either: such a draw gives no pose.
 world.invokeNativeBallzDrawingVirtual=()=>{throw new BallzPoseUnsupported('a sprite or surface virtual');};
 world.nextRandom=()=>drawIndex<draws.length?draws[drawIndex++]:(random??=new NativeRandom(0x5eed1234)).next();
 let storage=null;
 function presentation(){
  if(storage)return storage;
  const frameBytes=heap.registerStaticStorage(new Uint8Array(FRAME_BYTES)),points=heap.registerStaticStorage(new Uint8Array(MAX_BALLS*POINT_BYTES)),state=heap.registerStaticStorage(new Uint8Array(STATE_BYTES));
  const value=createNativeBallFrameStorage(frameBytes);heap.bindView(value,frameBytes);value.field544=points;
  return storage={frame:value,frameBytes,points,state};
 }
 const node=id=>nodes.get(id)??(()=>{throw new BallzPoseUnsupported('unknown copy '+id);})();
 // The value for (node, offset, length): the copy itself or one registered view of it per range.
 function reference(spec){
  const {raw}=node(spec.node);if(spec.offset===0&&spec.length===raw.length)return raw;
  const key=spec.node+':'+spec.offset+':'+spec.length;let view=views.get(key);
  if(!view){view=heap.bytes(raw,spec.offset,spec.length);views.set(key,view);}
  return view;
 }
 function adopt(value,token){Object.defineProperty(value,'address',{value:token});heap.token(value);}
 // answers: {added:[{id,kind,length,bytes?}], named:[{token, node+offset+length+decoration | table | number | block | refused}]}.
 function learn(answers){
  for(const item of answers.added??[]){
   if(nodes.has(item.id))continue;
   const raw=item.kind==='loose'?new Uint8Array(item.length):heap.registerStaticStorage(new Uint8Array(item.length));
   if(item.bytes)raw.set(item.bytes);
   if(item.kind==='ballz')prepareNativeBallzStorage(heap,raw);
   if(item.kind==='textureData')createNativeTextureDataStorage(raw);
   nodes.set(item.id,{raw,kind:item.kind,clean:item.kind!=='bits'});
  }
  for(const item of answers.named??[]){
   // A refusal the game's side may lift later (a block no native draw has locked yet) is asked for again.
   if(named.has(item.token)||item.retry)continue;named.add(item.token);
   if(item.number)numbers.add(item.token);
   else if(item.refused)refused.add(item.token);
   else if(item.table){const table=TABLES.get(item.token)??Object.freeze({address:item.token});heap.token(table);}
   else if(item.block!==undefined){const handle={};adopt(handle,item.token);blocks.set(handle,{raw:node(item.block).raw,locks:0});}
   else if(item.decoration==='lnz')adopt(createNativeLnzStorage(heap,node(item.node).raw,item.offset,item.length),item.token);
   else if(item.decoration==='record')adopt(createNativeHeapRecordViews(heap,node(item.node).raw).record(item.offset,item.length),item.token);
   else{const value=reference(item);if(item.decoration==='memory')nativeMemoryStorage(value);adopt(value,item.token);}
  }
 }
 // The job's bytes: every copy (the part of it the replica has values for) as it was when the native draw began.
 const packetViews=new WeakMap();
 function restore(job,ownedJob){
  const {layout,buffer}=job;
  // The drawer owns the packet through its last phase. Reuse its source
  // views while restoring the current bytes on every draw.
  let ranges;
  if(ownedJob&&(job.phases?.length>1||(job.verify&&job.phases?.length))&&
     buffer instanceof ArrayBuffer&&!buffer.resizable){
   ranges=packetViews.get(job);
   if(!ranges){ranges=[];packetViews.set(job,ranges);}
  }
  for(let i=0;i<layout.length;i+=4){
   const raw=node(layout[i]).raw,at=layout[i+1],length=layout[i+3];
   let view=ranges?.[i/4];
   if(!view||view.buffer!==buffer||view.byteOffset!==at||view.byteLength!==length){
    view=new Uint8Array(buffer,at,length);
    if(ranges)ranges[i/4]=view;
   }
   raw.set(view,layout[i+2]);
  }
 }
 function applyGlobal(name,value){
  const now=value&&typeof value==='object'?(value.node===undefined?value.value:nodes.get(value.node)?.kind==='loose'?node(value.node).raw:reference(value)):value;
  if(!Object.hasOwn(world,name)||world[name]!==now)Object.defineProperty(world,name,{value:now,writable:true,configurable:true,enumerable:false});
 }
 function globals(job){
  const values=job.globals;
  if(clonedGlobals&&values!==null&&typeof values==='object'){
   // The worker receives structured-cloned data. Learning answers may add or
   // replace keys between draws, so enumerate the live message on each pass.
   for(const name in values)if(Object.hasOwn(values,name))applyGlobal(name,values[name]);
  }else for(const [name,value] of Object.entries(values))applyGlobal(name,value);
 }
 function mapping(job){
  const destination=reference(job.destination),bytes=heap.bytes(destination),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),ox=d.getInt32(0xc,true),oy=d.getInt32(0x10,true),info=job.bitmap;
  // The private bitmap that stands for this destination's bits (none before the draw has asked for them).
  const bits=nodes.get(info.bits);
  return {destination,info,bits,ox,oy,row:(x,y)=>(info.topDown?y+oy:info.height-1-y-oy)*info.stride+(x+ox)*3};
 }
 function clip(m,left,top,right,bottom){
  left=Math.max(-m.ox,left);top=Math.max(-m.oy,top);right=Math.min(m.info.width-m.ox,right);bottom=Math.min(m.info.height-m.oy,bottom);
  return left<right&&top<bottom?{left,top,width:right-left,height:bottom-top}:null;
 }
 // A colour that is not in the palette (BGR), and the bitmap filled with it.
 function background(bits,info){
  const palette=world.global662cd8;let colour=sentinel??0x00fe01fe,collision=false;
  // Recheck the current palette each phase, allocating its colour Set only
  // when the previous sentinel is occupied and another colour must be found.
  for(let i=0;i+2<palette.length;i+=4)if((palette[i]|palette[i+1]<<8|palette[i+2]<<16)===colour)collision=true;
  if(collision){const used=new Set();for(let i=0;i+2<palette.length;i+=4)used.add(palette[i]|palette[i+1]<<8|palette[i+2]<<16);while(used.has(colour))colour=(colour+0x010203)&0xffffff;}
  const {width,height,stride}=info;
  // Each destination owns its colour and row layout. Padding is not a pixel;
  // another bitmap may already have selected a new palette-safe colour.
  if(colour!==bits.colour||!bits.clean||width!==bits.width||height!==bits.height||stride!==bits.stride){
   const {raw}=bits,b=colour&255,g=colour>>8&255,r=colour>>16&255;
   for(let y=0;y<height;y++)for(let i=y*stride,end=i+width*3;i<end;i+=3){raw[i]=b;raw[i+1]=g;raw[i+2]=r;}
   bits.colour=colour;bits.width=width;bits.height=height;bits.stride=stride;bits.clean=true;line=null;
  }
  sentinel=colour;
  return colour;
 }
 function drawWithRecordedRandom(values,ballz,destination,bounds,state){
  draws=values;drawIndex=0;
  try{drawing.draw(null,ballz,destination,bounds,state);}
  finally{draws=null;random=null;}
 }
 // Draws the pose at t between the job's two snapshots (t = 1 is the published pose). Returns {left, top, width,
 // height, pixels, mask} in world coordinates (BGR, top-down; pixels the draw did not write hold the background
 // colour and have no mask), or null when the pose is off the bitmap.
 function render(job,t,ownedJob=false,mode='pose'){
  restore(job,ownedJob);globals(job);
  shell=reference(job.shell);
  const ballz=reference(job.ballz),m=mapping(job),target=presentation();
  const a=t<1?job.a:job.b,b=job.b,current=ballzPoseRect(b.bounds);
  let area;
  if(ownedJob&&t===1){
   area=clip(m,current.left,current.top,current.right,current.bottom);
  }else{
   const previous=ballzPoseRect(a.bounds);
   area=clip(m,Math.min(current.left,previous.left),Math.min(current.top,previous.top),Math.max(current.right,previous.right),Math.max(current.bottom,previous.bottom));
  }
  if(!area)return null;
  frame=interpolateBallzPose(a,b,t,target,ownedJob);
  const bounds={};for(const k of ['field0','field4','field8','fieldc'])bounds[k]=ballzPoseLerp(a.bounds[k],b.bounds[k],t);
  // Before the draw has asked for the destination's bits there is nothing to draw into: the draw runs until it does.
  // One helper graph belongs to this replica's private world. The helpers read
  // current globals/bytes on each draw; no game heap or job is captured here.
  drawing??=createNativeBallzDrawing(world);
  if(!m.bits){drawWithRecordedRandom(b.draws,ballz,m.destination,bounds,target.state);return null;}
  const colour=background(m.bits,m.info);
  // The drawing area already intersects the bitmap. Cleanup spans full rows,
  // including the whisker margin and the rasterizer's neighbouring row.
  const first=Math.max(0,area.top+m.oy-MARGIN-1);
  const last=Math.min(m.info.height,area.top+m.oy+area.height+MARGIN+1);
  const raw=m.bits.raw,blue=colour&255,green=colour>>8&255,red=colour>>16&255;
  m.bits.clean=false;
  try{
   drawWithRecordedRandom(b.draws,ballz,m.destination,bounds,target.state);
   if(mode==='study')return;
   if(mode==='verify'){
    const {area:expected,under,native}=job.verify;
    if(area.left!==expected.left||area.top!==expected.top||area.width!==expected.width||area.height!==expected.height)return false;
    for(let y=0,q=0;y<area.height;y++){
     const start=m.row(area.left,area.top+y);
     for(let x=0,p=start;x<area.width;x++,p+=3,q+=3){
      const b=raw[p],g=raw[p+1],r=raw[p+2];
      if(b===blue&&g===green&&r===red){
       if(under[q]!==native[q]||under[q+1]!==native[q+1]||under[q+2]!==native[q+2])return false;
      }else if(b!==native[q]||g!==native[q+1]||r!==native[q+2])return false;
     }
    }
    return true;
   }
   const pixels=new Uint8Array(area.width*area.height*3),mask=new Uint8Array(area.width*area.height);
   for(let y=0;y<area.height;y++){
    const at=m.row(area.left,area.top+y),line=y*area.width;
    // Copy the private bitmap while checking its mask, without a row view.
    for(let x=0,p=at,q=line*3;x<area.width;x++,p+=3,q+=3){
     const b=raw[p],g=raw[p+1],r=raw[p+2];pixels[q]=b;pixels[q+1]=g;pixels[q+2]=r;
     if(b!==blue||g!==green||r!==red)mask[line+x]=1;
    }
   }
   return {...area,pixels,mask};
  }finally{
   // The drawn rows and their margin go back to the background colour, whole rows and one more each way: whiskers
   // reach beyond the bounds, and at the bitmap's left or right edge the native rasterizer writes one pixel into
   // the neighbouring row's other end, as it does in the game's own surface.
   for(const block of blocks.values())block.locks=0;
   const {info}=m,bytes=info.width*3;if(!line||line.length!==bytes){line=new Uint8Array(bytes);for(let p=0;p<bytes;p+=3){line[p]=blue;line[p+1]=green;line[p+2]=red;}}
   if(!ownedJob||!restorePackedRows(raw,info,line,bytes,first,last)){
    for(let y=first;y<last;y++)raw.set(line,(info.topDown?y:info.height-1-y)*info.stride);
   }
   m.bits.clean=true;
  }
 }
 // Whether the private bitmap holds only the background colour (checks).
 function blank(){
  for(const bits of nodes.values())if(bits.kind==='bits'&&bits.colour!==undefined){
   const {raw,colour,width,height,stride}=bits,b=colour&255,g=colour>>8&255,r=colour>>16&255;
   for(let y=0;y<height;y++)for(let i=y*stride,end=i+width*3;i<end;i+=3)if(raw[i]!==b||raw[i+1]!==g||raw[i+2]!==r)return false;
  }
  return true;
 }
 return {learn,render,verify:job=>render(job,1,true,'verify'),study:job=>render(job,1,true,'study'),blank,stats:()=>({copies:nodes.size,names:named.size,bytes:[...nodes.values()].reduce((n,item)=>n+item.raw.length,0)})};
}
// Whether a t = 1 render reproduces the native draw: every written pixel has the native colour and every other pixel
// of the pet's area kept its underlay. output and the area {left, top, width, height} are in world coordinates.
export function ballzPoseMatchesNative(output,area,under,native){
 if(!output||output.left!==area.left||output.top!==area.top||output.width!==area.width||output.height!==area.height)return false;
 const {pixels,mask}=output;
 for(let i=0,p=0;i<mask.length;i++,p+=3){
  if(mask[i]){if(pixels[p]!==native[p]||pixels[p+1]!==native[p+1]||pixels[p+2]!==native[p+2])return false;}
  else if(native[p]!==under[p]||native[p+1]!==under[p+1]||native[p+2]!==under[p+2])return false;
 }
 return true;
}
