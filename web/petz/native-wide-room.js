import {restoredRoomInventory} from './native-restored-room-inventory.js';
import {createNativeAreaAnimation} from './native-area-animation.js';
import {wideRoomArtBase} from './wide-room-art.js';
import {recoverWideRoomPositions,restoreWideRoomPositions,noteWideRoomMove,forgetWideRoomLanding} from './native-wide-room-recovery.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {WIDE_ROOM_WIDTH as width,WIDE_ROOM_HEIGHT as height,WIDE_ROOM_WING as wing,CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT} from './wide-room-geometry.js';

const restoredRoomsByContainer=new Map(Object.entries(restoredRoomInventory).map(([name,room])=>[(room.module??room.sourceModule)[0],name]));
const metrics=['field288','field28c','field290','field294','field29c','field2a0','field2a4','field2a8','field2bc','field2c0'];

// DIB sections store scanlines bottom up. Petz 5 Snow Scene has two black
// bottom rows. South Seas has a tinted last column and bottom row. Their wide
// pictures supply these edge pixels, which appear inside the expanded playfield.
export function fillWideRoomPixels(out,stride,center,centerStride,art,key=null){
 const room=wideRoomArtBase(key);
 const nativeWidth=room==='southseas'?CLASSIC_ROOM_WIDTH-1:CLASSIC_ROOM_WIDTH;
 let nativeHeight=CLASSIC_ROOM_HEIGHT;
 if(room==='snowscene')nativeHeight-=2;
 if(room==='southseas')nativeHeight-=1;
 if(room?.startsWith('p4-')&&key!==room)nativeHeight=0;
 function copyArtRow(y,start,end){
  let rgba=(y*width+start)*4,bgr=(height-1-y)*stride+start*3;
  for(let x=start;x<end;x++,rgba+=4,bgr+=3){
   out[bgr]=art[rgba+2];out[bgr+1]=art[rgba+1];out[bgr+2]=art[rgba];
  }
 }
 for(let y=0;y<nativeHeight;y++){
  const row=(height-1-y)*stride,src=(CLASSIC_ROOM_HEIGHT-1-y)*centerStride;
  out.set(center.subarray(src,src+nativeWidth*3),row+wing*3);
  if(art){
   copyArtRow(y,0,wing);
   copyArtRow(y,wing+nativeWidth,width);
  }
 }
 if(art)for(let y=nativeHeight;y<height;y++)copyArtRow(y,0,width);
}

export function createNativeWideRoom({world,heap,canvas,resizeWindow,notify,enabled=()=>true}){
 const bitmaps=new WeakMap(),surfaces=createNativeWorldRendererSurfaces(world);
 let source=null,room=null,key=null,background=null,previous=null,sizing=false,revision=0;
 let restoredClock=null;
 function lighting(base,area){
  if(!area||!base?.startsWith('p4-')||!enabled()||wideRoomArtBase(base+'n')!==base)return base;
  restoredClock??=createNativeAreaAnimation(world).presentationClock();
  if(restoredClock(area))return base+'n';
  if(area.field9b8&&wideRoomArtBase(base+'r')===base){
   const weather=heap.bytes(area.field9b8,0xc,2);
   if(weather[0]||weather[1])return base+'r';
  }
  return base;
 }
 function resize(active){sizing=true;try{resizeWindow(active);}finally{sizing=false;}}
 function updateDisplay(){
  const renderer=world.global668e30,shell=world.getShlGlobals();
  surfaces.initialize(renderer,!shell.flag2a,true);
  if(world.global663500){world.global663500.fieldc=shell.field2bc;world.global663500.field10=shell.field2c0;}
 }
 function end(recover=true){
  if(!previous)return;
  const saved=previous,shell=world.getShlGlobals();
  if(recover&&saved.area===world.global66a820)recoverWideRoomPositions(world,saved.classicRect);
  previous=null;
  const old=background;background=null;
  if(old)createNativeSurfaceDestruction(world).invoke(old,old.field0,0,1);
  canvas.width=saved.canvasWidth;canvas.height=saved.canvasHeight;
  saved.metrics.forEach((v,i)=>{shell[metrics[i]]=v;});
  resize(false);updateDisplay();
 }
 function select(bitmap,nativeSurface){
  const entry=bitmaps.get(bitmap),valid=nativeSurface?.field14===CLASSIC_ROOM_WIDTH&&nativeSurface.field18===CLASSIC_ROOM_HEIGHT;
  if(room!==entry?.name)restoredClock=null;
  const next=valid?lighting(entry?.resource??null,world.global66a820):null;
  if(next===key&&source===nativeSurface)return;
  if(background&&next&&room===entry.name&&previous.area===world.global66a820){
   // Preserve the live playfield during a lighting transition. The centre changes
   // with the native bitmap, while the extensions retain their last complete image.
   if(!entry.name.startsWith('p4-'))
    fillWideRoomPixels(heap.bytes(background.field94),background.field1c,heap.bytes(nativeSurface.field94),nativeSurface.field1c,null,next);
  }else{
   const reentered=background&&next&&key===next;
   end();
   if(reentered)notify(null,++revision);
  }
  key=next;room=entry?.name??null;source=nativeSurface;notify(key,++revision);
 }
 function install(expected,art){
  if(!art){if(expected===key||expected===null)end();return false;}
  if(!source||source.field14!==CLASSIC_ROOM_WIDTH||source.field18!==CLASSIC_ROOM_HEIGHT||expected!==key||art.length!==width*height*4)return false;
  if(background){
   fillWideRoomPixels(heap.bytes(background.field94),background.field1c,heap.bytes(source.field94),source.field1c,art,expected);
   world.global668e30.flag10=1;
   return true;
  }
  const shell=world.getShlGlobals(),raw=world.allocateNativePetConstruction(0xac);
  const wide=surfaces.constructSurface(raw);
  try{
   surfaces.initializeSurface(wide,{field0:0,field4:0,field8:width,fieldc:height},24,0,1,0);
   fillWideRoomPixels(heap.bytes(wide.field94),wide.field1c,heap.bytes(source.field94),source.field1c,art,expected);
  }catch(error){createNativeSurfaceDestruction(world).invoke(wide,wide.field0,0,1);throw error;}
  background=wide;
  previous={canvasWidth:canvas.width,canvasHeight:canvas.height,metrics:metrics.map(k=>shell[k]),area:world.global66a820,
   classicRect:{...shell.field2ac}};
  try{
   canvas.width=width;canvas.height=height;
   [0,0,width,height,0,0,width,height,wing,0].forEach((v,i)=>{shell[metrics[i]]=v;});
   resize(true);updateDisplay();restoreWideRoomPositions(world);
  }catch(error){end();throw error;}
  return true;
 }
 return {install,end,hostServices:{
  forgetWideRoomLanding,
  sizingWideRoom:()=>sizing,
  restoredWideRoomTimeAvailable:area=>Boolean(background&&area===previous.area&&room?.startsWith('p4-')&&wideRoomArtBase(room+'n')===room),
  updateRestoredWideRoomLighting(area){
   if(area!==world.global66a820||!room?.startsWith('p4-'))return;
   const next=lighting(room,area);
   if(key!==next){key=next;notify(key,++revision);}
  },
  leaveWideRoom(area){if(previous?.area===area)end(false);if(key!==null){source=null;room=null;key=null;notify(null,++revision);}},
  noteWideRoomMove(actor,oldX,oldY,x,y){if(background)noteWideRoomMove(world,actor,oldX,oldY,x,y);},
  rememberRoomBitmap(bitmap,bytes,container){
   // The Petz 4 counterpart may use the same module and BMP name (Circus is Gypsy Circus).
   // Capture its edition at load time because both room graphs survive live switches.
   bitmaps.delete(bitmap);
   const restored=restoredRoomsByContainer.get(container);
   const end=bytes.indexOf(0),path=String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));
   const match=/^\\Art\\Sprites\\Area\\[^\\]+\\([a-z0-9]+)\.bmp$/i.exec(path);
   const name=container?.match(/^Area\/(.+)\.env$/i)?.[1].replaceAll(' ','').toLowerCase();
   if(!name||name==='editor'||!match)return;
   const resource=match[1].toLowerCase();
   if(world.restoredRoomSet?.[restored]||(world.restoredFamilyRoom&&restored==='Family Room')){
    if(resource===restoredRoomInventory[restored].day.toLowerCase())
     bitmaps.set(bitmap,{name:'p4-'+resource,resource:'p4-'+resource});
    return;
   }
   if([name,name+'n',name+'r'].includes(resource))bitmaps.set(bitmap,{name,resource});
  },
  selectRoomBitmap:select,wideRoomActive:()=>Boolean(background),wideRoomBackground:()=>background
 }};
}
