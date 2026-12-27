import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createSandstormTumbleweeds} from './native-sandstorm-tumbleweeds.js';

export const SANDSTORM_PARTICLES=96;
export const SANDSTORM_GUSTS=10;
export const SANDSTORM_PIXEL_BUDGET=SANDSTORM_PARTICLES*44*3+SANDSTORM_GUSTS*240*90;
const rect=()=>({field0:0,field4:0,field8:0,fieldc:0});
const copy=(to,from)=>{to.field0=from.field0;to.field4=from.field4;to.field8=from.field8;to.fieldc=from.fieldc;};
export const supportsNativeSandstorm=area=>nativeSceneOfAreaTable(area?.field0)==='wildWest';

// Port weather: a fixed dust pool and a few tumbleweeds (native-sandstorm-tumbleweeds.js), updated at the native
// 20 Hz tick rate. No pet actors, textures or full-screen buffers are allocated for the storm.
export function createNativeSandstorm(world,{surface,tumbleweeds={}}){
 const particles=Array.from({length:SANDSTORM_PARTICLES},()=>({x:0,y:0,speed:0,length:0,height:0,alpha:0,bounds:rect()}));
 const gusts=Array.from({length:SANDSTORM_GUSTS},()=>({gust:true,x:0,y:0,speed:0,length:0,height:0,alpha:0,bounds:rect()}));
 const dust=[...gusts,...particles],previous=Array.from({length:dust.length},rect);
 let area=null,lastTick=null,due=null,stop=null,active=false,direction=1,elapsed=0,previousCount=0,disposed=false,seed=1;
 const sample=()=>((world.nextRandom()>>2)&8191)/8192;
 const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
 const weeds=createSandstormTumbleweeds(world,{surface,random,...tumbleweeds});
 function bounds(){const s=world.getShlGlobals(),r=s.field2ac;return typeof r==='number'?{field0:r,field4:s.field2b0,field8:s.field2b4,fieldc:s.field2b8}:{field0:r.field0??r.left,field4:r.field4??r.top,field8:r.field8??r.right,fieldc:r.fieldc??r.bottom};}
 function start(){
  seed=(sample()*0xffffffff)>>>0||1;direction=random()<.5?-1:1;active=true;elapsed=0;
  for(const p of particles){p.x=-random()*700;p.y=random();p.speed=12+random()*20;p.length=10+Math.floor(random()*35);p.height=1+Math.floor(random()*3);p.alpha=.16+random()*.22;}
  for(const p of gusts){p.x=-random()*700;p.y=random();p.speed=8+random()*14;p.length=220+Math.floor(random()*21);p.height=80+Math.floor(random()*11);p.alpha=.16+random()*.12;}
  weeds.start();
 }
 function reset(){active=false;area=null;lastTick=null;due=null;stop=null;elapsed=0;weeds.clear();}
 function update(current){
  if(disposed)return;
  if(!supportsNativeSandstorm(current)){reset();return;}
  const shell=world.getShlGlobals(),tick=shell.field368|0;
  if(current!==area){reset();area=current;}
  if(tick===lastTick)return;
  lastTick=tick;
  if(!(world.nativeSceneOptions?.weatherEnabled?.(current)??(shell.field4f8&255))){active=false;due=stop=null;weeds.clear();return;}
  const mode=world.nativeRoomWeatherMode?.(current.field9b8);
  if(mode!=null&&mode!=='sandstorm'){active=false;due=stop=null;weeds.clear();return;}
  if(mode==='sandstorm'){if(!active)start();stop=null;}
  else{
   // Natural weather gets a 25% chance every one to three minutes. Storms
   // last 20–40 seconds, then wait for another independent weather check.
   if(due===null)due=tick+1200+Math.floor(sample()*2400);
   if(active&&stop!==null&&tick>=stop){active=false;stop=null;}
   if(!active&&tick>=due){due=tick+1200+Math.floor(sample()*2400);if(sample()<.25){start();stop=tick+400+Math.floor(sample()*400);}}
   // Returning from forced weather resumes a bounded natural storm.
   if(active&&stop===null)stop=tick+400+Math.floor(sample()*400);
  }
  // Tumbleweeds already in the room roll out after the storm ends.
  if(!active&&!weeds.count)return;
  if(active)elapsed++;
  const r=bounds(),width=r.field8-r.field0,height=r.fieldc-r.field4;
  if(width<=0||height<=0)return;
  const gust=.85+.15*Math.sin(elapsed/16);
  if(active)for(const p of dust){
   p.x+=p.speed*gust;
   if(p.x>width+p.length){p.x=-p.length-random()*160;p.y=random();}
   const x=direction>0?r.field0+p.x:r.field8-p.x-p.length,y=r.field4+p.y*height+Math.sin(elapsed/12+p.speed)*3;
   p.bounds.field0=Math.floor(x);p.bounds.field4=Math.floor(y);p.bounds.field8=p.bounds.field0+p.length;p.bounds.fieldc=p.bounds.field4+p.height;
  }
  weeds.step(current,r,direction,gust,active);
 }
 function dirty(add){for(let i=0;i<previousCount;i++)add(previous[i]);if(active)for(const p of dust)add(p.bounds);weeds.dirty(add);}
 function draw(destination){
  previousCount=0;if(!active)return;
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle),origin=surface.bitmapOriginForSurface(destination);
  if(info.bitsPerPixel!==24)throw Error('Sandstorm requires the native 24-bit composition surface.');
  const pixels=surface.bitmapPixels(handle),r=bounds(),fade=Math.min(1,elapsed/20);
  const nx2Scratch=new Float64Array(256),taperScratch=new Float64Array(256);
  for(const p of dust){
   const b=p.bounds;copy(previous[previousCount++],b);
   const left=Math.max(b.field0,r.field0,-origin.x),right=Math.min(b.field8,r.field8,info.width-origin.x);
   const top=Math.max(b.field4,r.field4,-origin.y),bottom=Math.min(b.fieldc,r.fieldc,info.height-origin.y);
   if(left>=right||top>=bottom)continue;
   const spanW=right-left,baseAlpha=p.alpha*fade;
   if(p.gust){
    const invLen=2/p.length,invH=2/p.height;
    const nx2=spanW<=nx2Scratch.length?nx2Scratch:new Float64Array(spanW);
    for(let i=0;i<spanW;i++){const nx=(left+i+.5-b.field0)*invLen-1;nx2[i]=nx*nx;}
    for(let y=top;y<bottom;y++){
     const ny=(y+.5-b.field4)*invH-1,rem=1-ny*ny;
     if(rem<=0)continue;
     const by=y+origin.y;
     let offset=(info.topDown?by:info.height-1-by)*info.stride+(left+origin.x)*3;
     for(let i=0;i<spanW;i++,offset+=3){
      const inside=rem-nx2[i];
      if(inside<=0)continue;
      const alpha=baseAlpha*(inside*inside),keep=1-alpha;
      pixels[offset]=Math.round(pixels[offset]*keep+108*alpha);
      pixels[offset+1]=Math.round(pixels[offset+1]*keep+168*alpha);
      pixels[offset+2]=Math.round(pixels[offset+2]*keep+202*alpha);
     }
    }
   }else{
    const denom=Math.max(1,p.length/2);
    const alphas=spanW<=taperScratch.length?taperScratch:new Float64Array(spanW);
    for(let i=0;i<spanW;i++){
     const x=left+i;
     alphas[i]=baseAlpha*(Math.min(x-b.field0+1,b.field8-x)/denom);
    }
    for(let y=top;y<bottom;y++){
     const by=y+origin.y;
     let offset=(info.topDown?by:info.height-1-by)*info.stride+(left+origin.x)*3;
     for(let i=0;i<spanW;i++,offset+=3){
      const alpha=alphas[i],keep=1-alpha;
      pixels[offset]=Math.round(pixels[offset]*keep+108*alpha);
      pixels[offset+1]=Math.round(pixels[offset+1]*keep+168*alpha);
      pixels[offset+2]=Math.round(pixels[offset+2]*keep+202*alpha);
     }
    }
   }
  }
 }
 // The tumbleweeds are drawn among the actors (native-world-frame-publication.js), after the dust.
 const beginDraw=destination=>weeds.beginDraw(destination,bounds());
 return{update,dirty,draw,beginDraw,reset,isActiveFor:controller=>active&&area?.field9b8===controller,dispose(){reset();weeds.dispose();previousCount=0;disposed=true;},get active(){return active;},get direction(){return direction;},get particleCount(){return active?particles.length:0;},get gustCount(){return active?gusts.length:0;},get tumbleweeds(){return weeds.weeds;}};
}
