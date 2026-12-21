// Start a copy after each pet has posed, then consume it only at that
// pet's normal place in the draw order. The game never waits for a worker.
import {BALLZ_DRAW_SIZES,createBrowserBallzPoseSource} from './browser-ballz-pose-source.js';
import {ballzPoseRect,BALLZ_POSE_SIZES} from './browser-ballz-pose-interpolation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {transparentNativeColor} from './native-palette-spans.js';
import {nativeDrawModule} from './native-wasm-kernels.js';
import {prepareDrawResult} from './browser-ballz-draw-result.js';

const {STATE_BYTES,FRAME_BYTES,POINT_BYTES,MAX_BALLS,MARGIN}=BALLZ_POSE_SIZES;
const {MAX_SLOTS,MAX_INPUT,MAX_RESULT}=BALLZ_DRAW_SIZES,MIN_PETS=8;

function same(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
}
function equal(a,b){
 if(b.length<a.length)return false;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
 return true;
}
function matches(job,current){
 if(job.layout!==current.layout||current.learned.added.length||current.learned.named.length)return false;
 for(const key of ['ballz','destination','shell','globals','hex','bitmap'])if(!same(job[key],current[key]))return false;
 if(current.bytesMatch!=null)return current.bytesMatch;
 const layout=job.layout,a=new Uint8Array(job.buffer),b=new Uint8Array(current.buffer);
 const x=new Uint32Array(a.buffer,0,a.length>>>2),y=new Uint32Array(b.buffer,0,b.length>>>2);
 for(let k=0;k<layout.length;k+=4){
  // Scanlines are cleared before use. The result replaces their entire written prefix.
  if(layout[k]===current.globals.global663488.node)continue;
  let i=layout[k+1],end=i+layout[k+3];
  if(end>a.length||end>b.length)return false;
  for(;i<end&&(i&3);i++)if(a[i]!==b[i])return false;
  for(;i+16<=end;i+=16){
   const at=i>>>2;
   if(x[at]!==y[at]||x[at+1]!==y[at+1]||x[at+2]!==y[at+2]||x[at+3]!==y[at+3])return false;
  }
  for(;i+4<=end;i+=4)if(x[i>>>2]!==y[i>>>2])return false;
  for(;i<end;i++)if(a[i]!==b[i])return false;
 }
 return true;
}
function frameIndex(ballz,words){
 for(let k=0;k<ballz.field10cc.length;k++){
  const f=ballz.field10cc[k];
  if(!f.field130)continue;
  const saved=f.state.words;
  let i=0;
  while(i<57&&words[i]===saved[i])i++;
  if(i===57)return k;
 }
 return -1;
}
function areaOf({field0,field4,field8,fieldc}){
 return {field0,field4,field8,fieldc};
}
function screen(surface,destination,raw){
 const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
 const data=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 return {handle,info,pixels:surface.bitmapPixels(handle),ox:data.getInt32(12,true),oy:data.getInt32(16,true)};
}
function clip({info,ox,oy},bounds){
 const rect=ballzPoseRect(bounds),left=Math.max(-ox,rect.left-MARGIN),top=Math.max(-oy,rect.top-MARGIN);
 return {left,top,width:Math.min(info.width-ox,rect.right+MARGIN)-left,height:Math.min(info.height-oy,rect.bottom+MARGIN)-top};
}
function sameView(a,b){return a.buffer===b.buffer&&a.byteOffset===b.byteOffset&&a.byteLength===b.byteLength;}

export function createBrowserBallzDraws({world,heap,surface,spawn}){
 const seen=new Set(),slots=new Map(),spares=[],workers=[];
 let retryAt=new WeakMap();
 let source,tick=0,room=null,depth=0,active=false,learn=null,disabled=false,admissions=0,below=0;
 function discard(){
  for(const worker of workers)worker.terminate();
  workers.length=0;source=null;slots.clear();spares.length=0;retryAt=new WeakMap();
 }
 function close(){
  disabled=true;active=false;room=null;seen.clear();
  discard();
 }
 function ready(){
  if(workers.length)return workers.every(w=>w.ready);
  for(let i=0;i<2;i++){
   const w=spawn();
   workers.push(w);
   w.onerror=w.onmessageerror=event=>{event?.preventDefault?.();if(workers.includes(w))close();};
   w.onmessage=({data})=>{if(data===true)w.ready=true;};
   try{w.postMessage({init:true,module:nativeDrawModule});}
   catch{w.postMessage({init:true});}
  }
  source=createBrowserBallzPoseSource({world,heap,surface,gameplay:true});
  return false;
 }
 function begin(){
  if(depth++||disabled){active=false;return;}
  if(room!==world.global66a820||tick===0x7fffffff){
   discard();seen.clear();tick=0;room=world.global66a820;
  }
  tick++;admissions=0;
  try{
   const poses=world.nativeBallzPoseFrames;
   active=!!room&&seen.size>=MIN_PETS&&!poses?.capturing&&!poses?.rendering&&ready();
   // Sweep once before submissions. Under pressure, one missed draw
   // makes a slot available. An unsupported pet keeps only its cooldown.
   const keep=slots.size===MAX_SLOTS?1:20;
   for(const [actor,s] of slots){
    // A stalled worker may still read the input or write the result.
    // Retire the pair before either buffer can be reused.
    if(s.pending&&tick-s.pending>20&&!idle(s)){active=false;discard();break;}
    if((s.id&&tick-s.last<=keep)||!idle(s))continue;
    if(s.retry>tick)retryAt.set(actor,s.retry);
    drop(s);slots.delete(actor);spares.push(s);
   }
   let kept=0;
   for(const s of spares)if(tick-s.last<=20)spares[kept++]=s;
   spares.length=kept;
   if(seen.size>=MIN_PETS&&!poses?.capturing)below=0;
   else if(workers.length&&++below>=20)discard();
  }catch{close();}
  seen.clear();
 }
 function end(){
  active=false;
  depth--;
 }
 function drop(s){
  if(s.id){if(s.taught)s.worker.postMessage({remove:s.id});source.reset(s.id);}
  s.id=0;s.taught=false;s.first=null;s.layout=null;s.job=null;
  s.mapping=s.stateBytes=s.targetBytes=s.ballz=s.state=s.bounds=s.destination=null;
 }
 function idle(s){return Math.abs(Atomics.load(s.ctrl,0))===s.pending;}
 function admit(actor){
  if(admissions>=2||slots.size>=MAX_SLOTS||retryAt.get(actor)>tick)return;
  let s=spares.pop();
  if(!s){
   const slot=new SharedArrayBuffer(MAX_RESULT);
   s={slot,ctrl:new Int32Array(slot,0,12),input:new SharedArrayBuffer(MAX_INPUT),worker:workers[slots.size%workers.length],version:0,pending:0};
  }
  s.retry=0;slots.set(actor,s);
  return s;
 }
 function ahead(actor,proposed){
  if(!active||room!==world.global66a820)return;
  const s=slots.get(actor);
  if(!s||!s.id||s.submitted===tick||!idle(s))return;
  try{
   if(Atomics.load(s.ctrl,0)<0){drop(s);s.retry=tick+5;return;}
   const {ballz:z,destination,state,bounds}=s;
   if(actor.execution.field3080!==z){drop(s);return;}
   const bytes=heap.bytes(state).slice(0,STATE_BYTES),words=new Uint32Array(bytes.buffer);
   const count=z.field150+z.field10c0;
   if(bytes[0xe8]||count<=0||count>MAX_BALLS)return;
   const index=frameIndex(z,words);
   if(index<0)return;
   const f=z.field10cc[index];
   words[65]=f.bounds[0];words[66]=f.bounds[1];words[67]=f.bounds[3];words[68]=f.bounds[4];
   const j=source.capture(actor,z,destination,bytes,s.input);
   if(!j||j.pet!==s.id){drop(s);return;}
   const off=j.layout.findIndex((id,k)=>k%4===0&&id===j.ballz.node);
   if(off<0||j.layout[off+2]!==0||j.layout[off+3]<0x7b2c){drop(s);return;}
   new DataView(s.input).setInt32(j.layout[off+1]+0x7b28,index,true);
   const b=proposed?{field0:proposed.left,field4:proposed.top,field8:proposed.right,fieldc:proposed.bottom}:areaOf(bounds);
   j.a=j.b={bounds:b,count,state:bytes,frame:f.bytes.slice(0,FRAME_BYTES),points:f.field544.slice(0,count*POINT_BYTES),draws:[]};
   const mapping=screen(surface,destination,heap.bytes(destination));
   s.mapping=mapping;s.stateBytes=heap.bytes(state);s.targetBytes=heap.bytes(destination);
   s.job=j;
   const changed=s.layout!==j.layout;
   if(changed){s.layout=j.layout;s.version++;}
   const payload={...j,learned:undefined,layout:changed?j.layout:null,buffer:changed?s.input:null};
   teach(s,j);
   s.worker.postMessage({j:payload,slot:s.slot,key:s.version,seq:tick});
   s.pending=s.submitted=tick;
  }catch{
   // An actor's old state or render surface may already have been retired.
   try{drop(s);s.retry=tick+5;}catch{close();}
  }
 }
 function teach(s,part){
  if(s.first){
   s.worker.postMessage({learn:s.first,pet:part.pet});
   s.taught=true;s.first=null;
  }
  const {learned}=part;
  if(learned.added.length||learned.named.length)s.worker.postMessage({learn:learned,pet:part.pet});
  source.sent(part);
 }
 function check(s,actor,z,frame,bounds,state,destination){
  const j=s.job,pose=j.a,st=heap.bytes(state);
  if(st[0xe8]||z!==s.ballz||world.nativePetPalettes?.parts||j.hex?.enableTransparency||
     pose.count!==z.field150+z.field10c0||!same(pose.bounds,areaOf(bounds))||
     !equal(pose.state,st)||!equal(pose.frame,frame.bytes)||!equal(pose.points,frame.field544))return;
  const valid=()=>room===world.global66a820&&sameView(s.stateBytes,heap.bytes(state))&&sameView(s.targetBytes,heap.bytes(destination))&&
   surface.bitmapForSurface(destination)===s.mapping.handle&&sameView(surface.bitmapPixels(s.mapping.handle),s.mapping.pixels);
  if(!valid())return;
  const live=source.capture(actor,z,destination,st,undefined,j);
  if(!live){drop(s);return;}
  const match=matches(j,live);
  if(live.buffer)source.recycle(live.buffer);
  if(!match||Atomics.load(s.ctrl,0)!==tick)return;
  if(!source.stableTables(j.pet)){drop(s);return;}
  const {mapping,ctrl,slot}=s,nodes=source.nodesFor(j.pet);
  const packet=prepareDrawResult({slot,sequence:tick,layout:j.layout,nodes,globals:j.globals,area:clip(mapping,pose.bounds),mapping,valid});
  if(!packet)return;
  const words=new Uint32Array(slot);
  let at=ctrl[11]>>>2,last;
  if(at>=words.length)return;
  const locks=words[at++];
  if(at+locks*3>words.length)return;
  for(let i=0;i<locks;i++,at+=3){
   const block=source.textureBlock(j.pet,words[at]);
   if(!block||words[at+1]!==0||words[at+2]!==block.raw.length){drop(s);return;}
   last=block.handle;
  }
  return {packet,last};
 }
 function draw(actor,z,frame,bounds,state,destination,pen){
  if(depth!==1||disabled||room!==world.global66a820||learn||seen.has(actor))return false;
  let hit;
  try{
   if(!isNativeBreedVtable(actor?.execution?.field0))return false;
   seen.add(actor);
   if(!active||world.nativeBallzPoseFrames?.capturing||world.nativeBallzPoseFrames?.rendering||world.nativePetPalettes?.parts||
      transparentNativeColor(world.global662cd8,253))return false;
   const s=slots.get(actor)??admit(actor);
   if(!s)return false;
   s.last=tick;
   if(s.id&&s.ballz!==z){if(!idle(s))return false;drop(s);}
   if(s.job&&s.submitted===tick)hit=check(s,actor,z,frame,bounds,state,destination);
   s.job=null;
   Object.assign(s,{ballz:z,state,bounds,destination});
   if(!hit&&!s.id&&!(s.retry>tick)&&admissions<2&&idle(s)){
    admissions++;
    const part=source.capture(actor,z,destination,heap.bytes(state));
    if(part){
     Atomics.store(s.ctrl,0,0);s.pending=0;
     s.id=part.pet;
     learn={actor,part,slot:s,unlock:source.recordLocks()};
    }else{
     source.reset(source.petId(actor,z));
     s.retry=tick+5;
    }
   }
  }catch{close();return false;}
  if(!hit||!hit.packet.commit(world,heap,pen))return false;
  if(hit.last&&heap.hostServices.getLastError()!==0){
   heap.hostServices.globalLock(hit.last);
   heap.hostServices.globalUnlock(hit.last);
  }
  return true;
 }
 function drawn(actor){
  if(learn?.actor!==actor)return;
  const {slot,part,unlock}=learn;
  learn=null;unlock();
  try{
   if(source.settle(part)===null){drop(slot);slot.retry=tick+5;}
   // Send the first texture copies only with a real submission. Without
   // a pending draw there is no completion signal for a stalled worker.
   else{slot.first=part.learned;source.sent(part);}
   source.recycle(part.buffer);
  }catch{close();}
 }
 return {begin,end,ahead,draw,drawn,close};
}
