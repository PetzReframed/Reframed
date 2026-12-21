import {restoredRoomInventory} from './native-restored-room-inventory.js';
import {createNativeAreaAnimation} from './native-area-animation.js';
import {wideRoomArtBase,wideRoomOffered} from './wide-room-art.js';
import {recoverWideRoomPositions,restoreWideRoomPositions,noteWideRoomMove,forgetWideRoomLanding} from './native-wide-room-recovery.js';
import {createNativeWorldRendererSurfaces} from './native-world-renderer-surfaces.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {WIDE_ROOM_WIDTH as width,WIDE_ROOM_HEIGHT as height,WIDE_ROOM_WING as wing,wideFamilyWindow,wideKitchenDoor,wideSnowSmoke,wideYardTwig,wideBeachLighting,wideSouthSeasWater,wideCircusFixtures,CLASSIC_ROOM_WIDTH,CLASSIC_ROOM_HEIGHT} from './wide-room-geometry.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createWideFixtureLighting} from './native-wide-yard-lighting.js';
import {createWideBeachLighting,createWidePaletteBitmapLighting} from './native-wide-beach-lighting.js';
import {createWideSnowFixtureBackdrop,createWideSnowSmoke} from './native-wide-snow-fixtures.js';
import {nativeSceneOfAreaTable} from './native-scene-area-tables.js';
import {createWideCircusFixtures} from './native-wide-circus-fixtures.js';
import {prepareWideKitchenDoor} from './native-wide-kitchen-door.js';
import {createNativeWideRoomRegions} from './native-wide-room-regions.js';
import {createNativeWideRoomLairs} from './native-wide-room-lairs.js';
import {createWideSouthSeasWater,createWideSouthSeasWaveClock,validateWideSouthSeasWave} from './native-wide-south-seas-water.js';
import {createWideSouthSeasWaveContact} from './native-wide-south-seas-wave-contact.js';
import {NATIVE_BEACH_MODULE_SHA256} from './native-beach-construction.js';

const restoredRoomsByContainer=new Map(Object.entries(restoredRoomInventory).map(([name,room])=>[(room.module??room.sourceModule)[0],name]));
const metrics=['field288','field28c','field290','field294','field29c','field2a0','field2a4','field2a8','field2bc','field2c0'];

// DIB sections store scanlines bottom up. Petz 5 Snow Scene has two black
// bottom rows. South Seas has a tinted last column and bottom row. The Petz 4
// Family Room has a dark right edge. The Petz 4 Kitchen's last column is greyer than
// the floor beside it. The wide artwork supplies those pixels.
export function fillWideRoomPixels(out,stride,center,centerStride,art,key=null){
 const room=wideRoomArtBase(key);
 const nativeWidth=room==='southseas'||room==='p4-familyroom'||room==='p4-kitchen'?CLASSIC_ROOM_WIDTH-1:CLASSIC_ROOM_WIDTH;
 let nativeHeight=CLASSIC_ROOM_HEIGHT;
 if(room==='snowscene')nativeHeight-=2;
 if(room==='southseas')nativeHeight-=1;
 if(room?.startsWith('p4-')&&key!==room)nativeHeight=0;
 // The Nursery and these restored rooms and travel scenes use complete paintings, including their centers.
 if((room==='nursery'||room==='p4-adoptioncenter'||room==='p4-circus'||room==='p4-circustrn'||room==='p4-snowscene'||room==='p4-snowscenetrn'||room==='p4-wildwest'||room==='p4-wildwesttrn'||room==='p4-southseastrn')&&art)nativeHeight=0;
 // Kitchen appliances in both room sets and the restored Beach rope cross the room edges. The restored
 // Toy Closet's outermost carpet columns and rows are darker than the carpet beside them,
 // which outlines the classic frame in the wider room, so its artwork replaces them.
 // The restored Back Yard's last row and the lawn in its first column are brighter than
 // the lawn beside them and would draw lines in the larger lawn, so its artwork replaces them.
 // A small patch also supplies the twig supporting the two leaves near its upper-right edge.
 // The restored Beach's last column is darker than the sunlit dune beside it from row 173 to
 // row 203 and would draw a line in the longer dune, so its artwork replaces that strip too.
 // The restored South Seas Island's first column is darker than the sea, the sand and the water beside
 // it from row 64 down, and its last row is darker than the rows above it. Both would outline the
 // classic frame in the wider room, so its artwork replaces them.
 // The restored Arabia room's last row is darker than the floor above it, and its first column is
 // darker than the floor beside it from row 488 down. Both would outline the classic frame in the
 // wider floor, so its artwork replaces them.
 // The restored Arabia travel scene's last row is darker and greyer than the ground above it from
 // column 480 on, and its first column is darker than the ground beside it in stretches from row 240
 // down. Both would outline the classic frame in the wider desert, so its artwork replaces them.
 // Their artwork marks untouched native pixels with zero alpha. Older, opaque packs omit the center.
 const nativePaint=(key==='kitchen'||key==='kitchenn'||key==='p4-kitchen'||key==='p4-beach'||key==='p4-toycloset'||key==='p4-backyard'||key==='p4-southseas'||key==='p4-arabia'||key==='p4-arabiatrn')&&art?.[(wing*4)+3]===0;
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
   if(nativePaint){
    for(let x=wing,rgba=(y*width+wing)*4;x<wing+nativeWidth;x++,rgba+=4){
     if(art[rgba+3]===0)continue;
     const bgr=row+x*3;
     out[bgr]=art[rgba+2];out[bgr+1]=art[rgba+1];out[bgr+2]=art[rgba];
    }
   }
  }
 }
 if(art)for(let y=nativeHeight;y<height;y++)copyArtRow(y,0,width);
}

// Store the two small 24-bit fixture crops so toggling the window only copies rows.
function prepareWideFamilyWindow(out,stride,rgba,fixture){
 const {x,y,width:w,height:h}=fixture,rowSize=w*3,size=rowSize*h;
 const closed=new Uint8Array(size),opened=new Uint8Array(size);
 function offset(row){return (height-1-y-row)*stride+x*3;}
 function decode(target,row,start){
  for(let i=row*rowSize,j=start+row*w*4;i<(row+1)*rowSize;i+=3,j+=4){
   target[i]=rgba[j+2];target[i+1]=rgba[j+1];target[i+2]=rgba[j];
  }
 }
 for(let row=0;row<h;row++){
  decode(closed,row,0);
  decode(opened,row,w*h*4);
 }
 let current=null;
 return open=>{
  if(current===open)return false;
  const source=open?opened:closed;
  for(let row=0;row<h;row++)out.set(source.subarray(row*rowSize,(row+1)*rowSize),offset(row));
  current=open;return true;
 };
}

// `offered` names the rooms that open the wider view. Every other room stays classic.
export function createNativeWideRoom({world,heap,canvas,resizeWindow,notify,enabled=()=>true,offered=wideRoomOffered}){
 const bitmaps=new WeakMap(),surfaces=createNativeWorldRendererSurfaces(world),regions=createNativeWideRoomRegions(world),lairs=createNativeWideRoomLairs(world);
 let source=null,room=null,key=null,background=null,previous=null,sizing=false,revision=0;
 let southSeasResource=null,waterPresentationTick=null,waterClock=null;
 const waveContact=createWideSouthSeasWaveContact(world);
 let fixtureLighting=null,litRoom=null,yardLeafLighting=null,beachLighting=null,posterLighting=null,snowFixtures=null,snowSmoke=null,snowGeeseLighting=null,circusFixtures=null,southSeasWater=null,kitchenDoor=null,doorActor=null,doorBacking=null,familyWindow=null,restoredClock=null,loading=false,transition=false,awaitingFrame=false;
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
 function end(recover=true,area=world.global66a820,redraw=true){
  waveContact.retire();southSeasResource=null;waterClock=null;
  if(enabled()){regions.end();regions.restoreArea(area);}else regions.restore();
  lairs.restore();
  if((loading||transition)&&world.global668e30)world.global668e30.flag10=1;
  fixtureLighting=litRoom=yardLeafLighting=beachLighting=posterLighting=snowFixtures=snowSmoke=snowGeeseLighting=circusFixtures=southSeasWater=null;kitchenDoor=doorActor=doorBacking=null;familyWindow=null;loading=false;transition=false;awaitingFrame=false;
  if(!previous)return;
  const saved=previous,shell=world.getShlGlobals();
  if(recover&&saved.area===world.global66a820)recoverWideRoomPositions(world,saved.classicRect);
  previous=null;
  const old=background;background=null;
  if(old)createNativeSurfaceDestruction(world).invoke(old,old.field0,0,1);
  canvas.width=saved.canvasWidth;canvas.height=saved.canvasHeight;
  saved.metrics.forEach((v,i)=>{shell[metrics[i]]=v;});
  if(redraw){resize(false);updateDisplay();}
 }
 function select(bitmap,nativeSurface){
  const entry=bitmaps.get(bitmap),valid=nativeSurface?.field14===CLASSIC_ROOM_WIDTH&&nativeSurface.field18===CLASSIC_ROOM_HEIGHT;
  if(room!==entry?.name)restoredClock=null;
  const next=valid&&offered(entry?.resource)?lighting(entry.resource,world.global66a820):null;
  if(!transition&&next===key&&source===nativeSurface)return;
  if(!next)end();
  transition=false;key=next;room=entry?.name??null;source=nativeSurface;
  loading=Boolean(key&&enabled());awaitingFrame=false;notify(key,++revision);
 }
 // The previous backdrop stays visible during travel. Its fixture offsets
 // belong to the installed Area, even after the world selects another one.
 const currentFixtures=()=>!transition&&previous?.area===world.global66a820;
 function refreshWindow(force=false){
  if(!force&&(loading||!currentFixtures()))return;
  if(familyWindow&&familyWindow(Boolean(world.global66a820?.fieldc70?.execution?.flag3c60)))
   world.global668e30.flag10=1;
 }
 function loadSouthSeasWave(){
  if(southSeasResource)return southSeasResource;
  // Area modules are outside the shell's general resource DLL search list.
  const module=world.restoredRoomModule?.('Beach');
  if(module?.container!=='Area/Beach.env'||module.sha256!==NATIVE_BEACH_MODULE_SHA256)return null;
  const resource=world.findResource(module,'BEACHWAVES','SPR');
  if(!resource)return null;
  const handle=world.loadResource(module,resource);
  if(!handle)return null;
  try{
   const bytes=world.lockResource(handle);
   if(!(bytes instanceof Uint8Array)||bytes.length===0)return null;
   try{validateWideSouthSeasWave(bytes);}catch{return null;}
   return southSeasResource={module,bytes};
  }finally{world.freeResource(handle);}
 }
 const currentWater=()=>Boolean(southSeasWater&&background&&!loading&&!transition&&enabled()&&previous?.area===world.global66a820);
 function putArt(surface,art,expected,fixture,windowPixels){
  const out=heap.bytes(surface.field94);
  fillWideRoomPixels(out,surface.field1c,heap.bytes(source.field94),source.field1c,art,expected);
  const base=wideRoomArtBase(expected);
  southSeasWater=wideSouthSeasWater(expected)?createWideSouthSeasWater(out,surface.field1c,southSeasResource.bytes,
   expected.endsWith('n')?'night':expected.endsWith('r')?'rain':'day'):null;
  if(southSeasWater)waterClock??=createWideSouthSeasWaveClock();else waterClock=null;
  // Photo capture can read the background before the next simulation frame.
  waterPresentationTick=null;
  southSeasWater?.update(waterClock.phase(world.getShlGlobals().field368));
  beachLighting=wideBeachLighting(expected)?createWideBeachLighting(windowPixels):null;
  posterLighting=expected==='p4-wildwestn'?createWidePaletteBitmapLighting(windowPixels,world.getNativeBitmapDibPalette()):null;
  snowFixtures=base==='p4-snowscene'?createWideSnowFixtureBackdrop(out,surface.field1c):null;
  circusFixtures=wideCircusFixtures(expected)?createWideCircusFixtures(windowPixels):null;
  snowSmoke=base==='p4-snowscene'?createWideSnowSmoke(out,surface.field1c,windowPixels):null;
  const snow=wideSnowSmoke(expected);
  snowGeeseLighting=expected==='p4-snowscenen'?createWideBeachLighting(windowPixels.subarray(snow.lightingOffset,snow.lightingOffset+256*4)):null;
  // Kitchen knob and window frames include opaque pieces of the daytime surroundings.
  litRoom=base==='p4-adoptioncenter'||expected!==base&&base==='p4-backyard'?base:expected==='p4-kitchenn'?'p4-kitchen':null;
  fixtureLighting=litRoom
   ?createWideFixtureLighting(heap.bytes(source.field94),source.field1c,out,surface.field1c,world.getNativeBitmapDibPalette(),litRoom==='p4-adoptioncenter'||litRoom==='p4-kitchen')
   :null;
  const twig=wideYardTwig(expected);
  yardLeafLighting=twig?createWideFixtureLighting(heap.bytes(source.field94),source.field1c,out,surface.field1c,world.getNativeBitmapDibPalette(),false,{...twig,rgba:windowPixels}):null;
  doorActor=doorBacking=null;
  const door=wideKitchenDoor(expected);kitchenDoor=door?prepareWideKitchenDoor(windowPixels,door):null;
  familyWindow=fixture?prepareWideFamilyWindow(out,surface.field1c,windowPixels,fixture):null;
  refreshWindow(true);
 }
 function install(expected,art,expectedRevision,windowPixels){
  if(expectedRevision!==undefined&&expectedRevision!==revision)return false;
  if(!art){if(expected===key||expected===null)end();return false;}
  const fixture=wideFamilyWindow(expected),door=wideKitchenDoor(expected),smoke=wideSnowSmoke(expected),twig=wideYardTwig(expected),light=wideBeachLighting(expected),water=wideSouthSeasWater(expected),circus=wideCircusFixtures(expected);
  const fixtureBytes=fixture?fixture.width*fixture.height*fixture.states*4:door?door.width*door.height*4:smoke?smoke.width*smoke.height*4:twig?twig.width*twig.height*4:light?light.width*light.height*4:circus?circus.width*circus.height*4:0;
  if(!source||source.field14!==CLASSIC_ROOM_WIDTH||source.field18!==CLASSIC_ROOM_HEIGHT||expected!==key||art.length!==width*height*4||(windowPixels?.length??0)!==fixtureBytes)return false;
  // Room delivery loads the Beach packet before this dry shore can be installed.
  if(water&&!loadSouthSeasWave())return false;
  if(background){
   putArt(background,art,expected,fixture,windowPixels);
   if(previous.area!==world.global66a820){previous.area=world.global66a820;restoreWideRoomPositions(world);}
   regions.apply(world.global66a820,expected);
   lairs.apply(world.global66a820);
   loading=false;awaitingFrame=true;
   world.global668e30.flag10=1;
   return true;
  }
  const shell=world.getShlGlobals(),raw=world.allocateNativePetConstruction(0xac);
  const wide=surfaces.constructSurface(raw);
  try{
   surfaces.initializeSurface(wide,{field0:0,field4:0,field8:width,fieldc:height},24,0,1,0);
   putArt(wide,art,expected,fixture,windowPixels);
  }catch(error){createNativeSurfaceDestruction(world).invoke(wide,wide.field0,0,1);throw error;}
  background=wide;
  previous={canvasWidth:canvas.width,canvasHeight:canvas.height,metrics:metrics.map(k=>shell[k]),area:world.global66a820,
   classicRect:{...shell.field2ac}};
  try{
   canvas.width=width;canvas.height=height;
   [0,0,width,height,0,0,width,height,wing,0].forEach((v,i)=>{shell[metrics[i]]=v;});
   resize(true);updateDisplay();restoreWideRoomPositions(world);regions.apply(world.global66a820,expected);
   lairs.apply(world.global66a820);
  }catch(error){end();throw error;}
  loading=false;awaitingFrame=true;
  return true;
 }
 // Confirmed native Close has already destroyed the main window. Release the
 // wide backdrop and restore native geometry without rebuilding its display.
 return {install,end,dispose(){regions.restore();end(false,world.global66a820,false);},hostServices:{
  restoreWideRoomAreas:regions.restore,
  fitWideRoomRegions:regions.fit,
  keepWideRoomLedgePosition:actor=>Boolean(enabled()&&(loading||transition||world.global66a138)&&regions.mounted(actor)),
  wideAdoptionFacadeActive:()=>Boolean(background&&litRoom==='p4-adoptioncenter'),
  shadeWideRoomFixture(actor,film,index){
   if(!currentFixtures())return film;
   // A late backdrop install can capture the incoming area before its own art arrives.
   if(circusFixtures&&nativeSceneOfAreaTable(world.global66a820?.field0)==='circus'){
    const area=world.global66a820,parts=[area?.fieldc8c,area?.fieldc90,area?.fieldc94];
    const row=parts.findIndex(part=>part?.execution===actor.execution);
    if(row>=0)return circusFixtures(film,index,row);
   }
   if(beachLighting&&room==='p4-wildwest'&&['westprop','westpump','westhandle','westtrough','westwater','westdoor','westposter'].includes(nativeKitchenPropKind(actor.execution?.field0))){
    if(posterLighting&&nativeKitchenPropKind(actor.execution?.field0)==='westposter'&&film.fieldc===2)return posterLighting(film);
    return beachLighting(film,index);
   }
   if(beachLighting&&['p4-beach','p4-southseas'].includes(room)&&['bhcloud','bhplane','bhwave'].includes(nativeKitchenPropKind(actor.execution?.field0)))return beachLighting(film,index);
   if(beachLighting&&room==='p4-southseas'&&nativeKitchenPropKind(actor.execution?.field0)==='ssship')return beachLighting(film,index);
   if(snowGeeseLighting&&['snowgeesens','snowgeeseew'].includes(nativeKitchenPropKind(actor.execution?.field0)))return snowGeeseLighting(film,index);
   if(snowFixtures&&nativeKitchenPropKind(actor.execution?.field0)==='snowtree')return snowFixtures(actor,film,index);
   if(snowSmoke&&nativeKitchenPropKind(actor.execution?.field0)==='snowsmoke')return snowSmoke(actor,film,index);
   // Only the rightmost leaf film crosses the restored twig. Other yard props keep their normal lighting.
   if(yardLeafLighting&&nativeKitchenPropKind(actor.execution?.field0)==='yardprop'&&actor.execution===world.global66a820?.fieldc78?.execution)return yardLeafLighting(film,index);
   if(!fixtureLighting)return film;
   if(litRoom==='p4-backyard'){
    if(nativeKitchenPropKind(actor.execution.field0)!=='yardprop')return film;
   }else if(litRoom==='p4-kitchen'){
    if(!['sink','window'].includes(nativeKitchenPropKind(actor.execution.field0)))return film;
   }else{
    const building=world.global66aacc,door=building?.execution?.field3d1c;
    if(actor!==door)return film;
   }
   return fixtureLighting(film,index);
  },
  wideKitchenDoorFor(actor){
   if(!kitchenDoor||!currentFixtures())return null;
   const fridge=world.global66a820?.fieldc6c;
   if(!fridge)return null;
   if(fridge!==doorActor){doorActor=fridge;doorBacking=heap.owner(fridge);}
   return actor===doorActor||actor===doorBacking?kitchenDoor:null;
  },
  forgetWideRoomLanding,
  sizingWideRoom:()=>sizing,
  wideRoomNight:()=>Boolean(background&&key?.endsWith('n')),
  wideWeatherClassicSize(){
   if(!previous)return null;
   const {left,top,right,bottom}=previous.classicRect;
   const w=right-left,h=bottom-top;
   return {width:w>0?w:CLASSIC_ROOM_WIDTH,height:h>0?h:CLASSIC_ROOM_HEIGHT};
  },
  holdWideRoomFrame:()=>!world.nativeAssetTrial&&(loading||transition),
  updateWideSouthSeasWaveTiming(area){
   if(area===world.global66a820&&currentWater())return waterClock.update(world.getShlGlobals().field368,()=>world.nextRandom(),world.nativeSceneOptions?.wavesDisabled(area)===true);
   return false;
  },
  wideSouthSeasWaterAt(area,point){
   if(area!==world.global66a820||room!=='p4-southseas'||!enabled())return;
   // A lighting swap holds the picture, but paws still follow the wave clock.
   // Before the first installation the wide shore starts dry.
   if(!waterClock||!currentFixtures())return loading?false:undefined;
   return southSeasWater.covers(waterClock.phase(world.getShlGlobals().field368),point.field0,point.field4);
  },
  wideSouthSeasWaveGeometry:()=>currentWater()?southSeasWater.geometry(waterClock.phase(world.getShlGlobals().field368)):null,
  wideSouthSeasWaveModule:()=>currentWater()?southSeasResource.module:null,
  updateWideRoomAnimation(dirty,destination,shadeWeather){
   if(!currentWater())return;
   const tick=world.getShlGlobals().field368,rect={field0:-wing,field4:560,field8:width-wing,fieldc:height};
   const available=destination?world.nativeFrameMotion?.background:null;
   const capture=available&&waterPresentationTick!==null&&tick===waterPresentationTick+1?available:null;
   waterPresentationTick=available?tick:null;
   // Presentation owns its copies. Never retain a mutable native bitmap or
   // interpolate across a skipped update, room replacement or lighting change.
   const pixels=()=>{
    const from=heap.bytes(background.field94),stride=background.field1c,rowSize=width*3;
    const copy=new Uint8Array(rowSize*(height-rect.field4));
    for(let y=rect.field4;y<height;y++)copy.set(from.subarray((height-1-y)*stride,(height-1-y)*stride+rowSize),(y-rect.field4)*rowSize);
    shadeWeather?.(rect,copy);
    return copy;
   };
   let before=null;
   const changed=southSeasWater.update(waterClock.phase(tick),capture?()=>{before=pixels();}:undefined);
   if(changed){
    dirty(rect);
    if(capture)capture(destination,rect,before,pixels());
   }
  },
  wideRoomFrameComposed(){
   if(awaitingFrame&&!world.nativeAssetTrial){awaitingFrame=false;notify(key,revision,false,true);}
  },
  restoredWideRoomTimeAvailable:area=>Boolean(background&&area===previous.area&&room?.startsWith('p4-')&&wideRoomArtBase(room+'n')===room),
  updateRestoredWideRoomLighting(area){
   // The Test Pen temporarily replaces the current Area but has no home room fixtures.
   if(world.nativeAssetTrial||area!==world.global66a820||!room?.startsWith('p4-'))return;
   const next=lighting(room,area);
   if(key!==next){key=next;loading=enabled();awaitingFrame=false;notify(key,++revision);}
  },
  leaveWideRoom(){
   waveContact.retire();waterClock=null;
   regions.leave();
   lairs.restore();
   if(key===null)return;
   transition=enabled();loading=false;awaitingFrame=false;
   source=null;room=null;key=null;notify(null,++revision,transition);
  },
  enteringWideRoom(area){
   if(!transition)return;
   const container=area.field0?.module?.container,restored=restoredRoomsByContainer.get(container);
   const name=container?.match(/^Area\/(.+)\.env$/i)?.[1].replaceAll(' ','').toLowerCase();
   if(offered(name)||(restored&&world.restoredRoomSet?.[restored]))return;
   end(false,area);notify(null,++revision);
  },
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
  selectRoomBitmap:select,wideRoomActive:()=>Boolean(background&&!world.nativeAssetTrial),wideFamilyWindowActive:()=>Boolean(familyWindow),wideFamilyWindowNight:()=>Boolean(familyWindow&&key==='p4-familyroomn'),refreshWideFamilyWindow:refreshWindow,
  wideRoomBackground:()=>{if(world.nativeAssetTrial)return null;refreshWindow();return background;}
 }};
}
