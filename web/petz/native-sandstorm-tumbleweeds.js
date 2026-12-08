import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';

export const SANDSTORM_TUMBLEWEEDS=3;
const nil=value=>value===null||value===0||value===undefined;
const text=bytes=>String.fromCharCode(...bytes.subarray(0,bytes.indexOf(0)));
const rect=(left=0,top=0,right=0,bottom=0)=>({field0:left,field4:top,field8:right,fieldc:bottom});
const union=(a,b)=>rect(Math.min(a.field0,b.field0),Math.min(a.field4,b.field4),Math.max(a.field8,b.field8),Math.max(a.fieldc,b.fieldc));
const overlaps=(a,b)=>a.field0<b.field8&&b.field0<a.field8&&a.field4<b.fieldc&&b.field4<a.fieldc;

// One named sequence of an SPR resource, read as the game's loader (43b040) and frame drawing routine (43a970) read
// it: a sequence count and offsets, then per sequence its name, bits per pixel, frame count, 24-byte frame records
// (x and y offsets, height, width, data offset, encoding) and the frame data. Only encoding 1 (8-bit palette indices
// with transparent runs, the encoding of the Tumbleweedz frames) is read; -1 marks a transparent pixel.
export function decodeNativeSpriteSequence(bytes,name){
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),count=data.getUint32(0,true),base=4+count*4;
 for(let i=0;i<count;i++){
  let at=base+data.getUint32(4+i*4,true);
  const length=bytes[at],found=String.fromCharCode(...bytes.subarray(at+1,at+1+length));
  at+=1+(length?length+1:0);
  if(found!==name)continue;
  const total=data.getUint32(at+4,true),records=at+8,payload=records+total*24+4,frames=[];
  for(let k=0;k<total;k++){
   const record=records+k*24,width=data.getUint16(record+10,true),height=data.getUint16(record+8,true);
   if(data.getUint32(record+20,true)!==1)return null;
   const pixels=new Int16Array(width*height).fill(-1);
   let p=payload+data.getUint32(record+12,true);
   const end=Math.min(p+data.getUint32(p,true),bytes.length);
   for(let pos=0,q=p+4;q<end&&pos<pixels.length;){
    const command=bytes[q++],run=command&0x7f||128;
    if(command&0x80){pos+=run;continue;}
    for(let n=0;n<run&&pos<pixels.length;n++)pixels[pos++]=bytes[q+n];
    q+=run;
   }
   frames.push({x:data.getInt16(record,true),y:data.getInt16(record+2,true),width,height,pixels});
  }
  return frames.length?frames:null;
 }
 return null;
}

// The rolling frames of the game's own Tumbleweedz toy, found as Sprite_Ball_T2 finds them: the toy's module (its
// row in the toy catalog), the sprite named by its string 1002 and that sprite's SPR resource. Null when the module
// or the sequence is not there.
export function loadNativeTumbleweedSequence(world,name){
 const row=createNativeDownloadRegistry(world).find(2,info=>text(info.field102)==='Tumbleweedz');
 if(nil(row))return null;
 const module=world.loadLibraryA(text(createNativeModuleLoading(world).resolve(row.field202,new Uint8Array(260))));
 if(nil(module))return null;
 try{
  const sprite=new Uint8Array(256);
  if(createNativeLoadStringA(world).loadStringA(module,1002,sprite,256)<=0)return null;
  const resource=world.findResource(module,text(sprite),'SPR');if(nil(resource))return null;
  const lease=world.loadResource(module,resource);if(nil(lease))return null;
  try{return decodeNativeSpriteSequence(world.lockResource(lease),name);}finally{world.freeResource(lease);}
 }finally{world.freeLibrary(module);}
}

// Port weather: tumbleweeds the sandstorm blows across the Wild West. Each one enters past the upwind edge of the
// room, rolls and bounces downwind and is removed once it has crossed the far edge. They are drawn from the toy's
// frames in the game palette, among the actors by their ground line as the Back Yard ants are
// (native-backyard-ants.js), and create no native actors.
export function createSandstormTumbleweeds(world,{surface,random,load=name=>loadNativeTumbleweedSequence(world,name),floor=null}){
 const physics=createNativeAlpoPhysicsArea(world),sequences=new Map();
 let admission=null,live=[],previous=[],wait=0,area=null;
 const floorTop=floor??((room,x,top)=>(admission??=createNativePetRestoredAdmission(world)).floor(room,room.field0,{field0:x,field4:top}));
 function sequence(name){
  if(!sequences.has(name)){
   const frames=load(name);
   sequences.set(name,frames&&{frames,
    // The frames' own offsets make the weed wobble as it rolls. Its origin is their mean horizontal centre, at the
    // bottom of the lowest frame, which touches the ground.
    anchorX:Math.round(frames.reduce((sum,f)=>sum+f.x+f.width/2,0)/frames.length),
    anchorY:Math.max(...frames.map(f=>f.y+f.height))});
  }
  return sequences.get(name);
 }
 function place(weed,r){
  const {frames,anchorX,anchorY}=weed.sequence,f=frames[weed.frame];
  weed.x=Math.round(weed.direction>0?r.field0+weed.distance:r.field8-weed.distance);
  weed.y=Math.round(weed.ground-Math.abs(Math.sin(Math.PI*weed.phase/weed.period))*weed.hop);
  const left=weed.x-anchorX+f.x,top=weed.y-anchorY+f.y;
  weed.bounds=rect(left,top,left+f.width,top+f.height);
 }
 // The rows of the fill rectangle the Wild West gives its own Tumbleweedz (native-wild-west-room-contents.js): from
 // 50 pixels below the floor's top, but no higher than 200 pixels above the room's bottom, down to 50 pixels above
 // the bottom. A weed crosses the whole room, so the floor's top is taken at its lowest point across the room.
 function ground(r){
  let top=r.field4;
  for(let x=r.field0;x<r.field8;x+=32)top=Math.max(top,floorTop(area,x,r.field4));
  const high=Math.max(r.fieldc-250,top)+50,low=r.fieldc-50;
  return high>=low?low:high+Math.floor(random()*(low-high+1));
 }
 function spawn(r,direction){
  const rolling=sequence(direction>0?'RollingRight':'RollingLeft');if(!rolling)return;
  const weed={direction,sequence:rolling,frame:Math.floor(random()*rolling.frames.length),distance:0,ground:ground(r),
   speed:16+random()*10,hop:12+random()*36,period:8+Math.floor(random()*8),phase:0,x:0,y:0,bounds:rect()};
  // Enter from just past the upwind edge: the frame drawn farthest downwind still lies outside the room.
  weed.distance=-Math.max(...rolling.frames.map(f=>direction>0?f.x+f.width-rolling.anchorX:rolling.anchorX-f.x));
  place(weed,r);live.push(weed);
 }
 function start(){wait=20+Math.floor(random()*40);}
 function clear(){live=[];area=null;}
 // One native tick: the storm's gust strength moves every weed, and an active storm sends a new one now and then.
 function step(current,r,direction,gust,blowing){
  area=current;
  if(blowing&&--wait<=0){wait=40+Math.floor(random()*100);if(live.length<SANDSTORM_TUMBLEWEEDS)spawn(r,direction);}
  for(const weed of live){
   weed.distance+=weed.speed*gust;weed.phase++;weed.frame=(weed.frame+1)%weed.sequence.frames.length;place(weed,r);
  }
  live=live.filter(weed=>weed.direction>0?weed.bounds.field0<r.field8:weed.bounds.field8>r.field0).sort((a,b)=>a.ground-b.ground);
 }
 function dirty(add){for(const old of previous)add(old.bounds);for(const weed of live)add(weed.bounds);}
 // An actor's ground line, as the Back Yard ants compare it.
 function depth(actor){
  const s=actor.execution;let base=0;
  if(area&&(s.field3c10===0||s.field3c10===3))base=Math.max(0,physics.invoke(area,area.field0,0xc0,s.field140,s.field148)-s.field3c0c);
  return s.field14c+base+(s.field3b6c||0);
 }
 function beginDraw(destination,r){
  if(!live.length){previous=[];return null;}
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
  if(info.bitsPerPixel!==24)throw Error('Sandstorm tumbleweeds require the native 24-bit composition surface.');
  const pixels=surface.bitmapPixels(handle),origin=surface.bitmapOriginForSurface(destination),palette=world.getNativeBitmapDibPalette();
  const painted=new Set();
  function draw(weed){
   const b=weed.bounds,f=weed.sequence.frames[weed.frame],old=previous.find(value=>value.weed===weed);
   const motion=old?union(old.bounds,b):b;
   world.nativeFrameMotion?.before(weed,destination,motion);
   const left=Math.max(b.field0,r.field0,-origin.x),right=Math.min(b.field8,r.field8,info.width-origin.x);
   const top=Math.max(b.field4,r.field4,-origin.y),bottom=Math.min(b.fieldc,r.fieldc,info.height-origin.y);
   for(let y=top;y<bottom;y++){
    const by=y+origin.y,row=(info.topDown?by:info.height-1-by)*info.stride,source=(y-b.field4)*f.width-b.field0;
    for(let x=left;x<right;x++){
     const index=f.pixels[source+x];if(index<0)continue;
     const target=row+(x+origin.x)*3,entry=index*4;
     pixels[target]=palette[entry];pixels[target+1]=palette[entry+1];pixels[target+2]=palette[entry+2];
    }
   }
   // The weed's ground contact is its motion anchor, so the frames' changing crops do not become motion.
   world.nativeFrameMotion?.after(weed,destination,motion,rect(weed.x,weed.y,weed.x,weed.y));
  }
  return{
   beforeActor(actor){
    if(painted.size===live.length)return;
    const s=actor.execution,box=rect(s.field140,s.field144,s.field148,s.field14c);
    const touching=live.filter(weed=>!painted.has(weed)&&overlaps(weed.bounds,box));
    if(!touching.length)return;
    // A weed behind an actor it overlaps is drawn first, with every weed behind it that it overlaps.
    const z=depth(actor),ready=new Set(touching.filter(weed=>weed.ground<=z));
    for(let i=live.length-1;i>=0;i--)if(ready.has(live[i])){
     for(let j=0;j<i;j++)if(!painted.has(live[j])&&overlaps(live[j].bounds,live[i].bounds))ready.add(live[j]);
    }
    for(const weed of live)if(ready.has(weed)){draw(weed);painted.add(weed);}
   },
   finish(){for(const weed of live)if(!painted.has(weed))draw(weed);previous=live.map(weed=>({weed,bounds:{...weed.bounds}}));}
  };
 }
 function dispose(){live=[];previous=[];area=null;}
 return{start,clear,step,dirty,beginDraw,dispose,get count(){return live.length;},get weeds(){return live;}};
}
