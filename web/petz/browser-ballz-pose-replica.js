// One pet's Ballz drawn away from the game's heap. The pose worker renders
// in-between poses. A gameplay worker can propose a complete endpoint draw.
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
import {allocateNativeAutomaticBytes,createNativeRuntimeMemory,nativeByteDataView} from '../shared/native-runtime-memory.js';
import {createNativeBallzDrawing} from './native-ballz-drawing-core.js';
import {prepareNativeBallzStorage} from './native-ballz-storage.js';
import {createNativeLnzStorage} from './native-lnz-storage.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBallFrameStorage} from './native-ball-frame-construction.js';
import {nativeMemoryStorage} from './native-memory-storage.js';
import {NATIVE_TEXTURE_VTABLE,createNativeTextureDataStorage} from './native-texture-images.js';
import {NATIVE_RAW_MEMORY_VTABLE} from './native-raw-memory.js';
import {createNativeBallzWhiskers} from './native-ballz-whiskers.js';
import {NativeRandom} from './goal-selection.js';
import {BALLZ_POSE_SIZES,ballzPoseRect,ballzPoseLerp,interpolateBallzPose} from './browser-ballz-pose-interpolation.js';

const {FRAME_BYTES,STATE_BYTES,POINT_BYTES,MAX_BALLS,MARGIN}=BALLZ_POSE_SIZES;
export class BallzPoseMissing extends Error{constructor(kind,key){super(`Pose replica has no ${kind} ${typeof key==='number'?key.toString(16):key}.`);this.kind=kind;this.key=key;}}
export class BallzPoseUnsupported extends Error{constructor(reason){super(`Pose replica cannot draw: ${reason}.`);this.reason=reason;}}
// The replica's own references (automatic frames, locked blocks) are numbered from here, away from the game's.
const FIRST_TOKEN=0xc0000000;
export const BALLZ_DRAW_HEADER_BYTES=48;
// Tables the drawing code compares by identity.
const TABLES=new Map([NATIVE_TEXTURE_VTABLE,NATIVE_RAW_MEMORY_VTABLE].map(table=>[table.address,table]));
const GLOBAL=/^global[0-9a-f]{6}$/,STACK=/^getNative[A-Za-z0-9]+StackBytes$/;
const rowSet=Uint8Array.prototype.set,rowCopyWithin=Uint8Array.prototype.copyWithin;

function restoreBackgroundRows(raw,info,line,bytes,first,last){
 const rows=last-first;
 if(rows<8||!Number.isSafeInteger(rows)||!Number.isSafeInteger(bytes)||bytes<=0||Object.getPrototypeOf(raw)!==Uint8Array.prototype||
    Object.hasOwn(raw,'set')||Object.hasOwn(raw,'copyWithin')||Object.hasOwn(raw,'buffer')||Object.hasOwn(raw,'length')||
    !(raw.buffer instanceof ArrayBuffer)||raw.buffer.resizable||raw.set!==rowSet||raw.copyWithin!==rowCopyWithin)return false;
 const stride=Object.getOwnPropertyDescriptor(info,'stride')?.value,down=Object.getOwnPropertyDescriptor(info,'topDown')?.value;
 const height=Object.getOwnPropertyDescriptor(info,'height')?.value;
 if(!Number.isSafeInteger(stride)||stride<bytes||typeof down!=='boolean'||!Number.isSafeInteger(height))return false;
 const start=(down?first:height-last)*stride,length=rows*bytes;
 if(!Number.isSafeInteger(start)||start<0||start+(rows-1)*stride+bytes>raw.length)return false;
 if(stride>bytes){
  // Padding can differ between rows, so copy only the visible BGR bytes.
  for(let y=first;y<last;y++)raw.set(line,(down?y:height-1-y)*stride);
  return true;
 }
 // Every physical row in this band is identical. Seed the first row, then
 // double the initialized bytes without allocating a larger tile.
 raw.set(line,start);
 for(let written=bytes;written<length;written*=2){
  const count=Math.min(written,length-written);
  raw.copyWithin(start+written,start,start+count);
 }
 return true;
}

// A uniform byte value is cheap to check across the entire scratch bitmap.
// Gameplay accepts only tightly packed BGR and a single palette.
function drawBackground(bits,info,palette){
 const {raw}=bits;
 if(bits.kind!=='bits'||!(palette instanceof Uint8Array)||palette.length<1024||palette.buffer===raw.buffer||
    !Number.isInteger(info.width)||!Number.isInteger(info.height)||info.width<=0||info.height<=0||
    info.stride!==info.width*3||info.stride*info.height!==raw.length||raw.length<8||raw.byteOffset%8)
  throw new BallzPoseUnsupported('bitmap or palette');
 let gray=bits.gray??30;
 for(let tries=0;;tries++){
  if(tries>=254)throw new BallzPoseUnsupported('no unused gray');
  let found=false;
  for(let i=0;i<palette.length;i+=4)if(palette[i]===gray&&palette[i+1]===gray&&palette[i+2]===gray){found=true;break;}
  if(!found)break;
  gray=gray===254?1:gray+1;
 }
 if(bits.gray!==gray||!bits.clean){
  raw.fill(gray);
  bits.gray=gray;
  bits.words??=new Float64Array(raw.buffer,raw.byteOffset,raw.length>>>3);
  bits.word=bits.words[0];
 }
 return gray*0x010101;
}
// Give each shared bitmap its own fixed storage. Grow only before creating
// the view, so a later check can never detach the registered pixel buffer.
function drawBitmap(length,module){
 if(module){
  try{
   const k=new WebAssembly.Instance(module).exports,base=k.scratchBase();
   const extra=base+length-k.memory.buffer.byteLength;
   if(extra>0)k.memory.grow(Math.ceil(extra/65536));
   return {raw:new Uint8Array(k.memory.buffer,base,length),check:gray=>!!k.sameByte(base,length,gray)};
  }catch{} // The ordinary byte view and JS check have the same contract.
 }
 return {raw:new Uint8Array(length)};
}
function clearDrawArea(m,area){
 const {raw,gray,words,word}=m.bits;
 for(let y=area.top,end=y+area.height;y<end;y++){
  const at=m.row(area.left,y);
  raw.fill(gray,at,at+area.width*3);
 }
 // A whisker or outline may reach outside even the enlarged bounds.
 // A failed draw leaves clean false so the next draw clears every byte.
 if(m.bits.check)return m.bits.check(gray);
 let i=0;
 for(;i+8<=words.length;i+=8){
  if(words[i]!==word||words[i+1]!==word||words[i+2]!==word||words[i+3]!==word||
     words[i+4]!==word||words[i+5]!==word||words[i+6]!==word||words[i+7]!==word)return false;
 }
 for(;i<words.length;i++)if(words[i]!==word)return false;
 for(i=words.length*8;i<raw.length;i++)if(raw[i]!==gray)return false;
 return true;
}

// Each moving whisker consumes one random sample at the ordered draw. Run
// its six possible rasters on the private bitmap. Clear the small rectangle
// between layers so even an overpaint in the original colour is detectable.
function whiskerLayer(active,surface,line,draw){
 const {mapping:m,area,layers}=active,{field4:x,field8:y,fieldc:u,field10:v}=line;
 if(x===u&&y===v)return;
 // Endpoint jitter is perpendicular to the segment and at most 1.5
 // pixels before native rounding. Bound the work on unfamiliar models.
 const left=Math.min(x,u)-2,top=Math.min(y,v)-2,w=Math.abs(x-u)+5,h=Math.abs(y-v)+5;
 if(surface!==m.destination||m.info.topDown||layers.length>=16||w>64||h>64||
    left<area.left||top<area.top||left+w>area.left+area.width||top+h>area.top+area.height)
  throw new BallzPoseUnsupported('whisker bounds');
 const {raw,gray}=m.bits,under=new Uint8Array(w*h*3),choices=[];
 function clear(save){
  for(let j=0;j<h;j++){
   const at=m.row(left,top+j);
   if(save)under.set(raw.subarray(at,at+w*3),j*w*3);
   raw.fill(gray,at,at+w*3);
  }
 }
 clear(true);
 let colour=0;
 for(let k=0;k<6;k++){
  draw(k*4);
  const pixels=[];
  for(let j=0;j<h;j++){
   let p=m.row(left,top+j);
   for(let i=0;i<w;i++,p+=3){
    if(raw[p]===gray&&raw[p+1]===gray&&raw[p+2]===gray)continue;
    colour=raw[p]|raw[p+1]<<8|raw[p+2]<<16;
    pixels.push(j*w+i);
   }
  }
  choices.push(pixels);
  clear(false);
 }
 // Undo clears in reverse. An opaque ball or line drawn later clips
 // every alternative here. Other moving whiskers overlay in draw order.
 layers.push(()=>{
  const visible=new Uint8Array(w*h);
  for(let j=0;j<h;j++){
   let p=m.row(left,top+j);
   for(let i=j*w;i<(j+1)*w;i++,p+=3){
    if(raw[p]!==gray||raw[p+1]!==gray||raw[p+2]!==gray)continue;
    visible[i]=1;
    raw[p]=under[3*i];raw[p+1]=under[3*i+1];raw[p+2]=under[3*i+2];
   }
  }
  const origin=(top-area.top)*area.width+left-area.left;
  return {colour,choices:choices.map(row=>row.filter(i=>visible[i]).map(i=>origin+Math.floor(i/w)*area.width+i%w))};
 });
}

export function createBrowserBallzPoseReplica({clonedGlobals=false,scratch,gameplay=false}={}){
 // The worker draws one pet at a time. Share the first empty destination
 // across replicas, including its clean flag, geometry and sentinel colour.
 // The game sends only its length and pointer names, never room pixels.
 let sharedBits,bitPointers;
 const nodes=new Map(),numbers=new Set(),refused=new Set(),named=new Set(),blocks=new Map(),views=new Map();
 // The paint routine borrows the parent pen at +88 only while drawing a
 // circle. No other newly issued pointer can be replayed by the game.
 let active=null;
 const drawGuard=gameplay?{
  storage(){if(active)throw new BallzPoseUnsupported('allocation or free');},
  token(kind,raw,offset){
   if(!active)return;
   if(kind!=='stack'||raw!==active.stack||offset!==0x40||active.pen)throw new BallzPoseUnsupported('private pointer');
   active.pen=true;
  },
 }:undefined;
 const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size),firstToken:FIRST_TOKEN,drawGuard,unresolvedPointer(word){
  if(bitPointers?.has(word))return bitPointers.get(word);
  if(numbers.has(word))return word;
  if(refused.has(word))throw new BallzPoseUnsupported('pointer '+word.toString(16));
  throw new BallzPoseMissing('token',word);
 }});
 // The world the drawing code sees: a name it has not been given is a missing global (asked for), an automatic
 // frame provider (the Application's: n fresh zero bytes), or undefined as in a world without that hook.
 // These drawing services take only a size. The kernels recognize the
 // ordinary allocator and retain their private scratch between worker draws.
 const world={
  getNativeBallzDrawOrderStackBytes:allocateNativeAutomaticBytes,
  getNativeBallzLineDrawingStackBytes:allocateNativeAutomaticBytes,
  getNativeBallzPenStackBytes:allocateNativeAutomaticBytes,
  getNativeSurfaceLineStackBytes:allocateNativeAutomaticBytes,
  getNativeFilledCircleStackBytes:allocateNativeAutomaticBytes,
  getNativeThinCircleStackBytes:allocateNativeAutomaticBytes,
  getNativeThickCircleStackBytes:allocateNativeAutomaticBytes,
  getNativeCircleTextureStackBytes:allocateNativeAutomaticBytes,
  getNativeClippedCircleStackBytes:allocateNativeAutomaticBytes,
 };
 Object.setPrototypeOf(world,new Proxy(Object.create(null),{get(_target,key,receiver){
  if(typeof key!=='string')return undefined;
  if(GLOBAL.test(key))throw new BallzPoseMissing('global',key);
  const value=STACK.test(key)?(...args)=>new Uint8Array(args.at(-1)):undefined;
  Object.defineProperty(receiver,key,{value,writable:true,configurable:true,enumerable:false});
  return value;
 }}));
 let shell=null,frame=null,draws=null,drawIndex=0,random=null,sentinel=null,drawing=null;
 world.getShell=()=>shell??(()=>{throw new BallzPoseMissing('root','shell');})();
 let outstandingLocks=0;
 world.globalLock=handle=>{
  const block=blocks.get(handle);if(!block)throw new BallzPoseUnsupported('lock of an unknown block');
  if(active)active.locks.set(handle.address,block.raw.length);
  block.locks++;outstandingLocks++;return block.raw;
 };
 world.globalUnlock=handle=>{
  const block=blocks.get(handle);if(!block)throw new BallzPoseUnsupported('unlock of an unknown block');
  if(block.locks===0){if(active)throw new BallzPoseUnsupported('unbalanced unlock');return false;}
  outstandingLocks--;return --block.locks!==0;
 };
 world.getNativeBallzDrawingCartesian=()=>frame;
 // What a pet holds or wears as a sprite is drawn by that sprite's own code (DrawStacked), which is not here, and
 // the clip effect's temporary surface is not either: such a draw gives no pose.
 world.invokeNativeBallzDrawingVirtual=()=>{throw new BallzPoseUnsupported('a sprite or surface virtual');};
 world.nextRandom=()=>drawIndex<draws.length?draws[drawIndex++]:(random??=new NativeRandom(0x5eed1234)).next();
 if(gameplay){
  world.nextRandom=()=>{throw new BallzPoseUnsupported('random');};
  // Only the line routine may use trial samples. All other requests
  // for random numbers still reject the speculative draw.
  const trials=Object.create(world),whiskers=createNativeBallzWhiskers(trials);
  world.drawNativeWhiskerLine467e50=(surface,line)=>{
   if(line.field0%6!==0)return whiskers.line(surface,line);
   whiskerLayer(active,surface,line,sample=>{
    trials.nextRandom=()=>sample;
    whiskers.line(surface,line);
   });
  };
  world.getNativeBallzDrawingStackBytes=size=>{
   if(size!==0x294||active.stack)throw new BallzPoseUnsupported('nested draw');
   return active.stack=allocateNativeAutomaticBytes(size);
  };
  Object.defineProperty(world,'global665620',{
   get(){return active.last;},
   set(count){active.high=Math.max(active.high,count);active.last=count;},
  });
 }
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
  const {raw,memory}=node(spec.node);if(spec.offset===0&&spec.length===raw.length)return raw;
  const key=spec.node+':'+spec.offset+':'+spec.length;let view=views.get(key);
  if(!view){view=(memory??heap).bytes(raw,spec.offset,spec.length);views.set(key,view);}
  return view;
 }
 function adopt(value,token){Object.defineProperty(value,'address',{value:token});heap.token(value);}
 // answers: {added:[{id,kind,length,bytes?}], named:[{token, node+offset+length+decoration | table | number | block | refused}]}.
 function learn(answers){
  for(const item of answers.added??[]){
   if(nodes.has(item.id))continue;
   if(scratch&&!sharedBits&&item.kind==='bits'&&!item.bytes){
    sharedBits=scratch.last?.deref();
    if(!sharedBits||sharedBits.raw.length!==item.length){
     const memory=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size)});
     const {raw,check}=drawBitmap(item.length,gameplay&&scratch.module);
     memory.registerStaticStorage(raw);
     sharedBits={raw,check,memory,kind:'bits',clean:false};
     scratch.last=new WeakRef(sharedBits);
    }
    nodes.set(item.id,sharedBits);continue;
   }
   if(gameplay&&item.kind==='block'&&item.bytes instanceof Uint8Array&&item.bytes.buffer instanceof ArrayBuffer&&
      item.bytes.length===item.length&&item.bytes.buffer.byteLength===item.length){
    nodes.set(item.id,{raw:heap.registerStaticStorage(item.bytes),kind:item.kind,clean:true});continue;
   }
   const raw=item.kind==='loose'?new Uint8Array(item.length):heap.registerStaticStorage(new Uint8Array(item.length));
   if(item.bytes)raw.set(item.bytes);
   if(item.kind==='ballz')prepareNativeBallzStorage(heap,raw);
   if(item.kind==='textureData')createNativeTextureDataStorage(raw);
   nodes.set(item.id,{raw,kind:item.kind,clean:item.kind!=='bits'});
  }
  for(const item of answers.named??[]){
   // A refusal the game's side may lift later (a block no native draw has locked yet) is asked for again.
   if(named.has(item.token)||item.retry)continue;named.add(item.token);
   // A shared bitmap belongs to its own heap. Its tokens are local to
   // each replica and must never be stamped onto the shared byte array.
   if(sharedBits&&nodes.get(item.node)===sharedBits)(bitPointers??=new Map()).set(item.token,reference(item));
   else if(item.number)numbers.add(item.token);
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
  let ranges=active?.ranges;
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
  return ranges;
 }
 function applyGlobal(name,value){
  if(gameplay&&(!GLOBAL.test(name)||name==='global665620'))throw new BallzPoseUnsupported('global');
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
 function mapping(job,ranges){
  const destination=reference(job.destination),bytes=heap.bytes(destination),buffer=bytes.buffer,offset=bytes.byteOffset,length=bytes.byteLength;
  const prior=ranges?.mapping,old=prior?.data;
  const d=old&&old.buffer===buffer&&old.byteOffset===offset&&old.byteLength===length?old:new DataView(buffer,offset,length);
  const ox=d.getInt32(0xc,true),oy=d.getInt32(0x10,true),info=job.bitmap;
  // The private bitmap that stands for this destination's bits (none before the draw has asked for them).
  const bits=nodes.get(info.bits);
  if(prior&&old===d&&prior.destination===destination&&prior.info===info&&prior.bits===bits&&prior.ox===ox&&prior.oy===oy)return prior;
  const result={destination,info,bits,ox,oy,data:d,row:(x,y)=>(info.topDown?y+oy:info.height-1-y-oy)*info.stride+(x+ox)*3};
  if(ranges)ranges.mapping=result;
  return result;
 }
 function clip(m,left,top,right,bottom){
  left=Math.max(-m.ox,left);top=Math.max(-m.oy,top);right=Math.min(m.info.width-m.ox,right);bottom=Math.min(m.info.height-m.oy,bottom);
  return left<right&&top<bottom?{left,top,width:right-left,height:bottom-top}:null;
 }
 // A colour that is not in the palette (BGR), and the bitmap filled with it.
 function backgroundLine(bytes,b,g,r){
  const result=new Uint8Array(bytes);
  if(bytes>=96&&bytes%3===0&&Object.getPrototypeOf(result)===Uint8Array.prototype&&
     !Object.hasOwn(result,'copyWithin')&&result.copyWithin===rowCopyWithin&&
     result.buffer instanceof ArrayBuffer&&!result.buffer.resizable){
   // Every pixel repeats the same three bytes. Copy whole initialized pixels
   // so an odd-width row ends at the same BGR boundary as the scalar fill.
   result[0]=b;result[1]=g;result[2]=r;
   for(let written=3;written<bytes;written*=2)
    result.copyWithin(written,0,Math.min(written,bytes-written));
   return result;
  }
  for(let p=0;p<bytes;p+=3){result[p]=b;result[p+1]=g;result[p+2]=r;}
  return result;
 }
 function background(bits,info,ownedJob){
  const palette=world.global662cd8;let colour=sentinel??0x00fe01fe,collision=false;
  // Recheck the current palette each phase, allocating its colour Set only
  // when the previous sentinel is occupied and another colour must be found.
  const packed=ArrayBuffer.isView(palette)&&Object.getPrototypeOf(palette)===Uint8Array.prototype&&
   !Object.hasOwn(palette,'length')&&!Object.hasOwn(palette,'byteLength')&&!Object.hasOwn(palette,'byteOffset')&&
   !Object.hasOwn(palette,'buffer')&&palette.buffer instanceof ArrayBuffer&&!palette.buffer.resizable&&palette.length%4===0;
  if(packed){
   const words=nativeByteDataView(palette);
   for(let i=0;i<palette.length;i+=4)if((words.getUint32(i,true)&0xffffff)===colour){collision=true;break;}
  }else for(let i=0;i+2<palette.length;i+=4)if((palette[i]|palette[i+1]<<8|palette[i+2]<<16)===colour)collision=true;
  if(collision){const used=new Set();for(let i=0;i+2<palette.length;i+=4)used.add(palette[i]|palette[i+1]<<8|palette[i+2]<<16);while(used.has(colour))colour=(colour+0x010203)&0xffffff;}
  const {width,height,stride}=info;
  // Each destination owns its colour and row layout. Padding is not a pixel;
  // another bitmap may already have selected a new palette-safe colour.
  if(colour!==bits.colour||!bits.clean||width!==bits.width||height!==bits.height||stride!==bits.stride){
   const {raw}=bits,b=colour&255,g=colour>>8&255,r=colour>>16&255,bytes=width*3;
   bits.line=null;
   if(ownedJob&&height>=8&&stride>=bytes&&Number.isSafeInteger(bytes)&&bytes>0&&bytes<=raw.length)
    bits.line=backgroundLine(bytes,b,g,r);
   if(!bits.line||!restoreBackgroundRows(raw,info,bits.line,bytes,0,height))
    for(let y=0;y<height;y++)for(let i=y*stride,end=i+bytes;i<end;i+=3){raw[i]=b;raw[i+1]=g;raw[i+2]=r;}
   bits.colour=colour;bits.width=width;bits.height=height;bits.stride=stride;bits.clean=true;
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
  const ranges=restore(job,ownedJob);globals(job);
  world.nativeHexOptions=job.hex;
  shell=reference(job.shell);
  const ballz=reference(job.ballz),m=mapping(job,ranges),target=presentation();
  const a=t<1?job.a:job.b,b=job.b,current=ballzPoseRect(b.bounds);
  let area;
  if(gameplay){
   // Only an ordinary screen DIB. A texture surface can consult its own
   // backing instead of the destination named by the game.
   if(!m.bits||m.data.getUint32(0,true)!==0x5aa34c||m.data.getInt32(0x14,true)!==m.info.width||
      m.data.getInt32(0x18,true)!==m.info.height||m.data.getInt32(0x1c,true)!==m.info.stride||
      heap.readPointer(m.destination,0x94)!==m.bits.raw)throw new BallzPoseUnsupported('surface');
   area=clip(m,current.left-MARGIN,current.top-MARGIN,current.right+MARGIN,current.bottom+MARGIN);
   if(!area||!Number.isInteger(area.left)||!Number.isInteger(area.top)||
      !Number.isInteger(area.width)||!Number.isInteger(area.height)||
      area.left+m.ox<=0||area.left+m.ox+area.width>=m.info.width||
      BALLZ_DRAW_HEADER_BYTES+area.width*area.height*4>active.slot.byteLength)throw new BallzPoseUnsupported('capture area');
  }else if(ownedJob&&t===1){
   area=clip(m,current.left,current.top,current.right,current.bottom);
  }else{
   const previous=ballzPoseRect(a.bounds);
   area=clip(m,Math.min(current.left,previous.left),Math.min(current.top,previous.top),Math.max(current.right,previous.right),Math.max(current.bottom,previous.bottom));
  }
  if(!area)return null;
  frame=interpolateBallzPose(a,b,t,target,ownedJob);
  // A model can reference a point past the captured records. In gameplay
  // that read must reject the job instead of seeing zero-filled capacity.
  if(gameplay)frame.field544=heap.bytes(target.points,0,b.points.length);
  const bounds={};for(const k of ['field0','field4','field8','fieldc'])bounds[k]=ballzPoseLerp(a.bounds[k],b.bounds[k],t);
  // Before the draw has asked for the destination's bits there is nothing to draw into: the draw runs until it does.
  // One helper graph belongs to this replica's private world. The helpers read
  // current globals/bytes on each draw; no game heap or job is captured here.
  drawing??=createNativeBallzDrawing(world);
  if(!m.bits){drawWithRecordedRandom(b.draws,ballz,m.destination,bounds,target.state);return null;}
  const colour=gameplay?drawBackground(m.bits,m.info,world.global662cd8):background(m.bits,m.info,ownedJob);
  // The drawing area already intersects the bitmap. Cleanup spans full rows,
  // including the whisker margin and the rasterizer's neighbouring row.
  const first=Math.max(0,area.top+m.oy-MARGIN-1);
  const last=Math.min(m.info.height,area.top+m.oy+area.height+MARGIN+1);
  const raw=m.bits.raw,blue=colour&255,green=colour>>8&255,red=colour>>16&255;
  m.bits.clean=false;
  if(gameplay){active.mapping=m;active.area=area;active.layers=[];}
  try{
   drawWithRecordedRandom(b.draws,ballz,m.destination,bounds,target.state);
   if(gameplay)for(let i=active.layers.length-1;i>=0;i--)active.layers[i]=active.layers[i]();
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
   const length=area.width*area.height;
   const pixels=gameplay?new Uint8Array(active.slot,BALLZ_DRAW_HEADER_BYTES+length,length*3):new Uint8Array(length*3);
   const mask=gameplay?new Uint8Array(active.slot,BALLZ_DRAW_HEADER_BYTES,length):new Uint8Array(length);
   if(gameplay)mask.fill(0);
   const packed=ownedJob&&area.width>=16&&Number.isSafeInteger(area.width)&&Number.isSafeInteger(area.height)&&
    Object.getPrototypeOf(raw)===Uint8Array.prototype&&!Object.hasOwn(raw,'buffer')&&!Object.hasOwn(raw,'byteOffset')&&
    !Object.hasOwn(raw,'byteLength')&&raw.buffer instanceof ArrayBuffer&&!raw.buffer.resizable&&
    Object.getPrototypeOf(pixels)===Uint8Array.prototype&&pixels.buffer!==raw.buffer;
   const source=packed?nativeByteDataView(raw):null,output=packed?new DataView(pixels.buffer,pixels.byteOffset,pixels.byteLength):null;
   for(let y=0;y<area.height;y++){
    const at=m.row(area.left,area.top+y),line=y*area.width;
    let x=0,p=at,q=line*3;
    if(packed&&Number.isSafeInteger(at)&&at>=0&&at+area.width*3<=raw.byteLength){
     // Four BGR pixels occupy three little-endian DWORDs, even on an
     // unaligned row. The middle two pixels cross DWORD boundaries.
     for(;x+4<=area.width;x+=4,p+=12,q+=12){
      const a=source.getUint32(p,true),b=source.getUint32(p+4,true),c=source.getUint32(p+8,true);
      output.setUint32(q,a,true);output.setUint32(q+4,b,true);output.setUint32(q+8,c,true);
      if((a&0xffffff)!==colour)mask[line+x]=1;
      if(((a>>>24)|((b&65535)<<8))!==colour)mask[line+x+1]=1;
      if(((b>>>16)|((c&255)<<16))!==colour)mask[line+x+2]=1;
      if((c>>>8)!==colour)mask[line+x+3]=1;
     }
    }
    for(;x<area.width;x++,p+=3,q+=3){
     const b=raw[p],g=raw[p+1],r=raw[p+2];pixels[q]=b;pixels[q+1]=g;pixels[q+2]=r;
     if(b!==blue||g!==green||r!==red)mask[line+x]=1;
    }
   }
   if(gameplay){
    if(outstandingLocks||!clearDrawArea(m,area))throw new BallzPoseUnsupported('unbalanced locks or escaped drawing');
    m.bits.clean=true;
   }
   return {...area,pixels,mask};
  }finally{
   // The drawn rows and their margin go back to the background colour, whole rows and one more each way: whiskers
   // reach beyond the bounds, and at the bitmap's left or right edge the native rasterizer writes one pixel into
   // the neighbouring row's other end, as it does in the game's own surface.
   if(outstandingLocks){
    for(const block of blocks.values())block.locks=0;
    outstandingLocks=0;
   }
   if(!gameplay){
    const {info}=m,bytes=info.width*3;
    const line=m.bits.line??=backgroundLine(bytes,blue,green,red);
    if(!ownedJob||!restoreBackgroundRows(raw,info,line,bytes,first,last)){
     for(let y=first;y<last;y++)raw.set(line,(info.topDown?y:info.height-1-y)*info.stride);
    }
    m.bits.clean=true;
   }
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
 if(gameplay){
  // Allocate the private projection outside the guarded native draw.
  presentation();
  return {learn,node,draw(job,slot,ranges){
   const pose=job.b,globals=job.globals,scan=globals.global663488;
   if(active||job.a!==pose||!Number.isInteger(pose.count)||pose.count<=0||pose.count>MAX_BALLS||
      !(pose.frame instanceof Uint8Array)||pose.frame.length!==FRAME_BYTES||
      !(pose.state instanceof Uint8Array)||pose.state.length!==STATE_BYTES||pose.state[0xe8]||
      !(pose.points instanceof Uint8Array)||pose.points.length!==pose.count*POINT_BYTES||
      pose.draws?.length||!scan||!Number.isInteger(globals.global66348c)||globals.global66348c<=0||
      !Number.isInteger(globals.global663490)||globals.global663490<globals.global66348c)
    throw new BallzPoseUnsupported('gameplay inputs');
   const rows=node(scan.node).raw;
   if(scan.offset!==0||scan.length!==rows.length||rows.length!==globals.global663490*8)
    throw new BallzPoseUnsupported('scanline storage');
   active={slot,ranges,stack:null,pen:false,locks:new Map(),high:0,last:null};
   try{
    const area=render(job,1,true);
    const {high,last,locks,pen}=active;
    if(!area||!pen||high<=0||high>globals.global66348c||last<0||
       world.global663488!==rows||world.global66348c!==globals.global66348c||world.global663490!==globals.global663490)
     throw new BallzPoseUnsupported('draw effects');
    return {area,high,last,locks,layers:active.layers};
   }finally{active=null;}
  }};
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
