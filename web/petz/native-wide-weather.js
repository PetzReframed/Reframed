import {CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT,WIDE_ROOM_WIDTH,WIDE_ROOM_HEIGHT,WIDE_ROOM_WING} from './wide-room-geometry.js';

// Only particles from an outdoor maker's native pool are registered. Indoor weather
// uses its window fixture. Keep its actors, random stream and draw order independent.
const pool=new WeakMap();
const ratio=WIDE_ROOM_WIDTH*WIDE_ROOM_HEIGHT/(CLASSIC_ROOM_WIDTH*CLASSIC_ROOM_HEIGHT);
export function registerOutdoorWeatherParticle(actor,index,width,height,backing){
 if(!(width>0&&height>0))return;
 // The extra 1.637 draws per native trajectory preserve particles per square pixel.
 // Distribute the fractional draw across each pool, varying the spacing by particle.
 const third=(index*97%256)/256<ratio-2;
 const field={actor,width,height,wide:false,offsets:third?
  [500+index*43%340,1060+index*67%390]:[760+index*53%400]};
 pool.set(actor,field);
 if(backing)pool.set(backing,field);
}
export const outdoorWeatherField=actor=>pool.get(actor);

export function fitOutdoorWeatherParticle(actor,world){
 const p=pool.get(actor);
 if(!p)return false;
 const wide=world.wideRoomActive()===true;
 if(p.wide!==wide){
  const s=actor.execution,oldLeft=p.wide?-WIDE_ROOM_WING:0,newLeft=wide?-WIDE_ROOM_WING:0;
  const width=wide?WIDE_ROOM_WIDTH:p.width,height=wide?WIDE_ROOM_HEIGHT:p.height;
  s.field3c6c=newLeft+Math.floor((s.field3c6c-oldLeft)*width/s.field3c64);
  s.field3c70=Math.floor(s.field3c70*height/s.field3c68);
  s.field3c64=width;s.field3c68=height;p.wide=wide;
 }
 return wide;
}

// Reuse precisely the same translations for damage, restoration and sprite draws.
// Wrapping the copies horizontally lets them follow the same falling speed all
// the way to the bottom. A sprite straddling an edge contributes on both sides.
export function forWideWeatherCopies(actor,rect,visit){
 const p=pool.get(actor);
 if(!p?.wide)return;
 const l=rect.field0,t=rect.field4,r=rect.field8,b=rect.fieldc;
 const left=-WIDE_ROOM_WING,right=WIDE_ROOM_WIDTH-WIDE_ROOM_WING;
 if(r<=l||b<=t||b<=0||t>=WIDE_ROOM_HEIGHT)return;
 for(const distance of p.offsets){
  const wrapped=distance-Math.floor((l+distance-left)/WIDE_ROOM_WIDTH)*WIDE_ROOM_WIDTH;
  visit(wrapped);
  if(r+wrapped>right)visit(wrapped-WIDE_ROOM_WIDTH);
 }
}
