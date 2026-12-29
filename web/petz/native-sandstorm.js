import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createSandstormTumbleweeds} from './native-sandstorm-tumbleweeds.js';
import {sandstormWeatherShader,shadeSandstormPixelsBgr} from './native-sandstorm-drawing.js';

export const SANDSTORM_PARTICLES=640;
export const SANDSTORM_GUSTS=16;
export const SANDSTORM_PIXEL_BUDGET=1920*1080+SANDSTORM_PARTICLES*240*5;
const rect=()=>({field0:0,field4:0,field8:0,fieldc:0});
const copy=(to,from)=>{to.field0=from.field0;to.field4=from.field4;to.field8=from.field8;to.fieldc=from.fieldc;};
const sameRect=(a,b)=>a.field0===b.field0&&a.field4===b.field4&&a.field8===b.field8&&a.fieldc===b.fieldc;
export const supportsNativeSandstorm=area=>nativeSceneOfAreaTable(area?.field0)==='wildWest';

// Port weather: a drifting airborne sand veil with broad wind-stretched gusts, multi-scale blowing sand particles
// (grains, streaks and ribbons) and rolling tumbleweeds (native-sandstorm-tumbleweeds.js), updated at the native 20 Hz
// tick rate. The veil and sand particles shade as a front layer above room fixtures, tumbleweeds, toys and pets.
export function createNativeSandstorm(world,{surface,tumbleweeds={}}){
 // Interleave ribbons (2), streaks (1) and fine grains (0) so any viewport-scaled prefix keeps the same mix.
 const particles=Array.from({length:SANDSTORM_PARTICLES},(_,i)=>({
  kind:i%7===0?2:(i&1)===0?1:0,
  x:0,y:0,speed:0,length:0,height:0,slant:0,alpha:0,tone:0,dark:false,bounds:rect(),
 }));
 const gusts=Array.from({length:SANDSTORM_GUSTS},()=>({gust:true,x:0,y:0,speed:0,length:0,height:0,alpha:0,bounds:rect()}));
 const dust=[...gusts,...particles],previousRoom=rect(),shaderCache={};
 let area=null,lastTick=null,due=null,stop=null,active=false,night=false,direction=1,elapsed=0,remaining=null;
 let hasPreviousRoom=false,wasFrontActive=false,prevHandle=null,prevWidth=0,prevHeight=0,disposed=false,seed=1;
 const sample=()=>((world.nextRandom()>>2)&8191)/8192;
 const random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296;};
 const weeds=createSandstormTumbleweeds(world,{surface,random,...tumbleweeds});
 function bounds(){
  const s=world.getShlGlobals(),r=s.field2ac;
  return typeof r==='number'
   ?{field0:r,field4:s.field2b0,field8:s.field2b4,fieldc:s.field2b8}
   :{field0:r.field0??r.left,field4:r.field4??r.top,field8:r.field8??r.right,fieldc:r.fieldc??r.bottom};
 }
 // Cover the whole room height while weighting blowing sand slightly toward the horizon and ground.
 const pickY=()=>1-Math.pow(random(),1.2);
 function start(r){
  const width=Math.max(0,r.field8-r.field0),span=Math.max(0,width-96);
  seed=(sample()*0xffffffff)>>>0||1;direction=random()<.5?-1:1;active=true;elapsed=0;remaining=null;
  for(const p of particles){
   p.y=pickY();p.tone=random();
   if(p.kind===2){
    p.length=100+Math.floor(random()*141);p.height=3+Math.floor(random()*3);p.slant=1+Math.floor(random()*3);
    p.speed=28+random()*28;p.alpha=.34+random()*.24;p.dark=random()<.2;
   }else if(p.kind===1){
    p.length=26+Math.floor(random()*75);p.height=1+(random()<.68?1:0)+(random()<.22?1:0);
    p.slant=p.length>44?1+(random()<.4?1:0):(random()<.35?1:0);
    p.speed=22+random()*28;p.alpha=.58+random()*.34;p.dark=random()<.32;
   }else{
    p.length=4+Math.floor(random()*15);p.height=1+(random()<.58?1:0);p.slant=0;
    p.speed=18+random()*28;p.alpha=.68+random()*.28;p.dark=random()<.38;
   }
   p.x=span>0?-p.length*.35+random()*span:-random()*160;
  }
  for(let i=0;i<gusts.length;i++){
   const p=gusts[i];
   p.y=Math.min(.999,Math.max(0,(i+random())/gusts.length));
   p.speed=14+random()*20;p.length=560+Math.floor(random()*481);p.height=150+Math.floor(random()*131);
   p.alpha=.17+random()*.13;
   p.x=span>0?-p.length*.4+random()*(span+p.length*.3):-random()*240;
  }
  weeds.start();
 }
 function reset(){
  active=false;area=null;lastTick=null;due=null;stop=null;elapsed=0;remaining=null;
  shaderCache.unshaded=null;prevHandle=null;prevWidth=prevHeight=0;weeds.clear();
 }
 function update(current){
  if(disposed)return;
  if(!supportsNativeSandstorm(current)){reset();return;}
  const shell=world.getShlGlobals(),tick=shell.field368|0;
  if(current!==area){reset();area=current;}
  if(tick===lastTick)return;
  lastTick=tick;
  if(!(world.nativeSceneOptions?.weatherEnabled?.(current)??(shell.field4f8&255))){active=false;due=stop=null;remaining=null;weeds.clear();return;}
  const mode=world.nativeRoomWeatherMode?.(current.field9b8);
  if(mode!=null&&mode!=='sandstorm'){active=false;due=stop=null;remaining=null;weeds.clear();return;}
  const r=bounds();
  if(mode==='sandstorm'){if(!active)start(r);stop=null;remaining=null;}
  else{
   // Natural weather gets a 25% chance every one to three minutes. Storms
   // last 20–40 seconds, then wait for another independent weather check.
   if(due===null)due=tick+1200+Math.floor(sample()*2400);
   if(active&&stop!==null&&tick>=stop){active=false;stop=null;remaining=null;}
   if(!active&&tick>=due){due=tick+1200+Math.floor(sample()*2400);if(sample()<.25){start(r);stop=tick+400+Math.floor(sample()*400);}}
   // Returning from forced weather resumes a bounded natural storm.
   if(active&&stop===null)stop=tick+400+Math.floor(sample()*400);
   remaining=active&&stop!==null?Math.max(1,stop-tick):null;
  }
  // Tumbleweeds already in the room roll out after the storm ends.
  if(!active&&!weeds.count)return;
  night=Boolean(world.wideRoomNight?.()||(current?.field6a4&1));
  if(active)elapsed++;
  const width=r.field8-r.field0,height=r.fieldc-r.field4;
  if(width<=0||height<=0)return;
  const gust=.85+.15*Math.sin(elapsed/16);
  if(active)for(const p of dust){
   p.x+=p.speed*gust;
   if(p.x>width+p.length){p.x=-p.length-random()*140;if(!p.gust)p.y=pickY();}
   const x=direction>0?r.field0+p.x:r.field8-p.x-p.length,spanH=p.height+(p.slant||0);
   const baseY=p.gust?r.field4+p.y*(height+p.height*.5)-p.height*.25:r.field4+p.y*Math.max(1,height-spanH);
   const y=baseY+Math.sin(elapsed/12+p.speed)*3;
   p.bounds.field0=Math.floor(x);p.bounds.field4=Math.floor(y);p.bounds.field8=p.bounds.field0+p.length;p.bounds.fieldc=p.bounds.field4+spanH;
  }
  weeds.step(current,r,direction,gust,active);
 }
 function dirty(add){
  if(hasPreviousRoom)add(previousRoom);
  if(active){
   const current=bounds();
   if(!hasPreviousRoom||!sameRect(previousRoom,current))add(current);
  }
  weeds.dirty(add);
 }
 function visibleParticleCount(width,height){
  const ratio=Math.min(1,Math.max(0,(width*height)/(1920*1080)));
  return Math.min(SANDSTORM_PARTICLES,Math.max(96,Math.round(SANDSTORM_PARTICLES*Math.pow(ratio,.55))));
 }
 function particleColor(p){
  if(night){
   if(p.dark)return[28+((p.tone*12)|0),38+((p.tone*14)|0),54+((p.tone*16)|0)];
   return[148+((p.tone*24)|0),186+((p.tone*22)|0),218+((p.tone*18)|0)];
  }
  if(p.dark)return[26+((p.tone*16)|0),58+((p.tone*20)|0),100+((p.tone*24)|0)];
  return[180+((p.tone*26)|0),228+((p.tone*16)|0),250+((p.tone*5)|0)];
 }
 function buildSpec(info,origin,r){
  const minX=Math.max(-origin.x,r.field0),minY=Math.max(-origin.y,r.field4);
  const maxX=Math.min(info.width-origin.x,r.field8),maxY=Math.min(info.height-origin.y,r.fieldc);
  const fade=Math.min(1,elapsed/20,remaining!==null?remaining/20:1);
  const gustPacked=new Float64Array(gusts.length*5);
  for(let i=0;i<gusts.length;i++){
   const g=gusts[i],b=g.bounds,o=i*5;
   gustPacked[o]=b.field0;gustPacked[o+1]=b.field4;gustPacked[o+2]=g.length;gustPacked[o+3]=g.height;gustPacked[o+4]=g.alpha;
  }
  const count=visibleParticleCount(r.field8-r.field0,r.fieldc-r.field4),nightScale=night?.86:1;
  let visible=0;
  for(let i=0;i<count;i++){
   const b=particles[i].bounds;
   if(b.field8>minX&&b.field0<maxX&&b.fieldc>minY&&b.field4<maxY)visible++;
  }
  const particleGeom=new Int32Array(visible*8),particleAlpha=new Float64Array(visible);
  for(let i=0,w=0;i<count;i++){
   const p=particles[i],b=p.bounds;
   if(b.field8<=minX||b.field0>=maxX||b.fieldc<=minY||b.field4>=maxY)continue;
   const [bCol,gCol,rCol]=particleColor(p),o=w*8;
   particleGeom[o]=b.field0;particleGeom[o+1]=b.field4;particleGeom[o+2]=p.length;particleGeom[o+3]=p.height;
   particleGeom[o+4]=p.slant;particleGeom[o+5]=bCol;particleGeom[o+6]=gCol;particleGeom[o+7]=rCol;
   particleAlpha[w++]=p.alpha*fade*nightScale;
  }
  return{
   mode:'sandstorm',night:Boolean(night),fade,elapsed,direction,
   roomTop:r.field4,roomHeight:Math.max(1,r.fieldc-r.field4),
   minX,minY,maxX,maxY,gusts:gustPacked,particleGeom,particleAlpha,
  };
 }
 // Direct draw helper retained for standalone 24-bit surface component tests.
 function draw(destination){
  hasPreviousRoom=false;if(!active)return;
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle),origin=surface.bitmapOriginForSurface(destination);
  if(info.bitsPerPixel!==24)throw Error('Sandstorm requires the native 24-bit composition surface.');
  const pixels=surface.bitmapPixels(handle),r=bounds();
  copy(previousRoom,r);hasPreviousRoom=true;
  const spec=buildSpec(info,origin,r);
  shadeSandstormPixelsBgr(pixels,info,origin,spec.minX,spec.minY,spec.maxX,spec.maxY,spec);
 }
 // Front-layer shader invoked by frame publication after room fixtures, tumbleweeds, toys, pets and Case controls.
 function frontShader(destination,repaint,roomBounds=null){
  const live=!world.nativeAssetTrial&&active;
  if(!live&&!wasFrontActive){
   if(shaderCache.unshaded){shaderCache.unshaded=null;world.nativeFrameMotion?.weather?.(destination,null);}
   hasPreviousRoom=false;
   return null;
  }
  if(!live){
   wasFrontActive=false;hasPreviousRoom=false;
   prevHandle=null;prevWidth=prevHeight=0;shaderCache.unshaded=null;
   repaint?.();
   world.nativeFrameMotion?.weather?.(destination,null);
   return null;
  }
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle),origin=surface.bitmapOriginForSurface(destination);
  const needUnshaded=Boolean(world.nativeFrameMotion?.beforeClip&&!shaderCache.unshaded?.valid);
  const surfaceChanged=handle!==prevHandle||info.width!==prevWidth||info.height!==prevHeight;
  let fullRepaint=false;
  if(!wasFrontActive||needUnshaded||surfaceChanged){repaint?.();fullRepaint=true;}
  wasFrontActive=true;prevHandle=handle;prevWidth=info.width;prevHeight=info.height;
  const r=roomBounds??bounds();
  const shader=sandstormWeatherShader(surface,destination,buildSpec(info,origin,r),shaderCache,fullRepaint);
  copy(previousRoom,r);hasPreviousRoom=true;
  return shader;
 }
 // The tumbleweeds are drawn among the actors (native-world-frame-publication.js), before the front sandstorm shader.
 const beginDraw=destination=>weeds.beginDraw(destination,bounds());
 const dustBounds=()=>active?dust.map(p=>({...p.bounds})):[];
 return{
  update,dirty,draw,frontShader,beginDraw,dustBounds,reset,
  isActiveFor:controller=>active&&area?.field9b8===controller,
  dispose(){reset();weeds.dispose();hasPreviousRoom=false;wasFrontActive=false;disposed=true;},
  get active(){return active;},get direction(){return direction;},
  get particleCount(){return active?particles.length:0;},get gustCount(){return active?gusts.length:0;},
  get tumbleweeds(){return weeds.weeds;},
 };
}
