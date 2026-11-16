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
import {createNativeRuntimeMemory} from './native-runtime-memory.js';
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

export function createBrowserBallzPoseReplica(){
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
 let shell=null,frame=null,replay=null,random=null,sentinel=null,line=null;
 world.getShell=()=>shell??(()=>{throw new BallzPoseMissing('root','shell');})();
 world.globalLock=handle=>{const block=blocks.get(handle);if(!block)throw new BallzPoseUnsupported('lock of an unknown block');block.locks++;return block.raw;};
 world.globalUnlock=handle=>{const block=blocks.get(handle);if(!block)throw new BallzPoseUnsupported('unlock of an unknown block');if(block.locks===0)return false;return --block.locks!==0;};
 world.getNativeBallzDrawingCartesian=()=>frame;
 // What a pet holds or wears as a sprite is drawn by that sprite's own code (DrawStacked), which is not here, and
 // the clip effect's temporary surface is not either: such a draw gives no pose.
 world.invokeNativeBallzDrawingVirtual=()=>{throw new BallzPoseUnsupported('a sprite or surface virtual');};
 world.nextRandom=()=>replay.at<replay.draws.length?replay.draws[replay.at++]:random.next();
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
 function restore(job){const {layout,buffer}=job;for(let i=0;i<layout.length;i+=4)node(layout[i]).raw.set(new Uint8Array(buffer,layout[i+1],layout[i+3]),layout[i+2]);}
 function globals(job){
  for(const [name,value] of Object.entries(job.globals)){
   const now=value&&typeof value==='object'?(value.node===undefined?value.value:nodes.get(value.node)?.kind==='loose'?node(value.node).raw:reference(value)):value;
   if(!Object.hasOwn(world,name)||world[name]!==now)Object.defineProperty(world,name,{value:now,writable:true,configurable:true,enumerable:false});
  }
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
 function background(bits){
  const palette=world.global662cd8,used=new Set();for(let i=0;i+2<palette.length;i+=4)used.add(palette[i]|palette[i+1]<<8|palette[i+2]<<16);
  let colour=sentinel??0x00fe01fe;while(used.has(colour))colour=(colour+0x010203)&0xffffff;
  if(colour!==sentinel||!bits.clean){const {raw}=bits,b=colour&255,g=colour>>8&255,r=colour>>16&255;for(let i=0;i+2<raw.length;i+=3){raw[i]=b;raw[i+1]=g;raw[i+2]=r;}sentinel=colour;bits.clean=true;line=null;}
  return colour;
 }
 // Draws the pose at t between the job's two snapshots (t = 1 is the published pose). Returns {left, top, width,
 // height, pixels, mask} in world coordinates (BGR, top-down; pixels the draw did not write hold the background
 // colour and have no mask), or null when the pose is off the bitmap.
 function render(job,t){
  restore(job);globals(job);
  shell=reference(job.shell);
  const ballz=reference(job.ballz),m=mapping(job),target=presentation();
  const a=t<1?job.a:job.b,b=job.b,r=ballzPoseRect(b.bounds),pa=ballzPoseRect(a.bounds),area=clip(m,Math.min(r.left,pa.left),Math.min(r.top,pa.top),Math.max(r.right,pa.right),Math.max(r.bottom,pa.bottom));
  if(!area)return null;
  frame=interpolateBallzPose(a,b,t,target);replay={draws:b.draws,at:0};random=new NativeRandom(0x5eed1234);
  const bounds={};for(const k of ['field0','field4','field8','fieldc'])bounds[k]=ballzPoseLerp(a.bounds[k],b.bounds[k],t);
  // Before the draw has asked for the destination's bits there is nothing to draw into: the draw runs until it does.
  if(!m.bits){createNativeBallzDrawing(world).draw(null,ballz,m.destination,bounds,target.state);return null;}
  const colour=background(m.bits),outer=clip(m,area.left-MARGIN,area.top-MARGIN,area.left+area.width+MARGIN,area.top+area.height+MARGIN);
  const raw=m.bits.raw,blue=colour&255,green=colour>>8&255,red=colour>>16&255;
  m.bits.clean=false;
  try{
   createNativeBallzDrawing(world).draw(null,ballz,m.destination,bounds,target.state);
   const pixels=new Uint8Array(area.width*area.height*3),mask=new Uint8Array(area.width*area.height);
   for(let y=0;y<area.height;y++){
    const at=m.row(area.left,area.top+y),line=y*area.width;pixels.set(raw.subarray(at,at+area.width*3),line*3);
    for(let x=0,p=at;x<area.width;x++,p+=3)if(raw[p]!==blue||raw[p+1]!==green||raw[p+2]!==red)mask[line+x]=1;
   }
   return {...area,pixels,mask};
  }finally{
   // The drawn rows and their margin go back to the background colour, whole rows and one more each way: whiskers
   // reach beyond the bounds, and at the bitmap's left or right edge the native rasterizer writes one pixel into
   // the neighbouring row's other end, as it does in the game's own surface.
   for(const block of blocks.values())block.locks=0;
   const {info}=m,bytes=info.width*3;if(!line||line.length!==bytes){line=new Uint8Array(bytes);for(let p=0;p<bytes;p+=3){line[p]=blue;line[p+1]=green;line[p+2]=red;}}
   const first=Math.max(0,outer.top+m.oy-1),last=Math.min(info.height,outer.top+m.oy+outer.height+1);
   for(let y=first;y<last;y++)raw.set(line,(info.topDown?y:info.height-1-y)*info.stride);
   m.bits.clean=true;
  }
 }
 // Whether the private bitmap holds only the background colour (checks).
 function blank(){
  const bits=[...nodes.values()].find(item=>item.kind==='bits');if(!bits||sentinel===null)return true;
  const {raw}=bits,b=sentinel&255,g=sentinel>>8&255,r=sentinel>>16&255;for(let i=0;i+2<raw.length;i+=3)if(raw[i]!==b||raw[i+1]!==g||raw[i+2]!==r)return false;
  return true;
 }
 return {learn,render,blank,stats:()=>({copies:nodes.size,names:named.size,bytes:[...nodes.values()].reduce((n,item)=>n+item.raw.length,0)})};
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
