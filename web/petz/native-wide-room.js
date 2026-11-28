import {recoverWideRoomPositions,restoreWideRoomPositions,noteWideRoomMove,forgetWideRoomLanding} from './native-wide-room-recovery.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {WIDE_ROOM_WIDTH as width,WIDE_ROOM_HEIGHT as height,WIDE_ROOM_WING as wing,CLASSIC_ROOM_WIDTH} from './wide-room-geometry.js';

const metrics=['field288','field28c','field290','field294','field29c','field2a0','field2a4','field2a8','field2bc','field2c0'];

// DIB sections store scanlines bottom up. The middle comes from the native surface,
// preserving every pixel of the current variant, including its original palette conversion.
export function fillWideRoomPixels(out,stride,center,centerStride,wings){
 for(let y=0;y<height;y++){
  const row=(height-1-y)*stride,src=(height-1-y)*centerStride;
  out.set(center.subarray(src,src+CLASSIC_ROOM_WIDTH*3),row+wing*3);
  if(!wings)continue;
  for(let x=0;x<wing*2;x++){
   const rgba=(y*wing*2+x)*4,bgr=row+(x<wing?x:x+CLASSIC_ROOM_WIDTH)*3;
   out[bgr]=wings[rgba+2];out[bgr+1]=wings[rgba+1];out[bgr+2]=wings[rgba];
  }
 }
}

export function createNativeWideRoom({world,heap,canvas,resizeWindow,notify}){
 const bitmaps=new WeakMap(),surfaces=createNativeWorldRendererSurfaces(world);
 let source=null,room=null,key=null,background=null,previous=null,sizing=false,revision=0,foregroundScale=1;
 function setForegroundScale(value){
  if(!Number.isFinite(value)||value<=0||value>1||value===foregroundScale)return;
  foregroundScale=value;
  if(background)world.global668e30.flag10=1;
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
  const entry=bitmaps.get(bitmap),valid=nativeSurface?.field14===CLASSIC_ROOM_WIDTH&&nativeSurface.field18===height;
  const next=valid?entry?.resource??null:null;
  if(next===key&&source===nativeSurface)return;
  if(background&&next&&room===entry.name&&previous.area===world.global66a820){
   // Preserve the live playfield during a lighting transition. The centre changes
   // with the native bitmap, while the sides retain their last complete image.
   fillWideRoomPixels(heap.bytes(background.field94),background.field1c,heap.bytes(nativeSurface.field94),nativeSurface.field1c,null);
  }else{
   const reentered=background&&next&&key===next;
   end();
   if(reentered)notify(null,++revision);
  }
  key=next;room=entry?.name??null;source=nativeSurface;notify(key,++revision);
 }
 function install(expected,wings){
  if(!wings){if(expected===key||expected===null)end();return false;}
  if(!source||source.field14!==CLASSIC_ROOM_WIDTH||source.field18!==height||expected!==key||wings.length!==2*wing*height*4)return false;
  if(background){
   fillWideRoomPixels(heap.bytes(background.field94),background.field1c,heap.bytes(source.field94),source.field1c,wings);
   world.global668e30.flag10=1;
   return true;
  }
  const shell=world.getShlGlobals(),raw=world.allocateNativePetConstruction(0xac);
  const wide=surfaces.constructSurface(raw);
  try{
   surfaces.initializeSurface(wide,{field0:0,field4:0,field8:width,fieldc:height},24,0,1,0);
   fillWideRoomPixels(heap.bytes(wide.field94),wide.field1c,heap.bytes(source.field94),source.field1c,wings);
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
 return {install,end,setForegroundScale,hostServices:{
  wideRoomForegroundScale:()=>background?foregroundScale:1,
  forgetWideRoomLanding,
  sizingWideRoom:()=>sizing,
  leaveWideRoom(area){if(previous?.area===area)end(false);if(key!==null){source=null;room=null;key=null;notify(null,++revision);}},
  noteWideRoomMove(actor,oldX,oldY,x,y){if(background)noteWideRoomMove(world,actor,oldX,oldY,x,y);},
  rememberRoomBitmap(bitmap,bytes,container){
   const end=bytes.indexOf(0),path=String.fromCharCode(...bytes.subarray(0,end<0?bytes.length:end));
   const match=/^\\Art\\Sprites\\Area\\[^\\]+\\([a-z0-9]+)\.bmp$/i.exec(path);
   const name=container?.match(/^Area\/(.+)\.env$/i)?.[1].replaceAll(' ','').toLowerCase();
   if(!name||name==='editor'||!match)return;
   const resource=match[1].toLowerCase();
   if([name,name+'n',name+'r'].includes(resource))bitmaps.set(bitmap,{name,resource});
  },
  selectRoomBitmap:select,wideRoomActive:()=>Boolean(background),wideRoomBackground:()=>background
 }};
}
