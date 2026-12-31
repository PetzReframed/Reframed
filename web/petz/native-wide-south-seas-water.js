import {WIDE_ROOM_WIDTH as WIDTH,WIDE_ROOM_HEIGHT as HEIGHT,WIDE_ROOM_WING as WING} from './wide-room-geometry.js';

const TOP=560,SOURCE_WIDTH=1024,SOURCE_TOP=624,SOURCE_HEIGHT=144,DEPTH=436;
const FRAMES=31,TICKS_PER_FRAME=1;
const SHORE_X=[0,128,256,448,640,832,1024,1216,1472,1664,1919];
const SHORE_Y=[644,644,646,652,666,692,718,745,785,812,844];
const TINTS={day:[1,1,1],night:[0.88,0.82,0.74],rain:[0.94,0.91,0.87]}; // BGR
const bytes=value=>value instanceof Uint8Array||value instanceof Uint8ClampedArray;
const fail=()=>{throw Error('South Seas water requires the complete native Beach wave sprite.');};

// Match Beach::RealGoToArea 10002cd0 and RunUpdate 10002810. Only simulation
// updates draw random values. Rendering, contacts and relighting read the phase.
export function createWideSouthSeasWaveClock(){
 let due=null,start=null;
 return {update(tick,nextRandom,disabled=false){
  if(disabled){due=start=null;return false;}
  if(due===null)due=tick+20*(5+(nextRandom()>>2)%10);
  if(tick%20!==0||tick<=due)return false;
  start=tick;
  const short=(nextRandom()>>2)%100<25,offset=(nextRandom()>>2)%20;
  due=tick+20*((short?10:20)+offset);
  return true;
 },phase(tick){return start===null?FRAMES:Math.max(0,tick-start);}};
}

// Stock Beach's PropA uses RGB runs with zero, third, two-thirds and full
// coverage. Validate every run before replacing any installed background.
function readFrame(source,frame,pixels=null,tint=null){
 let read=frame.start+4,pixel=0;
 while(read<frame.end){
  const control=source[read++],count=(control&63)||64,coverage=control>>>6;
  if(pixel+count>frame.width*frame.height||read+(coverage?count*3:0)>frame.end)fail();
  if(coverage){
   if(pixels)for(let i=0;i<count;i++){
    const at=(pixel+i)*4,from=read+i*3;
    const foam=Math.max(0,Math.min(1,(Math.min(source[from],source[from+1],source[from+2])-145)/85));
    for(let channel=0;channel<3;channel++)pixels[at+channel]=Math.round(source[from+channel]*tint[channel]);
    pixels[at+3]=Math.round(coverage*85*(0.55+0.37*foam));
   }
   read+=count*3;
  }
  pixel+=count;
 }
 if(pixel!==frame.width*frame.height)fail();
}

export function validateWideSouthSeasWave(source){
 if(!bytes(source)||source.length<32)fail();
 const view=new DataView(source.buffer,source.byteOffset,source.byteLength);
 if(view.getUint32(0,true)!==1)fail();
 let at=8+view.getUint32(4,true);
 if(at+7>source.length||source[at]!==5||String.fromCharCode(...source.subarray(at+1,at+6))!=='PropA'||source[at+6]!==0)fail();
 at+=7;
 if(at+8+FRAMES*24+4>source.length||view.getInt32(at,true)!==32||view.getUint32(at+4,true)!==FRAMES)fail();
 const table=at+8,payload=table+FRAMES*24+4,size=view.getUint32(payload-4,true),frames=[];
 if(payload+size>source.length)fail();
 for(let i=0;i<FRAMES;i++){
  const record=table+i*24,frame={left:view.getInt16(record,true),top:view.getInt16(record+2,true),
   width:view.getUint16(record+10,true),height:view.getUint16(record+8,true),mode:view.getUint32(record+20,true)};
  if(frame.mode===5){if(frame.width||frame.height)fail();frames.push(frame);continue;}
  if(frame.mode!==3||!frame.width||!frame.height||frame.left<0||frame.left+frame.width>SOURCE_WIDTH||
   frame.top<SOURCE_TOP||frame.top+frame.height>SOURCE_TOP+SOURCE_HEIGHT)fail();
  frame.start=payload+view.getUint32(record+12,true);
  if(frame.start+4>payload+size)fail();
  frame.end=frame.start+view.getUint32(frame.start,true);
  if(frame.end<frame.start+4||frame.end>payload+size)fail();
  readFrame(source,frame);frames.push(frame);
 }
 return frames;
}

export function createWideSouthSeasWater(out,stride,source,lighting='day'){
 const frames=validateWideSouthSeasWave(source),tint=TINTS[lighting];
 if(!tint||!bytes(out)||!Number.isInteger(stride)||stride<WIDTH*3||out.length<stride*HEIGHT)
  throw Error('South Seas water requires a complete room surface and lighting state.');
 const base=out.slice(0,stride*(HEIGHT-TOP)),shore=new Float64Array(WIDTH),columns=new Uint16Array(WIDTH);
 const ratio=SOURCE_HEIGHT/DEPTH,cache=new Map();let segment=0;
 for(let x=0;x<WIDTH;x++){
  while(segment<SHORE_X.length-2&&x>SHORE_X[segment+1])segment++;
  const fraction=(x-SHORE_X[segment])/(SHORE_X[segment+1]-SHORE_X[segment]);
  shore[x]=SHORE_Y[segment]+fraction*(SHORE_Y[segment+1]-SHORE_Y[segment]);
  columns[x]=Math.floor((x+0.5)*SOURCE_WIDTH/WIDTH);
 }
 function decode(index){
  if(cache.has(index))return cache.get(index);
  const frame=frames[index];if(frame.mode===5)return null;
  const pixels=new Uint8Array(frame.width*frame.height*4),prefix=new Uint16Array(frame.width*(frame.height+1));
  readFrame(source,frame,pixels,tint);
  for(let x=0;x<frame.width;x++)for(let y=0;y<frame.height;y++){
   const at=x*(frame.height+1)+y;
   prefix[at+1]=prefix[at]+Number(pixels[(y*frame.width+x)*4+3]!==0);
  }
  const decoded={...frame,pixels,prefix};cache.set(index,decoded);return decoded;
 }
 let selectedTick=null,selected=null,drawn=null;
 function select(tick){
  // Presentation may sample between updates. Contact queries retain the
  // simulation's integer tick without changing the last painted phase.
  if(tick===selectedTick)return selected;
  selectedTick=tick;
  const phase=Math.max(0,tick),frame=phase<FRAMES*TICKS_PER_FRAME?Math.floor(phase/TICKS_PER_FRAME):FRAMES-1;
  const blend=phase<FRAMES*TICKS_PER_FRAME?(phase%TICKS_PER_FRAME)/TICKS_PER_FRAME:0,next=Math.min(frame+1,FRAMES-1);
  for(const key of cache.keys())if(key!==frame&&key!==next)cache.delete(key);
  const a=decode(frame),b=blend?decode(next):null;
  selected={a,b,blend,signature:a||b?`${frame}:${blend}`:'dry',geometry:undefined};return selected;
 }
 function offset(frame,x,y){
  if(!frame)return -1;
  const column=columns[x]-frame.left,row=Math.floor(SOURCE_TOP+(y+0.5-shore[x])*ratio)-frame.top;
  return column<0||column>=frame.width||row<0||row>=frame.height?-1:(row*frame.width+column)*4;
 }
 function coverage(frame,x,first,last){
  if(!frame)return false;
  const column=columns[x]-frame.left;if(column<0||column>=frame.width)return false;
  const low=Math.max(0,Math.floor(SOURCE_TOP+(first+0.5-shore[x])*ratio)-frame.top);
  const high=Math.min(frame.height-1,Math.floor(SOURCE_TOP+(last-0.5-shore[x])*ratio)-frame.top);
  if(high<low)return false;
  const at=column*(frame.height+1);
  return frame.prefix[at+high+1]>frame.prefix[at+low];
 }
 function columnRange(frame,x){
  if(!frame)return null;
  const column=columns[x]-frame.left;if(column<0||column>=frame.width)return null;
  const at=column*(frame.height+1),prefix=frame.prefix;
  let first=0,last=frame.height-1;
  while(first<=last&&prefix[at+first+1]===prefix[at+first])first++;
  while(last>=first&&prefix[at+last+1]===prefix[at+last])last--;
  if(first>last)return null;
  const top=Math.max(TOP,Math.ceil(shore[x]),Math.ceil(shore[x]+(frame.top+first-SOURCE_TOP)/ratio-0.5));
  const bottom=Math.min(HEIGHT,Math.ceil(shore[x]+(frame.top+last+1-SOURCE_TOP)/ratio-0.5));
  return top<bottom?[top,bottom]:null;
 }
 function geometry(tick){
  const state=select(tick);if(state.geometry!==undefined)return state.geometry;
  if(!state.a&&!state.b)return state.geometry=null;
  let left=WIDTH,right=0,top=HEIGHT,bottom=TOP;const crest=[];
  for(let x=0;x<WIDTH;x++){
   const a=columnRange(state.a,x),b=columnRange(state.b,x);if(!a&&!b)continue;
   const first=Math.min(a?.[0]??HEIGHT,b?.[0]??HEIGHT),last=Math.max(a?.[1]??TOP,b?.[1]??TOP);
   left=Math.min(left,x);right=x+1;top=Math.min(top,first);bottom=Math.max(bottom,last);
   crest.push({x:x-WING,y:first});
  }
  if(left===WIDTH)return state.geometry=null;
  return state.geometry={bounds:{field0:left-WING,field4:top,field8:right-WING,fieldc:bottom},crest,
   intersects(rect){
    const l=Math.max(left,Math.ceil(rect.field0+WING)),r=Math.min(right,Math.ceil(rect.field8+WING));
    const t=Math.max(top,Math.ceil(rect.field4)),b=Math.min(bottom,Math.ceil(rect.fieldc));
    if(t>=b)return false;
    for(let x=l;x<r;x++){
     const first=Math.max(t,Math.ceil(shore[x]));
     if(first<b&&(coverage(state.a,x,first,b)||coverage(state.b,x,first,b)))return true;
    }
    return false;
   }};
 }
 // A paw needs one projected pixel. Reuse the same coverage as pet
 // contact without constructing the entire crest for every step.
 function covers(tick,roomX,y){
  const x=roomX+WING;
  if(x<0||x>=WIDTH||y<shore[x]||y>=HEIGHT)return false;
  const state=select(tick);
  return coverage(state.a,x,y,y+1)||coverage(state.b,x,y,y+1);
 }
 return {geometry,covers,update(tick,beforePaint){
  const state=select(tick);if(state.signature===drawn)return false;
  beforePaint?.();drawn=state.signature;out.set(base);
  if(!state.a&&!state.b)return true;
  // Each native frame retains its original position in the common 1024-pixel
  // canvas. Only the fixed shoreline translation varies across the room.
  for(let y=TOP;y<HEIGHT;y++)for(let x=0;x<WIDTH;x++){
   if(y<shore[x])continue;
   const a=offset(state.a,x,y),b=offset(state.b,x,y);
   const alphaA=a<0?0:state.a.pixels[a+3]*(1-state.blend),alphaB=b<0?0:state.b.pixels[b+3]*state.blend;
   const alpha=alphaA+alphaB;if(!alpha)continue;
   const at=(HEIGHT-1-y)*stride+x*3;
   for(let channel=0;channel<3;channel++)out[at+channel]=Math.round(
    ((alphaA?state.a.pixels[a+channel]*alphaA:0)+(alphaB?state.b.pixels[b+channel]*alphaB:0)+base[at+channel]*(255-alpha))/255);
  }
  return true;
 }};
}
