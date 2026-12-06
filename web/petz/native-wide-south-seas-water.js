import {WIDE_ROOM_WIDTH,WIDE_ROOM_HEIGHT} from './wide-room-geometry.js';

const TOP=560,HEIGHT=WIDE_ROOM_HEIGHT-TOP,PERIOD=160,ADVANCE=48,TRAVEL=72;
const smooth=t=>t*t*(3-2*t);

// Two top-down RGBA pages hold moving water and stationary foreground details.
// Move its shoreline first, then remap the water's depth toward the fixed bottom.
// This keeps the wash attached to the sea instead of translating a rectangular
// sheet and exposing its lower edge. Its retreat stops at the original shoreline,
// so only existing dry beach is revealed. No new texture pixels are synthesized.
export function createWideSouthSeasWater(out,stride,rgba){
 const pageBytes=WIDE_ROOM_WIDTH*HEIGHT*4;
 if(rgba.length!==pageBytes*2||stride<WIDE_ROOM_WIDTH*3||out.length<stride*WIDE_ROOM_HEIGHT)
  throw Error('South Seas water requires a complete foreground sheet and room surface.');
 const base=out.slice(0,stride*HEIGHT),shore=new Uint16Array(WIDE_ROOM_WIDTH),phaseOffset=new Float32Array(WIDE_ROOM_WIDTH);
 const edges=new Float64Array(WIDE_ROOM_WIDTH),depths=new Float64Array(WIDE_ROOM_WIDTH);
 for(let x=0;x<WIDE_ROOM_WIDTH;x++){
  let y=0;
  while(y<HEIGHT&&rgba[(y*WIDE_ROOM_WIDTH+x)*4+3]===0)y++;
  shore[x]=y;
  // A short delay along the shore keeps the entire curved edge from turning at once.
  phaseOffset[x]=8*Math.sin(x*Math.PI/WIDE_ROOM_WIDTH);
 }
 // Sparse stone pixels stay in room coordinates while water moves beneath them.
 const stationary=[];
 for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDE_ROOM_WIDTH;){
  while(x<WIDE_ROOM_WIDTH&&rgba[pageBytes+(y*WIDE_ROOM_WIDTH+x)*4+3]===0)x++;
  const start=x;
  while(x<WIDE_ROOM_WIDTH&&rgba[pageBytes+(y*WIDE_ROOM_WIDTH+x)*4+3]!==0)x++;
  if(x>start)stationary.push(pageBytes+(y*WIDE_ROOM_WIDTH+start)*4,(HEIGHT-1-y)*stride+start*3,x-start);
 }
 let previous=null;
 return {update(tick){
  tick=Math.trunc(tick);
  if(tick===previous)return false;
  previous=tick;out.set(base);
  for(let x=0;x<WIDE_ROOM_WIDTH;x++){
   const first=shore[x];if(first>=HEIGHT){edges[x]=HEIGHT;continue;}
   const phase=((tick+phaseOffset[x])%PERIOD+PERIOD)%PERIOD;
   const surge=phase<ADVANCE?smooth(phase/ADVANCE):1-smooth((phase-ADVANCE)/(PERIOD-ADVANCE));
   edges[x]=Math.max(0,first-TRAVEL*surge);
   depths[x]=(HEIGHT-1-first)/(HEIGHT-1-edges[x]||1);
  }
  for(let y=0;y<HEIGHT;y++)for(let x=0;x<WIDE_ROOM_WIDTH;x++){
    if(y<edges[x])continue;
    const sy=Math.min(HEIGHT-1,shore[x]+(y-edges[x])*depths[x]),row=Math.floor(sy),mix=sy-row;
    const from=(row*WIDE_ROOM_WIDTH+x)*4,next=(Math.min(row+1,HEIGHT-1)*WIDE_ROOM_WIDTH+x)*4;
    const alpha=rgba[from+3]+(rgba[next+3]-rgba[from+3])*mix;
    if(alpha<=0)continue;
    const at=(HEIGHT-1-y)*stride+x*3;
    for(let channel=0;channel<3;channel++){
     const c=2-channel,color=rgba[from+c]+(rgba[next+c]-rgba[from+c])*mix;
     out[at+channel]=Math.round((color*alpha+base[at+channel]*(255-alpha))/255);
    }
  }
  for(let span=0;span<stationary.length;span+=3){
   let from=stationary[span],at=stationary[span+1];
   const end=from+stationary[span+2]*4;
   for(;from<end;from+=4,at+=3){
    const alpha=rgba[from+3];
    for(let channel=0;channel<3;channel++)
     out[at+channel]=Math.round((rgba[from+2-channel]*alpha+out[at+channel]*(255-alpha))/255);
   }
  }
  return true;
 }};
}
