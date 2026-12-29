import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createSandstormTumbleweeds} from './native-sandstorm-tumbleweeds.js';
import {nativeWasmKernels} from './native-wasm-kernels.js';

export const SANDSTORM_PARTICLES=640;
export const SANDSTORM_GUSTS=16;
export const SANDSTORM_PIXEL_BUDGET=1920*1080+SANDSTORM_PARTICLES*240*5;
const rect=()=>({field0:0,field4:0,field8:0,fieldc:0});
const copy=(to,from)=>{to.field0=from.field0;to.field4=from.field4;to.field8=from.field8;to.fieldc=from.fieldc;};
const sameRect=(a,b)=>a.field0===b.field0&&a.field4===b.field4&&a.field8===b.field8&&a.fieldc===b.fieldc;
const plainByteView=view=>ArrayBuffer.isView(view)&&Object.getPrototypeOf(view)===Uint8Array.prototype&&
 !Object.hasOwn(view,'subarray')&&!Object.hasOwn(view,'set')&&!view.buffer.resizable;
export const supportsNativeSandstorm=area=>nativeSceneOfAreaTable(area?.field0)==='wildWest';

// Port weather: a drifting airborne sand veil with broad wind-stretched gusts, multi-scale blowing sand particles
// (grains, streaks and ribbons) and rolling tumbleweeds (native-sandstorm-tumbleweeds.js), updated at the native 20 Hz
// tick rate. No native actors, filmstrips or persistent full-screen image copies are allocated for the storm.
export function createNativeSandstorm(world,{surface,tumbleweeds={}}){
 // Interleave ribbons (2), streaks (1) and fine grains (0) so any viewport-scaled prefix keeps the same mix.
 const particles=Array.from({length:SANDSTORM_PARTICLES},(_,i)=>({
  kind:i%7===0?2:(i&1)===0?1:0,
  x:0,y:0,speed:0,length:0,height:0,slant:0,alpha:0,tone:0,dark:false,bounds:rect(),
 }));
 const gusts=Array.from({length:SANDSTORM_GUSTS},()=>({gust:true,x:0,y:0,speed:0,length:0,height:0,alpha:0,bounds:rect()}));
 const dust=[...gusts,...particles],previousRoom=rect();
 let area=null,lastTick=null,due=null,stop=null,active=false,night=false,direction=1,elapsed=0,remaining=null;
 let hasPreviousRoom=false,disposed=false,seed=1;
 let gridScratch=new Int32Array(0),colTrig=new Float64Array(0),gustNx2=new Float64Array(128);
 const taperScratch=new Int32Array(320);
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
 function reset(){active=false;area=null;lastTick=null;due=null;stop=null;elapsed=0;remaining=null;weeds.clear();}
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
 function shadeVeil(pixels,info,origin,left,top,right,bottom,r,fade){
  const rows=bottom-top,width=right-left;
  if(width<=0||rows<=0)return;
  const blue=night?86:94,green=night?116:166,red=night?144:222;
  const scale256=fade*(night?.74:1)*256,roomH=Math.max(1,r.fieldc-r.field4);
  const baseGrid=left&~31,cols=((((right-1)&~31)+32-baseGrid)>>5)+1,totalGrid=rows*cols;
  if(gridScratch.length<totalGrid)gridScratch=new Int32Array(totalGrid);
  if(colTrig.length<cols*4)colTrig=new Float64Array(cols*4);
  const wind=-direction*elapsed*18,k1=.072*scale256,k2=.045*scale256;
  for(let c=0;c<cols;c++){
   const gx=baseGrid+(c<<5),a1=(gx+wind)*.0058,a2=(gx+wind*1.45)*.0115,o=c*4;
   colTrig[o]=Math.sin(a1)*k1;colTrig[o+1]=Math.cos(a1)*k1;
   colTrig[o+2]=Math.sin(a2)*k2;colTrig[o+3]=Math.cos(a2)*k2;
  }
  const surge=.92+.08*Math.sin(elapsed/14),waveOffset=k1+k2,invRoomH=1/roomH;
  const dYa=.0085,cosDa=Math.cos(dYa),sinDa=Math.sin(dYa);
  const dYb=-.006,cosDb=Math.cos(dYb),sinDb=Math.sin(dYb);
  let sinA=Math.sin(top*dYa),cosA=Math.cos(top*dYa),sinB=Math.sin(top*dYb),cosB=Math.cos(top*dYb);
  for(let ry=0;ry<rows;ry++){
   let yNorm=(top+ry-r.field4)*invRoomH;
   if(yNorm<0)yNorm=0;else if(yNorm>1)yNorm=1;
   const rowBase=(.52-.27*yNorm)*surge*scale256+waveOffset+.5,rowOff=ry*cols;
   for(let c=0,o=0;c<cols;c++,o+=4){
    gridScratch[rowOff+c]=(rowBase+colTrig[o]*cosA+colTrig[o+1]*sinA+colTrig[o+2]*cosB+colTrig[o+3]*sinB)|0;
   }
   const nextSinA=sinA*cosDa+cosA*sinDa;cosA=cosA*cosDa-sinA*sinDa;sinA=nextSinA;
   const nextSinB=sinB*cosDb+cosB*sinDb;cosB=cosB*cosDb-sinB*sinDb;sinB=nextSinB;
  }
  if(gustNx2.length<cols)gustNx2=new Float64Array(cols);
  for(const g of gusts){
   const b=g.bounds,gy0=Math.max(top,b.field4),gy1=Math.min(bottom,b.fieldc);
   if(gy0>=gy1)continue;
   const c0=Math.max(0,(Math.max(baseGrid,b.field0-31)-baseGrid)>>5);
   const c1=Math.min(cols-1,(Math.min(baseGrid+((cols-1)<<5),b.field8+31)-baseGrid)>>5);
   if(c0>c1)continue;
   const invLen=2/g.length,invH=2/g.height,gA=g.alpha*scale256;
   for(let c=c0;c<=c1;c++){
    const nx=(baseGrid+(c<<5)-b.field0)*invLen-1;
    gustNx2[c]=nx*nx;
   }
   for(let ry=gy0-top,rEnd=gy1-top;ry<rEnd;ry++){
    const ny=(top+ry+.5-b.field4)*invH-1,rem=1-ny*ny;
    if(rem<=0)continue;
    const rowOff=ry*cols;
    for(let c=c0;c<=c1;c++){
     const inside=rem-gustNx2[c];
     if(inside<=0)continue;
     gridScratch[rowOff+c]+=(gA*inside*(1.4-.4*inside)+.5)|0;
    }
   }
  }
  for(let i=0;i<totalGrid;i++){
   const v=gridScratch[i];
   if(v<0)gridScratch[i]=0;else if(v>224)gridScratch[i]=224;
  }
  const pRowStart=y=>(info.topDown?y+origin.y:info.height-1-(y+origin.y))*info.stride;
  const wasm=nativeWasmKernels,rowBytes=width*3;
  if(wasm.ready&&wasm.shadeWeatherFogRect&&width*rows>=64&&plainByteView(pixels)){
   const firstOff=pRowStart(top)+(left+origin.x)*3,lastOff=pRowStart(bottom-1)+(left+origin.x)*3;
   const lowOff=Math.min(firstOff,lastOff),highEnd=Math.max(firstOff,lastOff)+rowBytes,spanBytes=highEnd-lowOff;
   const pixelBytes=rows*rowBytes;
   const contiguous=rowBytes===info.stride&&lowOff>=0&&highEnd<=pixels.length&&spanBytes===pixelBytes;
   const spanInPlace=!contiguous&&lowOff>=0&&highEnd<=pixels.length&&spanBytes<=pixelBytes*4&&spanBytes<=8388608;
   const bufBytes=spanInPlace?spanBytes:pixelBytes,metaAt=(bufBytes+15)&~15,metaWord=metaAt>>2;
   const {u8,i32}=wasm.reserve(metaAt+totalGrid*4+16);
   let relStart=0,pitch=rowBytes;
   if(contiguous||spanInPlace){
    u8.set(pixels.subarray(lowOff,highEnd),0);
    relStart=firstOff-lowOff;
    pitch=info.topDown?info.stride:-info.stride;
   }else{
    for(let rr=0;rr<rows;rr++){
     const src=pRowStart(top+rr)+(left+origin.x)*3;
     u8.set(pixels.subarray(src,src+rowBytes),rr*rowBytes);
    }
   }
   i32.set(gridScratch.subarray(0,totalGrid),metaWord);
   wasm.shadeWeatherFogRect(relStart,0,0,left,right,rows,pitch,metaAt,cols,blue,green,red);
   if(contiguous||spanInPlace){
    pixels.set(u8.subarray(0,bufBytes),lowOff);
   }else{
    for(let rr=0;rr<rows;rr++){
     const dst=pRowStart(top+rr)+(left+origin.x)*3;
     pixels.set(u8.subarray(rr*rowBytes,(rr+1)*rowBytes),dst);
    }
   }
   return;
  }
  for(let ry=0;ry<rows;ry++){
   let idx=pRowStart(top+ry)+(left+origin.x)*3;
   const rowOff=ry*cols;
   for(let x=left;x<right;){
    const grid=x&~31,end=Math.min(grid+32,right),col=(grid-baseGrid)>>5;
    const a=gridScratch[rowOff+col],delta=gridScratch[rowOff+col+1]-a;
    for(;x<end;x++,idx+=3){
     const alpha=a+((delta*(x-grid)+16)>>5),keep=256-alpha;
     pixels[idx]=(pixels[idx]*keep+blue*alpha+128)>>8;
     pixels[idx+1]=(pixels[idx+1]*keep+green*alpha+128)>>8;
     pixels[idx+2]=(pixels[idx+2]*keep+red*alpha+128)>>8;
    }
   }
  }
 }
 function particleColor(p){
  if(night){
   if(p.dark)return[28+((p.tone*12)|0),38+((p.tone*14)|0),54+((p.tone*16)|0)];
   return[148+((p.tone*24)|0),186+((p.tone*22)|0),218+((p.tone*18)|0)];
  }
  if(p.dark)return[26+((p.tone*16)|0),58+((p.tone*20)|0),100+((p.tone*24)|0)];
  return[180+((p.tone*26)|0),228+((p.tone*16)|0),250+((p.tone*5)|0)];
 }
 function blendRowSpan(pixels,info,origin,y,x0,x1,left,alphas,rowW256,bCol,gCol,rCol){
  const by=y+origin.y;
  let offset=(info.topDown?by:info.height-1-by)*info.stride+(x0+origin.x)*3;
  for(let i=x0-left,iEnd=x1-left;i<iEnd;i++,offset+=3){
   const a=(alphas[i]*rowW256)>>8;
   if(a<=0)continue;
   const keep=256-a;
   pixels[offset]=(pixels[offset]*keep+bCol*a+128)>>8;
   pixels[offset+1]=(pixels[offset+1]*keep+gCol*a+128)>>8;
   pixels[offset+2]=(pixels[offset+2]*keep+rCol*a+128)>>8;
  }
 }
 function draw(destination){
  hasPreviousRoom=false;if(!active)return;
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle),origin=surface.bitmapOriginForSurface(destination);
  if(info.bitsPerPixel!==24)throw Error('Sandstorm requires the native 24-bit composition surface.');
  const pixels=surface.bitmapPixels(handle),r=bounds();
  const fade=Math.min(1,elapsed/20,remaining!==null?remaining/20:1);
  copy(previousRoom,r);hasPreviousRoom=true;
  const rLeft=Math.max(r.field0,-origin.x),rRight=Math.min(r.field8,info.width-origin.x);
  const rTop=Math.max(r.field4,-origin.y),rBottom=Math.min(r.fieldc,info.height-origin.y);
  if(rLeft>=rRight||rTop>=rBottom)return;
  shadeVeil(pixels,info,origin,rLeft,rTop,rRight,rBottom,r,fade);
  const count=visibleParticleCount(r.field8-r.field0,r.fieldc-r.field4),nightScale=night?.86:1;
  for(let idx=0;idx<count;idx++){
   const p=particles[idx],b=p.bounds;
   const left=Math.max(b.field0,rLeft),right=Math.min(b.field8,rRight);
   if(left>=right||b.fieldc<=rTop||b.field4>=rBottom)continue;
   const spanW=right-left,baseA=p.alpha*fade*nightScale;
   const [bCol,gCol,rCol]=particleColor(p);
   const denom=Math.max(1,p.length*.34);
   const alphas=spanW<=taperScratch.length?taperScratch:new Int32Array(spanW);
   for(let i=0;i<spanW;i++){
    const x=left+i;
    const taper=p.length<=4?1:Math.min(1,Math.min(x-b.field0+1,b.field8-x)/denom);
    alphas[i]=(baseA*taper*256+.5)|0;
   }
   const slant=p.slant,len=Math.max(1,p.length);
   const feather=p.height>=3,midRow=(p.height-1)*.5,invMid=feather?.55/Math.max(1,midRow):0;
   for(let row=0;row<p.height;row++){
    const rowW256=feather?((1-Math.abs(row-midRow)*invMid)*256+.5)|0:256;
    if(!slant){
     const y=b.field4+row;
     if(y>=rTop&&y<rBottom)blendRowSpan(pixels,info,origin,y,left,right,left,alphas,rowW256,bCol,gCol,rCol);
     continue;
    }
    // Split a slanted streak into its horizontal sub-spans so each sub-span blends contiguously.
    const steps=slant+1;
    for(let s=0;s<steps;s++){
     const y=b.field4+row+s;
     if(y<rTop||y>=rBottom)continue;
     const w0=Math.floor(s*len/steps),w1=Math.floor((s+1)*len/steps);
     const sx0=direction>0?b.field0+w0:b.field8-w1,sx1=direction>0?b.field0+w1:b.field8-w0;
     const x0=Math.max(left,sx0),x1=Math.min(right,sx1);
     if(x0<x1)blendRowSpan(pixels,info,origin,y,x0,x1,left,alphas,rowW256,bCol,gCol,rCol);
    }
   }
  }
 }
 // The tumbleweeds are drawn among the actors (native-world-frame-publication.js), after the dust.
 const beginDraw=destination=>weeds.beginDraw(destination,bounds());
 const dustBounds=()=>active?dust.map(p=>({...p.bounds})):[];
 return{update,dirty,draw,beginDraw,dustBounds,reset,isActiveFor:controller=>active&&area?.field9b8===controller,dispose(){reset();weeds.dispose();hasPreviousRoom=false;disposed=true;},get active(){return active;},get direction(){return direction;},get particleCount(){return active?particles.length:0;},get gustCount(){return active?gusts.length:0;},get tumbleweeds(){return weeds.weeds;}};
}
