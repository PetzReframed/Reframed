import {NATIVE_HEAD_FLAGS} from './native-base-ball-sizes.js';

// A second head must be redrawn and erased outside the original pet rectangle.
// Only the presentation uses this envelope. Contacts, the frame origin and the
// saved model all continue to use the original bounds.
export function reframedDrawBounds(bounds,options){
 if(!options||options.heads===1&&options.eyePairs===1&&options.tails===1)return bounds;
 const {field0:l,field4:t,field8:r,fieldc:b}=bounds;
 if(l>=r||t>=b)return bounds;
 const pad=(axis,size)=>{
  const reach=(key,n)=>n===1?0:Math.abs(options[key+axis])*(n-1)/100+Math.max(0,options[key+'Scale']/100-1)/2;
  const heads=reach('head',options.heads),eyes=reach('eye',options.eyePairs);
  return Math.ceil(size*Math.max(reach('tail',options.tails),heads+eyes*(options.heads>1?Math.max(1,options.headScale/100):1)))+8;
 };
 const x=pad('X',r-l),y=pad('Y',b-t);
 return {field0:l-x,field4:t-y,field8:r+x,fieldc:b+y};
}

function copies(box,count,x,y,scale){
 if(!box||count<=1)return [];
 const {l,t,r,b}=box,s=scale/100;
 return Array.from({length:count-1},(_,i)=>({
  s,x:(l+r)*(1-s)/2+(i+1)*(r-l)*x/100,y:(t+b)*(1-s)/2+(i+1)*(b-t)*y/100,
 }));
}
function include(box,{l,t,r,b}){
 if(!box)return {l,t,r,b};
 box.l=Math.min(l,box.l);box.t=Math.min(t,box.t);box.r=Math.max(r,box.r);box.b=Math.max(b,box.b);
 return box;
}

// The native raster writes opaque BGR from the current palette. Choose an
// unused colour so a painted pixel matching the old background is still copied.
function marker(palette,parts){
 let key=0xfe01fe;
 const used=new Set(),tables=new Set([palette,parts?.eyelid,...(parts?.lines??[])]);
 for(const table of tables)if(table){
  for(let i=0;i+2<table.length;i+=4)used.add(table[i]|table[i+1]<<8|table[i+2]<<16);
 }
 while(used.has(key))key=(key+1)&0xffffff;
 return [key&255,key>>8&255,key>>16];
}

// Capture only the current primitive, before the next depth-sorted ball or
// stacked sprite. This keeps native eye tracking, lids, coat textures and
// shading, with no extra animation steps, random draws or model slots.
export function createReframedBallz(world,options,destination,ballz,frame,bounds,offset,data){
 const surface=world.nativeHexSurface;
 if(!options||!surface)return;
 const handle=surface.bitmapForSurface(destination);
 if(!handle)return;
 const info=surface.describeBitmap(handle);
 if(info.bitsPerPixel!==24)return;
 const pixels=surface.bitmapPixels(handle),view=data(destination),ox=view.getInt32(12,true),oy=view.getInt32(16,true);
 const {width,height,stride,topDown}=info;
 const row=(x,y)=>(topDown?y+oy:height-1-y-oy)*stride+(x+ox)*3;
 const model=data(ballz.field184),points=data(frame.field544),sizes=data(frame);
 const base=ballz.field150,total=base+ballz.field10c0,balls=[];
 const eyeA=model.getInt32(0x8a0,true),eyeB=model.getInt32(0x8a4,true);
 const irisA=model.getInt32(0x8a8,true),irisB=model.getInt32(0x8ac,true);
 let eyes,head,tail;
 for(let i=0;i<total;i++){
  const category=model.getInt32(0x74+i*4,true),radius=sizes.getInt16(0x144+i*2,true);
  const x=points.getInt16(i*10,true)+offset.field0,y=points.getInt16(i*10+2,true)+offset.field4;
  const eye=i===eyeA||i===eyeB;
  const ball={l:x-radius,t:y-radius,r:x+radius,b:y+radius,eye,head:eye||NATIVE_HEAD_FLAGS[category],tail:category===13};
  balls.push(ball);
  if(radius<=0||category===14||i===irisA||i===irisB||model.getUint8(0x35cc+i)||i>=base&&ballz.field9cc[i-base]<=0)continue;
  if(eye)eyes=include(eyes,ball);
  if(ball.head)head=include(head,ball);
  if(ball.tail)tail=include(tail,ball);
 }
 const o=options,heads=copies(head,o.heads,o.headX,o.headY,o.headScale);
 const tails=copies(tail,o.tails,o.tailX,o.tailY,o.tailScale);
 const pairs=copies(eyes,o.eyePairs,o.eyeX,o.eyeY,o.eyeScale);
 const allEyes=[...heads,...pairs];
 for(const h of heads)for(const e of pairs)allEyes.push({s:e.s*h.s,x:h.x+h.s*e.x,y:h.y+h.s*e.y});
 const area=reframedDrawBounds(bounds,o);
 const left=Math.max(-ox,area.field0),right=Math.min(width-ox,area.field8);
 const top=Math.max(-oy,area.field4),bottom=Math.min(height-oy,area.fieldc);
 let old=new Uint8Array(0),ink=new Uint8Array(0),saved,palette,clear;
 function begin(index,expansion=0,iris=-1){
  const ball=balls[index],extra=ball.eye?allEyes:ball.head?heads:ball.tail?tails:[];
  const opacity=o.opacity[iris]??o.opacity[index]??(index<base?o.ballOpacity:o.addBallOpacity);
  if(opacity===100&&!extra.length)return;
  const rect={...ball};
  if(iris===-1){
   const list=0x87d4+index*40;
   for(let j=0;j<model.getInt32(list,true);j++){
    const line=0x37d4+40*model.getUint8(list+4+j);
    for(const end of [line,line+4]){
     const other=balls[model.getInt32(end,true)];
     if(!other)continue;
     // A Linez taper can exceed the diameter of either endpoint.
     const diameter=Math.min(other.r-other.l-1,127),taper=model.getInt32(end+12,true);
     const extra=Math.max(0,Math.ceil((Math.trunc(Math.imul(diameter,taper)/100)-diameter)/2));
     include(rect,{l:other.l-extra,t:other.t-extra,r:other.r+extra,b:other.b+extra});
    }
   }
   const whiskers=0x100d4+index*12;
   for(let j=0;j<model.getInt32(whiskers,true);j++){
    const other=balls[model.getInt32(0x10018+12*model.getUint8(whiskers+4+j),true)];
    if(other)include(rect,other);
   }
  }
  const margin=8+Math.max(0,expansion),l=Math.max(-ox,rect.l-margin),t=Math.max(-oy,rect.t-margin);
  const r=Math.min(width-ox,rect.r+margin),b=Math.min(height-oy,rect.b+margin);
  if(l>=r||t>=b)return;
  const pitch=3*(r-l),length=pitch*(b-t);
  if(old.length<length)old=new Uint8Array(length);
  if(extra.length&&ink.length<length)ink=new Uint8Array(length);
  if(extra.length&&(!clear||palette!==world.global662cd8)){
   palette=world.global662cd8;clear=marker(palette,world.nativePetPalettes?.parts);
  }
  saved={l,t,r,b,pitch,extra,opacity};
  for(let y=t;y<b;y++){
   const at=row(l,y);
   old.set(pixels.subarray(at,at+pitch),(y-t)*pitch);
   if(extra.length)for(let p=at;p<at+pitch;p+=3){pixels[p]=clear[0];pixels[p+1]=clear[1];pixels[p+2]=clear[2];}
  }
 }
 function restore(){
  if(!saved)return;
  const {l,t,b,pitch}=saved;
  for(let y=t;y<b;y++)pixels.set(old.subarray((y-t)*pitch,(y-t+1)*pitch),row(l,y));
  saved=null;
 }
 function finish(){
  if(!saved)return;
  const {l,t,r,b,pitch,extra,opacity}=saved;
  if(!extra.length){
   for(let y=t;y<b;y++){
    const at=row(l,y),start=(y-t)*pitch;
    for(let j=0;j<pitch;j++)pixels[at+j]=Math.round((pixels[at+j]*opacity+old[start+j]*(100-opacity))/100);
   }
   saved=null;return;
  }
  for(let y=t;y<b;y++){
   const at=row(l,y);
   ink.set(pixels.subarray(at,at+pitch),(y-t)*pitch);
  }
  restore();
  if(!opacity)return;
  function stamp(s,dx,dy,x0,y0,x1,y1){
   for(let y=y0;y<y1;y++){
    const line=(Math.floor((y+.5-dy)/s)-t)*pitch;
    if(line<0||line>=(b-t)*pitch)continue;
    let at=row(x0,y);
    for(let x=x0;x<x1;x++,at+=3){
     const col=3*(Math.floor((x+.5-dx)/s)-l),p=line+col;
     if(col<0||col>=pitch||ink[p]===clear[0]&&ink[p+1]===clear[1]&&ink[p+2]===clear[2])continue;
     for(let j=0;j<3;j++)pixels[at+j]=opacity===100?ink[p+j]:Math.round((ink[p+j]*opacity+pixels[at+j]*(100-opacity))/100);
    }
   }
  }
  for(const {s,x,y} of extra)stamp(s,x,y,Math.max(left,Math.floor(l*s+x)),Math.max(top,Math.floor(t*s+y)),
   Math.min(right,Math.ceil(r*s+x)),Math.min(bottom,Math.ceil(b*s+y)));
  stamp(1,0,0,l,t,r,b);
 }
 return {begin,finish,restore,splitIris(index){
  const iris=index===eyeA?irisA:irisB;
  if(iris>=0&&o.opacity[iris]!==undefined){finish();begin(index,0,iris);return true;}
 }};
}
