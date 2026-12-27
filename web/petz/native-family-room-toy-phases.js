import {createNativePaintModule,NATIVE_PAINT_SLOTS} from './native-paint-module.js';
import {createNativePaintBrush} from './native-paint-brush.js';
import {createNativePaintCan} from './native-paint-can.js';
import {createNativeLegacySnowGlobe} from './native-legacy-snow-globe.js';
import {createNativeLegacyVacuum} from './native-legacy-vacuum.js';
import {createNativeJackOLantern,NATIVE_JACK_O_LANTERN_SLOTS,nativeJackOLanternView} from './native-jack-o-lantern.js';
import {createNativeFleaCircus} from './native-flea-circus.js';
import {createNativeFishFood} from './native-fish-food.js';
import {createNativeGoldfishBowl} from './native-goldfish-bowl.js';
import {createNativeGoldfish} from './native-goldfish.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativeLegacyFeeder,isNativeLegacyFeederTable,isNativeLegacyFeederHostTable,NATIVE_LEGACY_FEEDER_SLOTS} from './native-legacy-feeder.js';
import {createNativeBugBarn} from './native-bug-barn.js';
import {createNativeMedicineBottle,NATIVE_MEDICINE_BOTTLE_SLOTS} from './native-medicine-bottle.js';
import {createNativeXmasTree,NATIVE_XMAS_TREE_SLOTS} from './native-xmas-tree.js';
import {createNativeXmasBox,NATIVE_XMAS_BOX_SLOTS} from './native-xmas-box.js';
import {createNativeXmasDecoration,NATIVE_XMAS_DECORATION_SLOTS} from './native-xmas-decoration.js';
import {createNativeLegacyDogbed,NATIVE_DOGBED_SLOTS} from './native-legacy-dogbed.js';
import {createNativeLegacySkateboard} from './native-legacy-skateboard.js';
import {createNativeSpriteCarpet} from './native-sprite-carpet.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {createNativeLegacyEasterEgg} from './native-legacy-easter-egg.js';
import {createNativeSurprise,NATIVE_SURPRISE_KINDS} from './native-surprise.js';
import {createNativeSimpleClock,isNativeSimpleClockTable,isNativeSimpleClockHostTable,NATIVE_SIMPLE_CLOCK_SLOTS} from './native-simple-clock.js';
import {createNativePropellerPlane} from './native-propeller-plane.js';
import {createNativeRedToyCarUpdate} from './native-red-toy-car-update.js';
import {createNativeLegacyMenorah} from './native-legacy-menorah.js';
import {createNativeTumbleweed} from './native-tumbleweed.js';
import {createNativeDesertTortoise} from './native-desert-tortoise.js';
import {createNativeBirdFeeder,isNativeBirdFeederTable,NATIVE_BIRD_FEEDER_SLOTS} from './native-bird-feeder.js';
import {createNativeBalloon,NATIVE_BALLOON_SLOTS} from './native-balloon.js';
import {createNativeCircusCannon,NATIVE_CIRCUS_CANNON_SLOTS} from './native-circus-cannon.js';
import {createNativeConfettiBall,NATIVE_CONFETTI_BALL_SLOTS} from './native-confetti-ball.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeSpriteStool,NATIVE_STOOL_SLOTS} from './native-sprite-stool.js';
import {createNativeSled} from './native-sled.js';
import {createNativeTreasureChest} from './native-treasure-chest.js';
import {createNativeSalonToys} from './native-salon-toys.js';
import {createNativeSpriteSeed} from './native-sprite-seed.js';
import {createNativeSpriteWateringCan} from './native-sprite-watering-can.js';
import {createNativeSpriteFlowers} from './native-sprite-flowers.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeSpriteHole} from './native-sprite-hole.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {NATIVE_PET_SCENE_PREDICATE,createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeBallzWhiskers} from './native-ballz-whiskers.js';
import {createNativePictureFrameBitmap} from './native-picture-frame-bitmap.js';
import {createNativeFamilyRoomPictureFrame} from './native-family-room-picture-frame.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE} from './native-texture-bitmap.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable,isNativePictureFrameHostTable} from './native-family-room-picture-frame.js';
import {runNativeAlpoInputPhase} from './native-alpo-update-phases.js';
import {runNativeAlpoHistoryPhase} from './native-pet-update-phases.js';
import {createNativePetUpdate,runNativeAlpoUpdate} from './native-pet-update.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeYellowCatDancer} from './native-yellow-cat-dancer.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeToySnakeBasket} from './native-toy-snake-basket.js';
import {createNativeFlute} from './native-flute.js';
import {createNativeToyGenieLamp} from './native-toy-genie-lamp.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeSpriteShel,nativeSpriteShelSparkles,nativeSpriteShelRolls} from './native-sprite-shel.js';
import {createNativeToyNightLight,isNativeNightLightTable,isNativeNightLightHostTable} from './native-toy-night-light.js';

// The simple clock constructs a phase dispatcher for each draw. Its two
// hands share the same stateless native raster in each world.
const clockRasters=new WeakMap();
function clockRaster(world){
 let raster=clockRasters.get(world);
 if(raster===undefined){raster=createNativeBallzWhiskers(world).raster;clockRasters.set(world,raster);}
 return raster;
}

const SIMPLE_UPDATE_KINDS=new Set(['jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','xmastree','xmasbox','xmasornament','easterbasket','wwfind','post','shel','clot','hole','coalbag','coal','tbox','food','crumb','hotc','spra']);
const DRAW_BOUNDS_KINDS=new Set(['jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','xmastree','xmasbox','xmasornament','xmaslight','bugbarn','legacyroach','legacyglobe','vacuum','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','coalbag','coal','chest','brush','tbox','snkb','glmp','bask','shel','clot','treat','food','crumb','bowl','hotc','spra','mist','musicbox','seed','wcan','bfly','danc','ppom']);
const DRAW_ALPO_KINDS=new Set(['jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','xmastree','xmasbox','xmasornament','xmaslight','bugbarn','legacyroach','legacyglobe','vacuum','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','coalbag','coal','pillow','post','brush','tbox','snkb','glmp','shel','clot','treat','food','crumb','hotc','spra','mist','seed','wcan','bfly','ppom']);

// Canonical module Host tables select native bodies independently of live root changes.
export function createNativeFamilyRoomToyPhases(world,updateScenePhase){
 let filmstripFrames,filmstripPlayback,framePoints,backgroundPhases,toyUpdateVirtuals,worldFrameOutput,sceneQuery,toyDrawing,petDrawing,textureDrawing,pictureFrameBitmap,pictureFrame,simpleClock,spriteBowl,spriteBask,toyNightLight,spriteHole,spriteSeed,spriteFlowers,spriteTreatBox,spriteSpray,yellowCatDancer,musicBox,toySnakeBasket,flute,toyGenieLamp,spriteShel,salonToys,birdFeeder,spriteWateringCan,jackOLanternDefault,jackOLanternDispatch;
 const frameRefs=new WeakMap();
 const toyVirtuals=()=>toyUpdateVirtuals??=createNativeToyUpdateVirtuals(world);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Family Room toy phases require ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Family Room toy phases require synchronous ${name}.`);return r;};
 const use=(name,f,...args)=>world[name]===undefined?f(...args):call(name,...args);
 const nil=v=>v===null||v===0;
 const dispatch=(actor,table,slot,...args)=>{
  if(world.invokeNativeFamilyRoomToyUpdateVirtual!==undefined)return call('invokeNativeFamilyRoomToyUpdateVirtual',actor,table,slot,...args);
  if(slot===0x28){const source=(framePoints??=createNativeFramePointVirtuals(world)).invoke(actor,table,slot),rect={};for(const [field,name] of [['field0','left'],['field4','top'],['field8','right'],['fieldc','bottom']])Object.defineProperty(rect,field,{get:()=>source[name],set:value=>{source[name]=value;}});return rect;}
  const kind=nativeFamilyRoomToyKind(table);
  if(isNativeSimpleClockTable(table)&&NATIVE_SIMPLE_CLOCK_SLOTS.includes(slot))return (simpleClock??=createNativeSimpleClock(world,dispatch)).invoke(actor,table,slot,...args);
  if((kind||isNativePictureFrameTable(table))&&slot===0x2a4)return (backgroundPhases??=createNativeFamilyRoomBackgroundPhases(world)).sound(actor,...args);
  if(slot===0x2a8&&((kind==='clock'&&(args[0]===5||args[0]===7))||(kind==='brush'&&args[0]===5)||(kind==='post'&&args[0]===8)||(isNativePictureFrameTable(table)&&args[0]===5)))return soundEvent(actor,kind||'picture',...args);
  return toyVirtuals()(actor,table,slot,...args);
 };
 const child=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 function soundEvent(actor,kind,event){
  const size=kind==='clock'?40:20,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeFamilyRoomToySoundStackBytes',actor,size);if(!(bytes instanceof Uint8Array)||bytes.length!==size)throw Error('Native toy sound requires exact automatic bytes.');const raw=heap.registerStackStorage(bytes),out=createNativeHeapRecordViews(heap,raw).record(kind==='clock'&&event===5?20:0,20);
  try{const table=actor.execution.field0;let index=0;if(event===5||kind==='post'){const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native toy sound requires CRT rand.');index=(n>>2)%(kind==='post'?8:kind==='brush'?4:3);if(kind==='clock')index++;}const result=dispatch(actor,table,0x2a4,out,index,0,100,0,0);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }

 const base=actor=>use('runNativeFamilyRoomToyBaseUpdate',a=>runNativeAlpoUpdate(a,world,updateScenePhase),actor);
 function clock(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeClockUpdateStackBytes',actor,24);if(!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native Clock update requires24 automatic bytes.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),rect=views.record(4,20),data=new DataView(heap.bytes(actor).buffer,heap.bytes(actor).byteOffset,heap.bytes(actor).byteLength),getWord=o=>data.getInt16(o,true),putWord=(o,v)=>data.setInt16(o,v,true);
  const own=createNativeHeapRecordViews(heap,heap.owner(actor)),rectangle=(film,index)=>use('getNativeClockUpdateRectangle',(f,n)=>(filmstripFrames??=createNativeFilmstripFrames(world)).rectangle(f,rect,n),film,index);
  try{
   base(actor);child(actor,0x48,own.record(0x3c68,16),1);child(actor,0x1f8);
   if(nil(child(actor,0x21c))){
    if(s.field3c98>0){if(s.field3c98%13===0)child(actor,0x2a8,7,-1);s.field3c98=(s.field3c98-1)|0;}
    if((s.field3c24.field112<<16>>16)>=getWord(0x3c78)){
     putWord(0x3c7c,getWord(0x3c7c)+1);const divisor=s.field3c80|0;if(divisor===0)throw Error('Native Clock IDIV by zero.');putWord(0x3c7c,getWord(0x3c7c)%divisor);
     if(getWord(0x3c7c)===0)child(actor,0x2a4,rect,4,0,100,0,0);
     const firstFilm=s.field3c24,first=rectangle(firstFilm,firstFilm.field112),left=first.field0,top=first.field4,bounds=child(actor,0x28),dx=(bounds.field0-left)|0,dy=(bounds.field4-top)|0,frame=rectangle(s.field3c24,(getWord(0x3c7a)+getWord(0x3c7c))&65535),target=own.record(0x3c84,16);
     target.field0=frame.field0;target.field8=frame.field8;target.field4=frame.field4;target.fieldc=frame.fieldc;target.field0=(target.field0+dx)|0;target.field4=(target.field4+dy)|0;target.field8=(target.field8+dx)|0;target.fieldc=(target.fieldc+dy)|0;child(actor,0x48,target,1);
     const time=call('nextUnixTime',null);views.record(0,4).field0=time;const tm=call('localtime',heap.bytes(raw,0,4)),read=o=>{const mem=nativeRuntimeMemoryFor(tm);if(mem){const b=mem.bytes(tm);return new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);}return tm[`field${o.toString(16)}`]|0;};
     if(read(4)%15!==0)data.setUint8(0x3c94,1);
     else if(data.getUint8(0x3c94)){
      const callback=world.selectNativeClockUpdateFrame,select=(film,name)=>callback===undefined?(filmstripPlayback??=createNativeFilmstripPlayback(world)).selectNamed(film,name):callback.call(world,film,name);
      data.setUint8(0x3c94,0);s.field3c98=13;select(s.field3c24,'BirdA');
      if(read(4)%60===0){const hour=read(8)%12,count=hour===0?11:hour-1;for(let i=0;i<count;i++){s.field3c98=(s.field3c98+13)|0;select(s.field3c24,'BirdA');}}
      select(s.field3c24,'HangingA');
     }
    }
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function brush(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeBrushUpdateStackBytes',actor,28);if(!(bytes instanceof Uint8Array)||bytes.length!==28)throw Error('Native Brush update requires28 automatic bytes.');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);const vector=v.record(0,12),predViews=createNativeHeapRecordViews(heap,raw);for(const n of [12,16,20])predViews.pointers.add(n);const predicate=predViews.record(12,16),predicates=worldFrameOutput??=createNativeWorldFrameOutput(world);let pred=false;
  vector.field0=null;vector.field4=0;vector.field8=0;
  try{const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Brush PetzNew failed.'),{nativeCode:error.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;
   base(actor);const stack=s.field3c24.field114;
   if((stack.field90|0)<=(stack.field98|0)&&!nil(child(actor,0x21c))){
    const holder=child(actor,0x21c);if(world.global66a338===undefined)throw Error('Native Brush update requires global66a338.');
    if(holder===world.global66a338||!nil(s.field3320)){
     predicates.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;pred=true;
     use('enumerateNativeBrushPets41b990',(scene,out,filter,flags)=>(sceneQuery??=createNativeSceneCandidateQuery(world)).query(scene,out,filter,flags),world.global66a820,vector,predicate,0,0);
     pred=false;predicates.destroyPredicate(predicate);
     for(let i=0;i<(vector.field4|0);i++){
      const target=heap.pointerWords(vector.field0)[i];if(target===child(actor,0x21c))continue;
      const other=child(target,0x28),own=child(actor,0x28);
      if(own.field0<other.field8&&own.field4<other.fieldc&&own.field8>other.field0&&own.fieldc>other.field4){
       use('selectNativeFamilyRoomToyFrame',(f,n)=>(filmstripPlayback??=createNativeFilmstripPlayback(world)).selectNamed(f,n),s.field3c24,'UsedA');child(actor,0x2a8,5,-1);
      }
     }
    }
   }
   child(actor,0x1f8);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(pred)predicates.destroyPredicate(predicate);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 function invokeHost(actor,table,slot,...args){
  const kind=nativeFamilyRoomToyHostKind(table),picture=isNativePictureFrameHostTable(table);
  if(!kind&&!picture)return call('invokeUnknownNativeFamilyRoomToyHostPhase',actor,table,slot);
  if(isNativeLegacyFeederHostTable(table)&&slot===4)return createNativeLegacyFeeder(world,dispatch).runAlways(actor,a=>runNativeAlpoHistoryPhase(a,world,updateScenePhase));
  if(isNativeLegacyFeederHostTable(table)&&slot===8)return createNativeLegacyFeeder(world,dispatch).runUpdate(actor,base);
  if(slot===0&&kind==='xmasbox')return createNativeXmasBox(world,dispatch).runClicks(actor,()=>runNativeAlpoInputPhase(actor,world,updateScenePhase,toyVirtuals()));
  if(slot===8&&kind==='jackolantern')return (world.invokeNativeFamilyRoomToyUpdateVirtual===undefined?(jackOLanternDefault??=createNativeJackOLantern(world,undefined)):(jackOLanternDispatch??=createNativeJackOLantern(world,dispatch))).runUpdate(actor,base);
  if(slot===8&&kind==='fleacircus')return createNativeFleaCircus(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);});
  if(slot===8&&(kind==='paintcan'||kind==='paintbrush'))return(kind==='paintcan'?createNativePaintCan:createNativePaintBrush)(world,dispatch).runUpdate(actor,base);
  if(kind==='paintcan'&&slot===0x14)return createNativePaintCan(world,dispatch).moveInside(actor,...args);
  if(kind==='paintcan'&&slot===0x1c)return createNativePaintCan(world,dispatch).fill(actor,...args);
  if(NATIVE_SURPRISE_KINDS.includes(kind)&&(slot===8||(kind==='surprise'&&[0,0x14,0x1c].includes(slot)))){const api=createNativeSurprise(world,dispatch); //Sprite_Pres 4a0db0/4a0ea0/4a1050, Pres_W1 10002480, Bubble Maker 10001fb0, bubble 10001740, lid ToySprite 58bd00
   if(slot===0)return api.runClicks(actor,()=>runNativeAlpoInputPhase(actor,world,updateScenePhase,toyVirtuals()));
   if(slot===0x14)return api.moveInside(actor,...args);if(slot===0x1c)return api.fillOnce(actor,...args);
   if(kind==='surprise')return api.runUpdate(actor,base);if(kind==='bubblemaker')return api.makerUpdate(actor,base);if(kind==='bubble')return api.bubbleUpdate(actor,base);base(actor);return child(actor,0x1f8);}
  if(slot===0x14&&kind==='goldfishbowl')return createNativeGoldfishBowl(world,dispatch).moveInside(actor,...args);
  if(slot===8&&(kind==='fishfood'||kind==='goldfishbowl'||kind==='goldfish'))return(kind==='fishfood'?createNativeFishFood:kind==='goldfishbowl'?createNativeGoldfishBowl:createNativeGoldfish)(world,dispatch).runUpdate(actor,a=>{base(a);if(kind!=='goldfish')child(a,0x1f8);});
  if(slot===0x14&&kind==='vase')return createNativeMarbleVase(world,dispatch).moveInside(actor,...args);
  if(slot===0x14&&kind==='xmasbox')return createNativeXmasBox(world,dispatch).moveInside(actor,...args);
  if(slot===8&&kind==='xmaslight')return createNativeXmasDecoration(world,dispatch).runLightUpdate(actor,()=>base(actor));
  if(slot===4&&kind==='legacyglobe')return createNativeLegacySnowGlobe(world,dispatch).runAlways(actor,a=>runNativeAlpoHistoryPhase(a,world,updateScenePhase),table.module);
  if(slot===8&&kind==='legacyglobe')return createNativeLegacySnowGlobe(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);});
  if(slot===4&&kind==='dogbed')return createNativeLegacyDogbed(world,dispatch).runAlways(actor,a=>runNativeAlpoHistoryPhase(a,world,updateScenePhase));
  if(slot===4&&kind==='vacuum')return createNativeLegacyVacuum(world,dispatch).runAlways(actor,a=>runNativeAlpoHistoryPhase(a,world,updateScenePhase)); //Vacuum Host+4 14e0: AlpoSprite::RunAlways first
  if(slot===8&&kind==='vacuum')return createNativeLegacyVacuum(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);}); //Vacuum Host+8 12e0: ToySprite::RunUpdate first
  if(slot===8&&(kind==='bugbarn'||kind==='legacyroach'))return createNativeBugBarn(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);},table.module);
  if(slot===8&&kind==='medicine')return createNativeMedicineBottle(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);});
  if(slot===8&&kind==='dogbed')return createNativeLegacyDogbed(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='skateboard')return createNativeLegacySkateboard(world,dispatch).runUpdate(actor,base); //Skateboard Host+8 1cf0: AlpoSprite::RunUpdate first
  if(slot===0&&kind==='carpet')return createNativeSpriteCarpet(world,dispatch).runClicks(actor,a=>runNativeAlpoInputPhase(a,world,updateScenePhase,toyVirtuals()));
  if(slot===8&&kind==='carpet')return createNativeSpriteCarpet(world,dispatch).runUpdate(actor,base);
  if(slot===0&&kind==='musicbox')return (musicBox??=createNativeMusicBox(world,dispatch)).runClicks(actor,a=>runNativeAlpoInputPhase(a,world,updateScenePhase,toyVirtuals())); //Music Box 1a10
  if(slot===0&&kind==='cannon')return createNativeCircusCannon(world,dispatch).runClicks(actor);
  if(slot===8&&kind==='balloon')return createNativeBalloon(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);});
  if(slot===8&&kind==='cannon')return createNativeCircusCannon(world,dispatch).runUpdate(actor,base);
  if(slot===0x14&&kind==='cannon')return createNativeCircusCannon(world,dispatch).moveInside(actor,...args);
  if(slot===0&&kind==='chest')return createNativeTreasureChest(world,dispatch).runClicks(actor,a=>runNativeAlpoInputPhase(a,world,updateScenePhase,toyVirtuals()));
  if(slot===0&&kind==='glmp')return (toyGenieLamp??=createNativeToyGenieLamp(world,dispatch)).runClicks(actor,a=>runNativeAlpoInputPhase(a,world,updateScenePhase,toyVirtuals())); //Genie Lamp 10001820
  if(slot===0)return runNativeAlpoInputPhase(actor,world,updateScenePhase,toyVirtuals());
  if(slot===0x14&&kind==='easterbasket')return createNativeLegacyEasterBasket(world,dispatch).moveInside(actor,...args);
  if(slot===4&&kind==='easteregg')return createNativeLegacyEasterEgg(world,dispatch).runAlways(actor,a=>runNativeAlpoHistoryPhase(a,world,updateScenePhase));
  if(slot===8&&kind==='easteregg')return createNativeLegacyEasterEgg(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);});
  if(slot===4&&kind==='hole'){const result=runNativeAlpoHistoryPhase(actor,world,updateScenePhase);(spriteHole??=createNativeSpriteHole(world)).afterHostHistory(actor);return result;} //49bc90
  if(slot===4&&kind==='seed'){const result=runNativeAlpoHistoryPhase(actor,world,updateScenePhase);(spriteSeed??=createNativeSpriteSeed(world,dispatch)).afterHistory(actor);return result;} //4a1f90
  if(slot===4&&kind==='bowl'&&table.module?.container==='Toyz/Flowers.toy'){const result=runNativeAlpoHistoryPhase(actor,world,updateScenePhase);(spriteFlowers??=createNativeSpriteFlowers(world,dispatch)).flowerAfterHistory(actor);return result;} //Flowers 10002730
  if(slot===4&&kind==='bowl'){const result=runNativeAlpoHistoryPhase(actor,world,updateScenePhase);(spriteBowl??=createNativeSpriteBowl(world,dispatch)).afterHistory(actor);return result;} //494a50
  if(slot===4)return runNativeAlpoHistoryPhase(actor,world,updateScenePhase);
  if(slot===8&&kind==='plane')return createNativePropellerPlane(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='redcar')return createNativeRedToyCarUpdate(world,dispatch).runUpdate(actor,base); //Red Toy Car 10001750
  if(slot===8&&kind==='menorah')return createNativeLegacyMenorah(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='tumbleweed')return createNativeTumbleweed(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='tortoise')return createNativeDesertTortoise(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='confetti')return createNativeConfettiBall(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='stol')return createNativeSpriteStool(world,dispatch).runUpdate(actor,a=>{base(a);child(a,0x1f8);});
  if(slot===8&&kind==='sled')return createNativeSled(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='chest')return createNativeTreasureChest(world,dispatch).runUpdate(actor,base);
  if(slot===8&&kind==='snkb')return (toySnakeBasket??=createNativeToySnakeBasket(world)).runUpdate(actor,base,child); //Snake Basket 100013e0
  if(slot===8&&kind==='flute')return (flute??=createNativeFlute(world,dispatch)).runUpdate(actor,base,child); //Flute 10001890
  if(slot===8&&kind==='glmp')return (toyGenieLamp??=createNativeToyGenieLamp(world,dispatch)).runUpdate(actor,base,child); //Genie Lamp 10001760
  if(slot===8&&kind==='shel'&&nativeSpriteShelRolls(actor.execution.field0))return (spriteShel??=createNativeSpriteShel(world,dispatch)).runRollingUpdate(actor,base); //port: unused Skull rolling art
  if(slot===8&&kind==='shel'&&nativeSpriteShelSparkles(actor.execution.field0))return (spriteShel??=createNativeSpriteShel(world,dispatch)).runUpdate(actor,base); //jewel modules 100011e0
  if(slot===8&&kind==='bask')return (spriteBask??=createNativeSpriteBask(world,dispatch)).runUpdate(actor,base,child); //Sprite_Bask 493400
  if(slot===8&&kind==='brush'&&table.module.container==='Toyz/Towel.toy')return (salonToys??=createNativeSalonToys(world,dispatch)).runTowel(actor,base); //module10001110
  if(slot===8&&kind==='brush')return brush(actor);
  if(slot===8&&kind==='clock'&&table.module.container==='Toyz/Bird Feeder.toy')return (birdFeeder??=createNativeBirdFeeder(world,dispatch)).feederUpdate(actor,base);
  if(slot===8&&isNativeNightLightHostTable(table))return (toyNightLight??=createNativeToyNightLight(world,dispatch)).runUpdate(actor,base,child); //Cat/Paw Night Light 100015d0
  if(slot===8&&isNativeSimpleClockHostTable(table))return (simpleClock??=createNativeSimpleClock(world,dispatch)).runUpdate(actor,base);
  if(slot===8&&kind==='clock')return clock(actor);
  if(slot===8&&kind==='musicbox')return (musicBox??=createNativeMusicBox(world,dispatch)).runUpdate(actor,base); //Music Box 1cf0
  if(slot===8&&(picture||SIMPLE_UPDATE_KINDS.has(kind))){base(actor);return child(actor,0x1f8);}
  if(slot===8&&kind==='seed'){base(actor);return child(actor,0x1f8);} //ToySprite::RunUpdate
  if(slot===8&&kind==='wcan')return (spriteWateringCan??=createNativeSpriteWateringCan(world,dispatch)).runUpdate(actor,base); //4a5ed0
  if(slot===8&&kind==='bfly')return (spriteFlowers??=createNativeSpriteFlowers(world,dispatch)).butterflyUpdate(actor,base); //Flowers 10001860
  if(slot===8&&kind==='bowl'&&table.module?.container==='Toyz/Flowers.toy')return (spriteFlowers??=createNativeSpriteFlowers(world,dispatch)).flowerUpdate(actor,base); //Flowers 10002940
  if(slot===8&&kind==='mist')return (spriteSpray??=createNativeSpriteSpray(world,dispatch)).mistUpdate(actor,base); //4a31f0
  if(slot===8&&kind==='danc')return (yellowCatDancer??=createNativeYellowCatDancer(world,dispatch)).runUpdate(actor,base); //499370
  if(slot===8&&kind==='ppom')return (yellowCatDancer??=createNativeYellowCatDancer(world,dispatch)).pomUpdate(actor,base); //499010
  if(slot===8&&kind==='treat'){base(actor);const result=child(actor,0x1f8);(spriteTreatBox??=createNativeSpriteTreatBox(world,dispatch)).afterUpdate(actor);return result;} //Candy Hearts10001390
  if(slot===8&&kind==='bowl'){base(actor);(spriteBowl??=createNativeSpriteBowl(world,dispatch)).afterUpdate(actor);return child(actor,0x1f8);} //494bb0
  if(slot===8&&kind==='pillow'){
   base(actor);const s=actor.execution,stack=s.field3c24.field114;
   if((stack.field90|0)<=(stack.field98|0)&&!nil(child(actor,0x21c))){
    const holder=child(actor,0x21c);if(world.global66a338===undefined)throw Error('Native Pillow update requires global66a338.');
    if(holder===world.global66a338||!nil(s.field3320))use('selectNativeFamilyRoomToyFrame',(f,n)=>(filmstripPlayback??=createNativeFilmstripPlayback(world)).selectNamed(f,n),s.field3c24,'GrabbedA');
   }
   return child(actor,0x1f8);
  }
  return call('invokeUnknownNativeFamilyRoomToyHostPhase',actor,table,slot);
 }
 function clockHands(actor,destination){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeClockHandsStackBytes',actor,32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native Clock hands require32 automatic bytes.');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw),end=v.record(8,8),center=v.record(16,8);
  const half=x=>{x|=0;return ((x-(x>>31))|0)>>1;},round=x=>x>0?Math.floor(x+0.5):x<0?-Math.floor(-x+0.5):0;
  try{
   end.field0=call('nextUnixTime',null);const tm=call('localtime',heap.bytes(raw,8,4)),read=o=>{const mem=nativeRuntimeMemoryFor(tm);if(mem){const b=mem.bytes(tm);return new DataView(b.buffer,b.byteOffset,b.length).getInt32(o,true);}return tm[`field${o.toString(16)}`]|0;};
   const radius=(Math.trunc(((s.field3c70-s.field3c68)|0)/8)+1)|0,cx=half(s.field3c70+s.field3c68),cy=half(s.field3c74+s.field3c6c);center.field0=cx;center.field4=cy;
   const pi=()=>world.global669920===undefined?3.141592653589793:world.global669920,quarter=()=>world.global669910===undefined?1.5707963267948966:world.global669910;
   let angle=quarter()-((read(4)*pi())*2)*(1/60);end.field0=(cx+round((Math.cos(angle)*radius)*3))|0;
   angle=quarter()-((read(4)*pi())*2)*(1/60);end.field4=(cy-round((Math.sin(angle)*radius)*3))|0;
   const line=()=>world.drawNativeClockHand===undefined?clockRaster(world)(destination,center,end,244):call('drawNativeClockHand',destination,center,end,244);line();
   angle=quarter()-(((read(4)*(1/60)+read(8))*pi())*2)*(1/12);end.field0=(center.field0+round((Math.cos(angle)*radius)*2))|0;
   angle=quarter()-(((read(4)*(1/60)+read(8))*pi())*2)*(1/12);end.field4=(center.field4-round((Math.sin(angle)*radius)*2))|0;line();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function clockDraw(actor,clip,bounds,destination,flags){
  use('drawNativeFamilyRoomToyBase',(a,...args)=>(toyDrawing??=createNativeToyDrawing(world)).drawAlpo(a,...args),actor,clip,bounds,destination,flags);
  const table=actor.execution.field0;
  if(world.invokeNativeFamilyRoomToyUpdateVirtual!==undefined)call('invokeNativeFamilyRoomToyUpdateVirtual',actor,table,0x2ec,destination);
  else if(nativeFamilyRoomToyKind(table)==='clock')clockHands(actor,destination);
  else call('invokeUnknownNativeFamilyRoomToyDrawing',actor,table,0x2ec,destination);
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length),film=s.field3c24;
  if((film.field112<<16>>16)>=d.getInt16(0x3c78,true)){
   const index=(d.getUint16(0x3c7c,true)+d.getUint16(0x3c7a,true))&65535,rect=createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x3c84,16);
   return use('drawNativeFamilyRoomToyFilmstrip',(f,n,t,r,c,k)=>(textureDrawing??=createNativeTextureDrawing(world)).draw(f,n,t,r,c,k),film,index,destination,rect,rect,253);
  }
 }
 function pictureDraw(actor,clip,bounds,destination,flags){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePictureFrameDrawStackBytes',actor,32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native PictureFrame drawing requires32 automatic bytes.');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw),out=v.record(16,16),placed=v.record(0,16),api=pictureFrameBitmap??=createNativePictureFrameBitmap(world),bitmap=api.bitmap(actor,0x3ecc),surface=api.surface(bitmap);
  const rectangle=(target,table=surface.field0)=>{if(world.invokeNativePictureFrameSurfaceVirtual!==undefined)return call('invokeNativePictureFrameSurfaceVirtual',surface,table,0xc,target);if(table!==NATIVE_TEXTURE_BITMAP_SURFACE_VTABLE)return call('invokeUnknownNativePictureFrameSurfaceVirtual',surface,table,0xc,target);return (filmstripFrames??=createNativeFilmstripFrames(world)).rectangle(bitmap,target,0);};
  const half=x=>{x|=0;return ((x-(x>>31))|0)>>1;};
  try{
   const right=s.field3c70,left=s.field3c68,top=s.field3c6c,captured=surface.field0,width=(right-left)|0,height=(s.field3c74-top)|0,r=rectangle(out,captured),rw=(r.field8-r.field0)|0,rh=(r.fieldc-r.field4)|0;
   if(rw!==width||rh!==height)(pictureFrame??=createNativeFamilyRoomPictureFrame(world)).invoke(actor,s.field0,0x2f8);
   rectangle(placed);const pr=placed.field8,pl=placed.field0,pb=placed.fieldc,pcx=half(pl+pr),pcy=half(placed.field4+pb),actorLeft=s.field3c68,actorRight=s.field3c70,acx=half(actorRight+actorLeft),actorTop=s.field3c6c,acy=half(s.field3c74+actorTop),dx=(acx-pcx)|0,dy=(acy-pcy)|0;
   placed.field0=(placed.field0+dx)|0;placed.field4=(placed.field4+dy)|0;placed.field8=(placed.field8+dx)|0;placed.fieldc=(placed.fieldc+dy)|0;
   use('drawNativeFamilyRoomToyBase',(a,...args)=>(toyDrawing??=createNativeToyDrawing(world)).drawAlpo(a,...args),actor,clip,bounds,destination,flags);
   const shown=world.shadeWideRoomFixture?.(actor,bitmap,bitmap.field112)??bitmap;
   use('drawNativeFamilyRoomToyFilmstrip',(f,n,d,b,c,k)=>(textureDrawing??=createNativeTextureDrawing(world)).draw(f,n,d,b,c,k),shown,bitmap.field112,destination,placed,placed,-1);
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,table,slot,...args){
  const kind=nativeFamilyRoomToyKind(table);
  if((kind==='paintcan'||kind==='paintbrush')&&NATIVE_PAINT_SLOTS[kind==='paintcan'?'can':'brush'].includes(slot))return createNativePaintModule(world,dispatch).invoke(actor,table,slot,...args);
  const picture=isNativePictureFrameTable(table);
  if(!kind&&!picture)return call('invokeUnknownNativeFamilyRoomToyDrawing',actor,table,slot,...args);
  //48d230..48d24c: captured +74 with the same live RECT for clip and bounds.
  //Sprite_TBox, Sprite_Trea, Sprite_Food, Sprite_Crum, Sprite_Bowl and Sprite_HotC keep 48d230 like the brush.
  if(slot===0x70&&DRAW_BOUNDS_KINDS.has(kind)){const heap=nativeRuntimeMemoryFor(actor),owner=heap.owner(actor),offset=heap.bytes(actor).byteOffset-heap.bytes(owner).byteOffset,rect=createNativeHeapRecordViews(heap,owner).record(offset+0x140,16);return invoke(actor,table,0x74,rect,rect,...args);}
  if(slot===0x120){let ref=frameRefs.get(actor);if(!ref){ref=createNativeFrameReference(actor,world);frameRefs.set(actor,ref);}return ref.advanceToNextBallState(Boolean(Number(args[0])&255));}
  if(slot===0x50){(petDrawing??=createNativePetDrawing(world)).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}
  if(slot===0x74&&isNativeBirdFeederTable(table))return (birdFeeder??=createNativeBirdFeeder(world,dispatch)).invokeFeeder(actor,table,slot,...args);
  if(slot===0x74&&isNativeNightLightTable(table))return (toyNightLight??=createNativeToyNightLight(world,dispatch)).draw(actor,...args); //Cat/Paw Night Light 10001b20
  if(slot===0x74&&isNativeSimpleClockTable(table))return (simpleClock??=createNativeSimpleClock(world,dispatch)).draw(actor,...args);
  if(slot===0x74&&kind==='clock')return clockDraw(actor,...args);
  if(slot===0x74&&kind==='musicbox')return (musicBox??=createNativeMusicBox(world,dispatch)).invoke(actor,table,slot,...args); //Music Box 2440
  if(slot===0x74&&picture)return pictureDraw(actor,...args);
  if(slot===0x74&&kind==='cannon')return createNativeCircusCannon(world,dispatch).draw(actor,...args);
  if(slot===0x74&&kind==='goldfishbowl')return createNativeGoldfishBowl(world,dispatch).draw(actor,...args);
  if(slot===0x74&&kind==='vase')return createNativeMarbleVase(world,dispatch).draw(actor,...args);
  if(slot===0x74&&kind==='chest')return createNativeTreasureChest(world,dispatch).draw(actor,...args);
  if(slot===0x74&&kind==='bask')return (spriteBask??=createNativeSpriteBask(world,dispatch)).draw(actor,...args); //Sprite_Bask 493ac0
  if(slot===0x74&&kind==='surprise')return createNativeSurprise(world,dispatch).draw(actor,...args); //Sprite_Pres 4a19d0
  if(slot===0x74&&kind==='danc')return (yellowCatDancer??=createNativeYellowCatDancer(world,dispatch)).draw(actor,...args); //Sprite_Danc 499cf0
  if(slot===0x74&&DRAW_ALPO_KINDS.has(kind))return (toyDrawing??=createNativeToyDrawing(world)).drawAlpo(actor,...args);
  if(slot===0x74&&kind==='hole')return (spriteHole??=createNativeSpriteHole(world)).draw(actor,...args);
  if(slot===0x74&&isNativeLegacyFeederTable(table))return createNativeLegacyFeeder(world,dispatch).draw(actor,...args);
  if(slot===0x74&&kind==='bowl')return (spriteBowl??=createNativeSpriteBowl(world,dispatch)).draw(actor,...args);
  return call('invokeUnknownNativeFamilyRoomToyDrawing',actor,table,slot,...args);
 }
 function* invokeHostTask(actor,table,slot){const kind=nativeFamilyRoomToyHostKind(table);if(slot===8&&kind==='mist')return yield*(spriteSpray??=createNativeSpriteSpray(world,dispatch)).mistUpdateTask(actor,base);if(slot===8&&(kind==='paintcan'||kind==='paintbrush'))return yield*(kind==='paintcan'?createNativePaintCan:createNativePaintBrush)(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(kind==='legacyglobe'){if(slot===4)return yield*createNativeLegacySnowGlobe(world,dispatch).runAlwaysTask(actor,a=>runNativeAlpoHistoryPhase(a,world,updateScenePhase),table.module);if(slot===8)return yield*createNativeLegacySnowGlobe(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);});}if(slot===8&&kind==='jackolantern')return yield*(world.invokeNativeFamilyRoomToyUpdateVirtual===undefined?(jackOLanternDefault??=createNativeJackOLantern(world,undefined)):(jackOLanternDispatch??=createNativeJackOLantern(world,dispatch))).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='fleacircus')return yield*createNativeFleaCircus(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);});if(slot===8&&(kind==='fishfood'||kind==='goldfishbowl'||kind==='goldfish'))return yield*(kind==='fishfood'?createNativeFishFood:kind==='goldfishbowl'?createNativeGoldfishBowl:createNativeGoldfish)(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(kind!=='goldfish')child(a,0x1f8);});if(isNativeLegacyFeederHostTable(table)&&slot===8)return yield*createNativeLegacyFeeder(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&(kind==='bugbarn'||kind==='legacyroach'||kind==='legacyglobe'))return yield*createNativeBugBarn(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);},table.module);if(slot===8&&kind==='medicine')return yield*createNativeMedicineBottle(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);});if(slot===8&&kind==='xmaslight')return yield*createNativeXmasDecoration(world,dispatch).runLightUpdateTask(actor,()=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),actor));if(slot===8&&kind==='vacuum')return yield*createNativeLegacyVacuum(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);});if(slot===8&&kind==='dogbed')return yield*createNativeLegacyDogbed(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='skateboard')return yield*createNativeLegacySkateboard(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='carpet')return yield*createNativeSpriteCarpet(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='easteregg')return yield*createNativeLegacyEasterEgg(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);});if(slot===8&&isNativeSimpleClockHostTable(table))return yield*(simpleClock??=createNativeSimpleClock(world,dispatch)).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='plane')return yield*createNativePropellerPlane(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='redcar')return yield*createNativeRedToyCarUpdate(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='menorah')return yield*createNativeLegacyMenorah(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&(kind==='tumbleweed'||kind==='tortoise'))return yield*(kind==='tumbleweed'?createNativeTumbleweed:createNativeDesertTortoise)(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='clock'&&table.module.container==='Toyz/Bird Feeder.toy')return yield*(birdFeeder??=createNativeBirdFeeder(world,dispatch)).feederUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='balloon')return yield*createNativeBalloon(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);});if(slot===8&&kind==='cannon')return yield*createNativeCircusCannon(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='confetti')return yield*createNativeConfettiBall(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));if(slot===8&&kind==='stol')return yield*createNativeSpriteStool(world,dispatch).runUpdateTask(actor,function*(a){yield*resolveNativeTaskResultTask(use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));child(a,0x1f8);});if(slot===8&&kind==='sled')return yield*createNativeSled(world,dispatch).runUpdateTask(actor,a=>use('runNativeFamilyRoomToyBaseUpdate',r=>createNativePetUpdate(r,world,updateScenePhase).runAlpoUpdateTask(),a));return invokeHost(actor,table,slot);}
 return{invokeHostTask,invokeHost,invoke,virtual:dispatch,clock,pictureDraw,clockHands,clockDraw,brush,soundEvent};
}
