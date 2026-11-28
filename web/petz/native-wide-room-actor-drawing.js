import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {wideRoomProjectedEdge as projectedEdge,wideRoomDrawingPlacement,setWideRoomDrawingPlacement} from './wide-room-geometry.js';
import {wideRoomActorProjection} from './wide-room-actor-projection.js';

const buffers=new WeakMap(),fixtures=new WeakSet();
export {wideRoomDrawingPlacement};

// Round edges by pixel centres. Each output pixel samples one native source
// pixel. Prepainting that source pixel with its destination backdrop makes
// transparent sprite pixels reproduce the exact underlying scenery.

const sample=(value,anchor,scale)=>Math.floor(anchor+(value+.5-anchor)/scale);
function reserve(buffers,key,size){
 if(!buffers[key]||buffers[key].length<size)buffers[key]=new Uint8Array(size);
 return buffers[key];
}

// Only a fixture drawn during scene publication projects its loose children.
// A foreground group and photo-dialog drawings retain their native child calls.
export function drawWideRoomChild(world,actor,surface,bounds,paint){
 return fixtures.has(surface)&&!wideRoomDrawingPlacement(surface)?drawWideRoomActor(world,actor,surface,bounds,bounds,paint):paint(bounds);
}
export function drawWideRoomActor(world,actor,surface,bounds,clip,paint){
 const p=wideRoomActorProjection(world,actor);
 if(!p){
  if(fixtures.has(surface))return paint(clip);
  fixtures.add(surface);
  try{return paint(clip);}finally{fixtures.delete(surface);}
 }
 const heap=nativeRuntimeMemoryFor(surface),raw=heap?.bytes(surface);
 if(!raw)return paint(clip);
 const d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
 const pixels=heap.readPointer(surface,0x94);
 if(!pixels||d.getInt32(8,true)!==24)return paint(clip);
 const bytes=heap.bytes(pixels),w=d.getInt32(0x14,true),h=d.getInt32(0x18,true),stride=d.getInt32(0x1c,true);
 const ox=d.getInt32(12,true),oy=d.getInt32(16,true),s=p.scale;
 const l=Math.max(-ox,projectedEdge(bounds.field0,p.x,s)),r=Math.min(w-ox,projectedEdge(bounds.field8,p.x,s));
 const t=Math.max(-oy,projectedEdge(bounds.field4,p.y,s)),b=Math.min(h-oy,projectedEdge(bounds.fieldc,p.y,s));
 const cl=Math.max(l,clip.field0),cr=Math.min(r,clip.field8),ct=Math.max(t,clip.field4),cb=Math.min(b,clip.fieldc);
 if(cl>=cr||ct>=cb)return;
 const left=Math.max(bounds.field0,Math.min(sample(l,p.x,s),bounds.field8-w)),top=Math.max(bounds.field4,Math.min(sample(t,p.y,s),bounds.fieldc-h));
 const sw=Math.min(w,bounds.field8-left),sh=Math.min(h,bounds.fieldc-top);
 if(sw<=0||sh<=0)return;
 // Move a clipped native drawing wholly onto the bitmap before sampling it.
 // An actor entering from a wing can have source pixels outside the window
 // whose projected positions already lie inside the visible room.
 const sx=Math.min(Math.max(0,left+ox),w-sw),sy=Math.min(Math.max(0,top+oy),h-sh);
 const row=y=>(h-1-y)*stride,tw=r-l,th=b-t;
 let pool=buffers.get(surface);
 if(!pool){pool={};buffers.set(surface,pool);}
 const saved=reserve(pool,'saved',sw*sh*3),out=reserve(pool,'output',tw*th*3);
 for(let y=0;y<th;y++){
  const start=row(t+y+oy)+(l+ox)*3;
  out.set(bytes.subarray(start,start+tw*3),y*tw*3);
 }
 for(let y=0;y<sh;y++){
  const start=row(sy+y)+sx*3;
  saved.set(bytes.subarray(start,start+sw*3),y*sw*3);
  const ty=Math.min(th-1,Math.max(0,Math.floor(p.y+(top+y+.5-p.y)*s)-t))*tw;
  for(let x=0;x<sw;x++){
   const src=(ty+Math.min(tw-1,Math.max(0,Math.floor(p.x+(left+x+.5-p.x)*s)-l)))*3,at=start+x*3;
   bytes[at]=out[src];bytes[at+1]=out[src+1];bytes[at+2]=out[src+2];
  }
 }
 d.setInt32(12,sx-left,true);d.setInt32(16,sy-top,true);
 setWideRoomDrawingPlacement(surface,{projection:p,ox,oy});
 try{
  paint(bounds);
  for(let y=0;y<th;y++){
   const srcRow=row(sy+sample(t+y,p.y,s)-top);
   for(let x=0;x<tw;x++){
    const src=srcRow+(sx+sample(l+x,p.x,s)-left)*3,at=(y*tw+x)*3;
    out[at]=bytes[src];out[at+1]=bytes[src+1];out[at+2]=bytes[src+2];
   }
  }
 }finally{
  setWideRoomDrawingPlacement(surface,null);d.setInt32(12,ox,true);d.setInt32(16,oy,true);
  for(let y=0;y<sh;y++)bytes.set(saved.subarray(y*sw*3,(y+1)*sw*3),row(sy+y)+sx*3);
 }
 for(let y=ct;y<cb;y++){
  const start=((y-t)*tw+cl-l)*3;bytes.set(out.subarray(start,start+(cr-cl)*3),row(y+oy)+(cl+ox)*3);
 }
}
