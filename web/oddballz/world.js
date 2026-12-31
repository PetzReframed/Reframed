// The playpen as the program runs it from a first start (milestone 6; ODDBALLZ.WAD, addresses are Ghidra
// selector:offset): the shelf with its crate of eggs, the one egg sprite, the funnel, the creature (in its egg until
// one hatches), the hand (cursor.js) and the pointer (input.js), stepped one WM_TIMER message at a time in the order of
// 11a0:407e mode 0 and drawn in the stage's order (1080:18ac, 1080:19f5). Everything here is plain data (numbers,
// strings, arrays) apart from the art it draws with, so a later milestone can save it.
import {createOddballzShell,sampleOddballzShell,oddballzPressed} from './input.js';
import {pointOddballzCreature} from './pointer.js';
import {pointOddballzGrubJar,pointOddballzPhysicalToy,sampleOddballzPhysicalFlags} from './grub-jar.js';
import {pointOddballzFlavorPicker,drawOddballzFlavorPicker} from './flavor-picker.js';
import {createOddballzLollipop,tickOddballzLollipop} from './lollipop.js';
import {tickOddballzDropper} from './dropper.js';
import {tickOddballzRoboPogo} from './robo-pogo.js';
import {tickOddballzBigMetalBall} from './big-metal-ball.js';
import {tickOddballzAtomicBall} from './atomic-ball.js';
import {tickOddballzPopBox,drawOddballzPopBox,oddballzPopBoxTells,pushOddballzPopBoxHead} from './pop-box.js';
import {tickOddballzMagnet} from './magnet.js';
import {tickOddballzFire,tickOddballzRaygun} from './fire.js';
import {tickOddballzSlimeFood} from './slime-food.js';
import {processOddballzCatEvents} from './cat-events.js';
import {createOddballzRayBullet,rayBulletPath,tickOddballzRayBullet} from './raygun.js';
import {createOddballzQuark,quarkPath,tickOddballzQuark} from './quark.js';
import {createOddballzBigMetalBall,createOddballzDropper,createOddballzFire,createOddballzFlavor,createOddballzLightSwitch,createOddballzJack,createOddballzRaygun,createOddballzSlimeFood,createOddballzMagnet,createOddballzMolecule,createOddballzWind,dirtyOddballzPhysicalOwner,playOddballzPhysicalSound,setOddballzPhysicalHolder,showOddballzPhysicalOwner,tickOddballzLightSwitch} from './physical-owner.js';
import {createOddballzJackHead} from './jack-head.js';
import {createOddballzShelfSound} from './shelf-sound.js';
import {initializeOddballzEggSound,initializeOddballzStageContents,initializeOddballzToyFactory} from './stage-contents.js';
import {checkCratePress,cleanupOddballzShelfToys,colourOddballzToyCopy,compactOddballzShelfControls,compactOddballzToyBounds,enableLegacyShelfButton,explainShelfSlot,oddballzEggTrayCount,oddballzShelfSlotRect,pointOddballzShelf,pointOddballzShelfButtons,refreshOddballzShelfPaint,refreshOddballzShelfFlavor,refreshOddballzShelfLollipop,tickOddballzShelfCovers,tickOddballzShelfHandEdges} from './shelf-contents.js';
import {createOddballzSnow,tickOddballzSnow} from './snow.js';
import {createOddballzTextTips,drawOddballzTextTips} from './text-tips.js';
import {createOddballzShelfPopup,requestOddballzShelfPopup,tickOddballzShelfPopup,drawOddballzShelfPopup} from './shelf-popup.js';
import {updateOddballzCatAttachment} from './cat-attachment.js';
import {initializeOddballzCatSound,initializeOddballzTrayVoices,playOddballzEggVoice} from './cat-sound.js';
import {updateOddballzPeriodicCat} from './cat-periodic.js';
import {pointOddballzFood,rebindOddballzFoodLookup,startOddballzFood,tickOddballzFood} from './food.js';
import {createOddballzCursor,setOddballzCursor,goOddballzCursor,playOddballzCursor,resetOddballzCursor,tickOddballzCursor,ODDBALLZ_CURSOR_RESOURCE} from './cursor.js';
import {createOddballzSprite,createOddballzEgg,createOddballzCrate,oddballzCrateRects,oddballzEggCrateRect,oddballzEggAtPoint,oddballzOnCrate,oddballzShelfRect,oddballzEggsAtHome,pointOddballzEgg,updateOddballzEgg,updateOddballzFunnel,
 putOddballzSpriteAway,setOddballzSpriteRect,spriteCenterHalf,moveOddballzSprite,pushOddballzSprite,updateOddballzSprite,stepOddballzFilmstrip,oddballzFilmstripSequenceLength,keepOddballzSpriteInside,openOddballzFunnel,oddballzFunnelX,ODDBALLZ_Z} from './egg.js';
import {changeOddballzGlobalMachine,createOddballzCat,startOddballzCat,tickOddballzCat,queueOddballzEvent,resetOddballzEmotionRecords,initializeOddballzCatFudgers,applyOddballzCatHeadLimits,ODDBALLZ_STATE} from './states.js';
import {createOddballzBallz,paintableBalls,resetOddballzPaint,saveOddballzPaint,snapshotOddballzPaint,restoreOddballzPaint,oddballzPaintFits} from './ballz.js';
import {completeOddballzLearnedBrain,createOddballzBrain} from './brain.js';
import {initializeOddballzCatSchedules} from './cat-calendar.js';
import {readOddballzScripts,createOddballzScriptSprite,loadOddballzScripts,clearOddballzScript,clearOddballzScriptLayer,createOddballzThrowMotion} from './script.js';
import {createUnloadedOddballzCreature,oddballzCreatureDrawing,publishOddballzCreatureRect} from './creature.js';
import {createOddballzScriptFudgers} from './fudger.js';
import {createOddballzCatSliderBank,initializeOddballzCatSliderBank,saveOddballzCatSliderValues} from './cat-sliders.js';
import {emptyOddballzLnzModel} from './lnz.js';
import {reconstructOddballzAgeModel,reconstructOddballzSameParentModel} from './model.js';
import {drawOddballzBallzFrame,prepareOddballzStageWhiskers} from './draw.js';
import {oddballzColourKey,oddballzColourLookup} from './art.js';
import {ODDBALLZ_SHELF_STRIP,ODDBALLZ_SHELF_TOYS,oddballzShelfPlace,oddballzShelfKeptInside,drawOddballzShelf,drawOddballzFrame,drawOddballzBackground,createOddballzSurface} from './playpen.js';
import {bindOddballzPopBoxTunes} from './pop-box-tunes.js';
import {bindOddballzToySettings} from './toy-settings.js';
import {restoreOddballzKeptColours,restoreOddballzKeptPlaypen} from './kept-playpen.js';
import {noticeOddballzCreatures} from './notice.js';
import {createOddballzCreatureView,createOddballzShellView,createOddballzUnitLookup,exchangeOddballzLooseEyes,oddballzUnitBusy,oddballzUnits,oddballzUnitWithCat,oddballzUnitWithEgg,rememberOddballzUnit,rememberOddballzUnitList,tellOddballzCreatures,ODDBALLZ_UNITS_LIMIT} from './units.js';
import {oddballzAttachedSprite,oddballzCopiesOf,oddballzMindToy,oddballzToyAtHome,oddballzToyOf,oddballzToyOffer,oddballzToySprites,oddballzToysLike,
 ODDBALLZ_COPY_SLOTS,ODDBALLZ_TOY_WAIT,ODDBALLZ_TOYS_MOST} from './toy-copies.js';
const s16=v=>(v<<16)>>16;
function createWalkingPoint(){
 const point=createOddballzSprite(6);point.shown=0;point.takeable=0;
 return point;
}
function resetVisitResponseIds(cat){
 // 10c0:1a22 invalidates the response word of each packet (+9265, +9273,
 // +9295). Source, event and countdown words retain their previous values.
 (cat.transformationPacket??=new Array(7))[2]=-1;
 cat.field9273=-1;
 cat.field9295=-1;
}
function initializeWorldCatSliders(w){
 const date=w.shell.openingDate;
 const {eggTray:tray,eggSlot:slot}=w.shell;
 const {lastAge,awayOverTwoDays}=initializeOddballzCatSliderBank(w.cat.sliders,w.cat.being.model,{
  ...w.catProfile,random:w.random,retail:w.retail,tray,slot,date
 });
 // 1a22 writes the three date rows during setup. Row 20 stays at its
 // previously saved age until 1913 checkpoints the live slider bank.
 if(tray>=0&&slot>=0){
  const values=date.map((value,i)=>[55+i,value]);
  w.scene.rememberCreatureDefaults?.({tray,slot,values:[...values,...w.cat.sliders.map((slider,i)=>[6+i,slider.value])]});
  w.scene.writeCreatureProfile?.({tray,slot,values});
 }
 w.cat.lastAge=lastAge;
 w.cat.awayOverTwoDays=awayOverTwoDays;
 // 10c0:1a22 clears the sampling state before a new creature takes input.
 w.cat.field93ab=w.cat.field93d9=w.cat.field93d5=w.cat.field93d7=w.cat.field917b=0;
 w.cat.field9465=0;w.cat.field9467=0;w.cat.field946b=0;
 // 1a22 → 1118:217f compares the active LNZ's OddLove name with the
 // original registered TAG names. Player-edited pet names belong to the profile.
 const partner=w.cat.being.model.oddLoveBreedName;
 w.cat.hasOddLovePartner=!!partner&&w.scene.eggs.some(egg=>(egg.name??w.scene.creatures?.get(egg.code)?.name)===partner);
 w.cat.oddLoveTicks=0xc4e;
 w.cat.cursorDirections??=new Int16Array(20);
 // 10c0:20d1/20e9 seeds the waypoint independently of the hatch position.
 w.cat.field93a5=Math.trunc(w.stage.width/2);
 w.cat.field93a7=Math.trunc(w.stage.height/2);
 w.cat.targetType=0;
 w.cat.field94b1=0;
 w.cat.field94b5=0; // 10c0:217d clears the separate walking target.
 w.cat.field917f=0; // 10c0:1a22 allows the incoming creature to react to loose Grubs again.
 w.cat.field94b7=0;
 w.cat.field94ed=0;
 w.cat.field94f1=0;
 w.cat.field94f5=0;
 w.cat.field94bb=0;
 w.cat.field94c1=0;w.cat.field94c3=0;w.cat.field94c5=0; // 10c0:237d..2391, last examined toy.
 // 10c0:1a22 sets the navigation words before the creature's first idle choice.
 const approach=w.cat.approach??={};
 approach.target=5;approach.action=152;approach.repeats=2;approach.mode=1;
 w.cat.field9455=0;
 w.cat.field9211=0; // 10c0:1a22 starts each creature with its temporary coat inactive.
 w.cat.field921d=w.cat.being.model.grubLove;
 w.cat.field921f=w.cat.being.model.numTricks;
 w.cat.field9221=w.cat.being.model.favoriteToy;
 w.cat.field9223=w.cat.being.model.favoriteFlavor;
 w.cat.field9225=w.cat.being.model.poisonFlavor;
 w.cat.field9227=w.cat.being.model.clumsiness; // 10c0:22c1 copies the active LNZ value when the Cat is initialized.
 // 10c0:1a22 copies +246d into the five inline selectors at Cat +9213.
 (w.cat.farminatorSwitches??=new Int16Array(5)).set(w.cat.being.model.farminatorSwitches);
 initializeOddballzCatSchedules(w.cat);
 if(w.scene.catSoundTables)initializeOddballzCatSound(w);
 // 10c0:1a22 calls ScriptSprite +9c on layers 0, 1 and 2 during each hatch reload.
 const {sprite,body}=w.cat.being;
 for(let layer=0;layer<3;layer++)clearOddballzScriptLayer(sprite,layer,body);
 sprite.reverseTrack=0; // 10c0:2480 clears ScriptSprite +26dd after the layers.
 // Its next call, Cat +238 (10e0:2a2b), empties the ten event slots before +214.
 w.cat.events.fill(-1);
 // The Cat's +214 countdown and calendar also run in a compact Brain stage.
 // Its optional Snow counter and Light Switch are handled at their use sites.
 if((w.legacyCreatureStage&&w.processCatEvents)||(w.scene.stageContents&&(!w.retail||w.scene.stageContents.shelf?.snow))){
  w.cat.field9199=129;
  w.cat.field920f=10;
  updateOddballzPeriodicCat(w);
 }
}
// The creature's set-up (10c0:07fa, 0fcf) for one unit. w is the unit's view (units.js); on is where the unit's own
// parts are kept: the world for the first unit, whose parts are the world's as before, the view itself for another.
function createCreatureBody(w,on=w){
 const {scene,random}=w;
 if(scene.header||scene.animations){
  // 07fa constructs the embedded XSliders once. Their clock uses the
  // browser session's elapsed milliseconds in the native 17 ms units.
  const cat=w.cat,integers=w.sessionProfiles.integers;
  cat.sliders=createOddballzCatSliderBank(()=>Math.trunc((performance.now()>>>0)/17));
  for(const [field,i] of [['fear',7],['age',14]])Object.defineProperty(cat,field,{
   enumerable:true,configurable:true,get(){return cat.sliders[i].value;},set(value){cat.sliders[i].setValue(value);}
  });
  on.catProfile={
   readProfileInt(id,fallback,tray,slot){return integers.get(`${tray}/${slot}/${id}`)??fallback;},
   writeProfileInt(id,value,tray,slot){integers.set(`${tray}/${slot}/${id}`,s16(value));},
   onInvalidProfileSlot(){w.note('invalid profile slot',w.shell.eggTray,w.shell.eggSlot);}
  };
 }
 on.catSprite=createOddballzScriptSprite(random);
 //0fcf builds the real hidden body from constructor defaults and common
 //animation resources before any egg is loaded. Shelf-only bundles do not
 //have those resources and retain their explicit no-creature boundary.
 if(scene.header||scene.animations){
  if(!scene.header||typeof scene.animations!=='function')throw Error('The hidden creature requires the common header and animations.');
  const model=emptyOddballzLnzModel();w.catSprite.fudgers=createOddballzScriptFudgers();
  w.cat.being=createUnloadedOddballzCreature({model,ballz:createOddballzBallz(scene.header,model),header:scene.header,animations:scene.animations,
   random,stage:w.stage,scene:scene.drawing,sprite:w.catSprite,physicalOwner:w.cat});
  w.cat.scaleBounds=model.scaleBounds;
 }
}
// The rest of 0fcf once the unit's routines are bound (bindCreature).
function prepareCreature(w){
 // 0fcf:123c runs 1a22 before the response resets at 21e1 and 23f5.
 if(w.cat.being)initializeWorldCatSliders(w);
 w.cat.field946d=0;if(w.cat.being){w.cat.ageTicks=0;w.cat.field93e5=0;w.cat.field920d=-1;}
 resetVisitResponseIds(w.cat);resetOddballzEmotionRecords(w);
 if(w.cat.being){
  const being=w.cat.being;being.body.resolveSprite=w.resolveSprite;being.body.throwMotion=createOddballzThrowMotion(w.catSprite,w.physicalPointer);
  being.body.updateAttachment=()=>updateOddballzCatAttachment(w);
  initializeOddballzCatFudgers(w.catSprite,being.model);clearOddballzScript(w.catSprite,2,being.body);
 }
}
// scene: what bundle.js loads (palette, shelf, eggs with their filmstrips, the background's tile, the funnel's
// filmstrip, the creatures that can hatch); random: the C library's stream (after the drawing surface's span tables).
// creatures: how many may be out at once (port addition, units.js): 1 as the original, at most 5.
// toyCopies: whether the Shelf hands out a toy again while that toy is out (port addition, toy-copies.js); without
// it each toy is the one sprite the original has.
export function createOddballzWorld(scene,stage,random,{readLocalTime=()=>new Date(),retainTrace=true,creatures=1,toyCopies=false}={}){
 const size={width:stage.width,height:stage.height},base=scene.shelf.named('ShlfA');
 const shell=createOddballzShell(size),hand=createOddballzCursor();
 // 11a8:098a captures three local date words in the shell. Every 10c0:1a22
 // compares the selected slot with those same words until the program reopens.
 const now=readLocalTime();
 shell.openingDate=[now.getDate(),now.getMonth()+1,now.getFullYear()-1900];
 const savedPaint=scene.creatureProfiles?.toyOptions?.get(0x32);
 // A smaller/older bundle may no longer carry a saved pattern index.
 if(Number.isInteger(savedPaint)&&savedPaint>=0&&savedPaint<16+(scene.colours?.patterns?.length??0))shell.field404=savedPaint;
 // 11a0:026a constructs the shared DS:82d0 owner and calls 1120:0063
 // before creating the stage sprites. Legacy bundles omit the defaults packet.
 const brain=scene.brainDefaults===undefined?null:createOddballzBrain(scene.brainDefaults,random);
 //DS24d6's179 percentage words start at0 and persist across creature loads.
 const world={scene,brain,readLocalTime,shapePercentages:new Int16Array(179),shapeDefaults:new Int16Array(179),stage:size,shell,physicalPointer:shell.physicalPointer,hand,random,held:0,grabWait:0,updates:0,retail:true,lightsOn:true,screenSaver:false,debugWord:0,trace:[],
  place:oddballzShelfKeptInside(size,oddballzShelfPlace(size,base,scene.creatureProfiles?.toyOptions?.get(1)),base),shelfWidth:base.width,
  crate:createOddballzCrate(scene.shelf,scene.eggs),funnel:createOddballzSprite(2),limboSprite:createOddballzSprite(4),cursorSprite:createOddballzSprite(5),cat:createOddballzCat({retainTrace}),catSprite:null};
 // Port addition (units.js). While its creature is the only one, the first unit is the world itself: the creature's
 // routines are given the world, as they always were, and one creature out costs an update nothing more. When a
 // second unit is made the first gets a view of its own (splitFirstUnit below), so that from then on "the room" and
 // "the first creature" are two objects. self is whichever of the two the first creature's bound routines use.
 let self=world;
 // units: the units in play; allUnits: every unit made, by its number; unitEntries: the entry each unit last put on
 // the crate's list of eggs out. Kept out of the world's enumerable fields, which stay plain data.
 // Slots and egg filenames belong to the playpen. A different unit can
 // hatch the same egg later even when browser storage is unavailable.
 Object.defineProperty(world,'sessionProfiles',{value:{
  integers:scene.creatureProfiles?.integers??new Map(),
  learned:scene.creatureProfiles?.learned??new Map(),
  paint:scene.creatureProfiles?.paint??new Map()
 }});
 Object.defineProperty(world,'units',{value:rememberOddballzUnitList([world]),writable:true,configurable:true});
 Object.defineProperty(world,'allUnits',{value:rememberOddballzUnitList([world]),writable:true,configurable:true});
 Object.defineProperty(world,'unitEntries',{value:[],writable:true,configurable:true});
 Object.defineProperty(world,'touchedCat',{value:null,writable:true,configurable:true});
 // Port addition (toy-copies.js): the option, and how many copies of toys were made (none without the option). The
 // sprites of each toy type are world.toys, listed where the stage makes them (stage-contents.js). toyWaits: for
 // each slot of the Shelf, the updates left before it gives a toy again. toyTurn: the copy whose update is running.
 Object.defineProperty(world,'toyCopies',{value:toyCopies===true,writable:true,configurable:true});
 Object.defineProperty(world,'copiedToys',{value:0,writable:true,configurable:true});
 Object.defineProperty(world,'toyWaits',{value:new Int16Array(13),writable:true,configurable:true});
 Object.defineProperty(world,'toyTurn',{value:null,writable:true,configurable:true});
 // One more sprite of a toy type, lying in its slot (rect: the slot's rectangle, for a copy the pointer is about to
 // take; a copy stood in the playpen by a start is given its place there). It has the colour its type has now. The
 // first copy gives the first creature its own view, as the making of a second creature does (splitFirstUnit below):
 // from then on "the room's toy of a type" and "this creature's" are two lookups. Nothing at the ceiling, for a type
 // that is not handed out, or without the option.
 Object.defineProperty(world,'copyToy',{value(type,rect=null){
  if(!world.toyCopies||!world.toys?.has(type)||oddballzToySprites(world)>=ODDBALLZ_TOYS_MOST)return null;
  // Startup constructs owners before playback. A Shelf copy and its projectile can construct multiple sound
  // owners while other samples are active. Their 1018:00b0 initialization must not erase the device's live count.
  const device=world.shelfSound?.soundContext?.shared,rowsInUse=device?.field6a5c;
  let toy;
  try{toy=world.makeToy(type);}
  finally{if(device)device.field6a5c=rowsInUse;}
  colourOddballzToyCopy(world,toy);
  if(rect){setOddballzSpriteRect(toy,rect,world.stage);dirtyOddballzPhysicalOwner(toy);}
  if(world.allUnits[0]===world)world.splitFirstUnit();
  return toy;
 }});
 if(creatures>1)world.crate.most=Math.min(ODDBALLZ_UNITS_LIMIT,Math.trunc(creatures));
 // The egg table reads profile row 0x81 after counting trays. Its index is
 // zero-based, while an authored TAG and the browser crate number start at one.
 // Play Sound Effects (profile row 0x2b, Shell +432) is not read: the word stays set in the port, and a kept "off"
 // became Sound Options' Mute (app.js retireOddballzSoundEffectsChoice).
 const grubPreference=scene.creatureProfiles?.toyOptions?.get(0x2f);
 if(grubPreference===0||grubPreference===1)shell.field436=grubPreference;
 const autoFeed=scene.creatureProfiles?.toyOptions?.get(0x30);
 if(autoFeed===0||autoFeed===1)shell.field43a=autoFeed;
 const popupPreference=scene.creatureProfiles?.toyOptions?.get(0x3a);
 if(popupPreference===0||popupPreference===1)shell.field440=popupPreference;
 const tipPreference=scene.creatureProfiles?.toyOptions?.get(0x60);
 if(tipPreference===0||tipPreference===1)shell.field442=tipPreference;
 const savedTray=scene.creatureProfiles?.toyOptions?.get(0x81);
 if(Number.isInteger(savedTray)&&savedTray>=0&&savedTray<oddballzEggTrayCount(world.crate))world.crate.tray=savedTray+1;
 // A smaller roster may display tray one in place of a saved tray it lacks.
 // Only a change from the tray this playpen displayed owns a checkpoint.
 let persistedTray=world.crate.tray-1,lastTrayAttempt,trayRevision=0;
 let savedShelf=scene.creatureProfiles?.toyOptions?.get(1),shelfRevision=0;
 const openingShelfPreference=savedShelf;
 let openingShelfRect=null,lastShelfAttempt=null;
 function shelfWords(){
  const {left,top,right,bottom}=world.shelf.rect;
  return [left,top,right,bottom];
 }
 world.checkpointShelfPosition=async()=>{
  if(!scene.writeToyOptions)return;
  // The playpen destructor calls Shelf +2c and writes its current RECT via
  // 1020:04a9. Ignore a superseded completion if two checkpoints overlap.
  const rect=shelfWords();
  if(Array.isArray(savedShelf)&&rect.every((word,i)=>word===savedShelf[i]))return;
  const atOpening=openingShelfRect&&rect.every((word,i)=>word===openingShelfRect[i]);
  const repeated=lastShelfAttempt&&rect.every((word,i)=>word===lastShelfAttempt[i]);
  lastShelfAttempt=rect;
  const revision=++shelfRevision;
  savedShelf=null;
  const saved=await scene.writeToyOptions(new Map([[1,rect]]),atOpening||repeated?{key:1,expected:openingShelfPreference}:undefined);
  if(saved!==false&&revision===shelfRevision){
   if(!atOpening)openingShelfRect=null;
   savedShelf=rect;
  }
 };
 world.checkpointEggTray=async()=>{
  // The table destructor saves its current index, including changes made
  // when the funnel automatically turns to the returning creature's tray.
  const index=world.crate.tray-1;
  if(persistedTray===index)return;
  const guard=lastTrayAttempt===index?{key:0x81,expected:savedTray}:undefined;
  lastTrayAttempt=index;
  scene.creatureProfiles?.toyOptions?.set(0x81,index);
  // A later checkpoint can arrive before the hidden-tab write finishes.
  // Only the newest successful write can suppress a subsequent save.
  const revision=++trayRevision;
  persistedTray=null;
  const saved=await scene.writeToyOptions?.(new Map([[0x81,index]]),guard);
  if(saved!==false&&revision===trayRevision)persistedTray=index;
 };
 if(scene.createShelfSound){
  world.shelfSound=scene.createShelfSound(random);
  world.shelfSound.bindShell(shell);
  if(!scene.stageContents&&scene.catSoundTables)world.playEggVoice=(code,id)=>playOddballzEggVoice(world,code,id);
 }
 if(scene.stageContents||scene.header)initializeOddballzTrayVoices(world);
 // Older bundles have neither the stock response tables nor the form catalog.
 if(brain&&scene.resolveTransformation)world.processCatEvents=()=>processOddballzCatEvents(self);
 world.whiskerPhase=0;
 world.cat.field67=1; // 10c0:1017, Cat setup enables drawing with the lights off.
 // 1150:0214 constructs the shared physical before the Shelf overrides
 // its friction and bounce. A shelved toy swat uses inherited +184.
 world.shelf={...createOddballzSprite(1),z:ODDBALLZ_Z.shelf,field67:1,friction:0.5,spread:0,field7f45:0,
  field7f73:1,field7f75:0,field7f77:1,field7f79:0,field7f7b:0,field8259:0,
  publishShelfPosition(r){world.place.x=r.left;world.place.y=r.top;},
  get rect(){
   const player=this.player??this.staticButtons?.player;
   if(!player)return oddballzShelfRect(world.crate,world.place);
   const f=player.strip.frames[player.current],{x,y}=world.place;
   return{left:x,top:y,right:s16(x+f.right-f.left),bottom:s16(y+f.bottom-f.top)};
  },
  get middle(){
   const r=this.rect;
   return{x:spriteCenterHalf(r.right,r.left),y:spriteCenterHalf(r.bottom,r.top)};
  }};
 world.egg=createOddballzEgg(world.shelf);
 rememberOddballzUnit(world);
 if(!scene.stageContents&&world.shelfSound?.defaultSounds){
  initializeOddballzEggSound(world,world.shelfSound.defaultSounds,world.shelfSound.soundContext);
 }
 if(scene.eggInfoAvailable)enableLegacyShelfButton(world,1);
 enableLegacyShelfButton(world,10);enableLegacyShelfButton(world,11);
 world.funnel.takeable=0;putOddballzSpriteAway(world.funnel,1,world.shelf);world.funnel.z=ODDBALLZ_Z.funnel;
 // 1140:0183: the type5 Cursor toy is detached and hidden. Its +30 returns
 // the stored middle, independently of the visible Windows hand cursor.
 world.cursorSprite.shown=0;
 //1140:009c: Limbo is detached and hidden. This logical Sprite owner omits
 //unused inherited native sound/resource setup, as the Cursor adapter does.
 world.limboSprite.shown=0;
 //1080:1647 prepends each owner; Limbo is made before Cursor. Hidden zero
 //rectangles still participate in the native incomplete sort below.
 world.list=[world.egg,world.cat,world.cursorSprite,world.limboSprite,world.funnel,world.shelf];
 world.secondarySprites=[];
 // Start-up (11b0:18a3): the pointing hand; the creature's set-up (10c0:0fcf) makes the hand's delay 1 and its script
 // sprite (1068:10d0: 150 random numbers); then its global state (11a0:1bbb): egg.
 setOddballzCursor(hand,0,shell);hand.delay=1;
 createCreatureBody(world);
 // The earlier hatchable bundle supplies the Cat and hand but omits stage
 // contents, including TextTips and the three Grubs.
 world.legacyCreatureStage=Boolean(world.cat.being&&!scene.stageContents);
 if(world.retail&&world.legacyCreatureStage)for(const index of [6,7,8,9])enableLegacyShelfButton(world,index);
 // 11a0:2118 creates Utility 6 independently of the creature's current
 // activity. The compact playpen uses its position without shelf resources.
 if(world.legacyCreatureStage)world.point=createWalkingPoint();
 bindWorld(world,retainTrace);const rebind=bindCreature(world);
 if(world.legacyCreatureStage&&scene.tipStrings&&scene.measureTextHeight){
  const sound=world.shelfSound;
  world.textTips=createOddballzTextTips({defaultSounds:sound?.defaultSounds??null,tipStrings:scene.tipStrings},
   {stage:world.stage,stageRoot:'',shelf:world.shelf,resolveSprite:world.resolveSprite,random,
    soundContext:sound?.soundContext,measureTextHeight:scene.measureTextHeight});
  world.secondarySprites.unshift(world.textTips);
 }
 if(world.legacyCreatureStage&&scene.popupStrings&&scene.textPlatform){
  const sound=world.shelfSound;
  world.shelfPopup=createOddballzShelfPopup(scene.popupStrings,sound?.soundContext?{defaultSounds:sound.defaultSounds??null}:null,
   {stage:world.stage,shelf:world.shelf,stageRoot:'',resolveSprite:world.resolveSprite,random,soundContext:sound?.soundContext});
  world.list.unshift(world.shelfPopup);
 }
 if(world.legacyCreatureStage&&brain)world.compactDarkSwitch=scene.shelf.frames?.find(frame=>frame.name==='SwchB');
 if(world.compactDarkSwitch){
  const sound=world.shelfSound;
  world.lightSwitch=createOddballzLightSwitch(sound?.soundContext?{defaultSounds:sound.defaultSounds??null}:null,
   {shelf:world.shelf,random,stageRoot:'',resolveSprite:world.resolveSprite,soundContext:sound?.soundContext});
  world.list.unshift(world.lightSwitch);
 }
 if(world.legacyCreatureStage&&(scene.flavorStrip||(brain&&(scene.dropperStrip||scene.ballStrip||scene.magnetStrip||scene.windStrip||scene.jackStrip||scene.foodStrip||scene.rayStrip||scene.fireStrip||scene.moleculeStrip||scene.lollipop)))){
  // A Magnet stop draws from the game's RNG even when its sound table is absent.
  const sound=world.shelfSound?.soundContext?world.shelfSound:
   brain&&(scene.magnetStrip||scene.windStrip||scene.jackStrip||scene.foodStrip||scene.rayStrip||scene.fireStrip||scene.moleculeStrip||scene.lollipop)?createOddballzShelfSound({table:null,bytes:new Map()},{running:false},random):null;
  const filmstrips=new Map([['\\art\\flmstrps\\View.flm',scene.flavorStrip],['\\art\\flmstrps\\Drop.flm',scene.dropperStrip],['\\art\\flmstrps\\Ball.flm',scene.ballStrip],['\\art\\flmstrps\\Magn.flm',scene.magnetStrip],['\\art\\flmstrps\\Wind.flm',scene.windStrip],['\\art\\flmstrps\\Jack.flm',scene.jackStrip],['\\art\\flmstrps\\Food.flm',scene.foodStrip],['\\art\\flmstrps\\RGun.flm',scene.rayStrip],['\\art\\flmstrps\\Fire.flm',scene.fireStrip],['\\art\\flmstrps\\Mole.flm',scene.moleculeStrip],[quarkPath,scene.quarkStrip],[rayBulletPath,scene.bulletStrip]]);
  const assets={filmstrips,snow:scene.snow,lollipop:scene.lollipop,defaultSounds:sound?.defaultSounds??null};
  const context={stage:world.stage,shelf:world.shelf,retail:world.retail,random,stageRoot:'',resolveSprite:world.resolveSprite,soundContext:sound?.soundContext};
  if(brain&&scene.rayStrip&&scene.bulletStrip){
   world.raygun=createOddballzRaygun(assets,context);world.list.unshift(world.raygun);
   world.rayOption=()=>Math.max(0,Math.min(1,s16(world.profileInts.get(100)??0)));
   world.rayBullet=createOddballzRayBullet(assets,{...context,rayOption:world.rayOption,colourIndex:id=>scene.colours.index(id)});
   world.list.unshift(world.rayBullet);
  }
  if(brain&&scene.moleculeStrip&&scene.quarkStrip){
   world.atomicBall=createOddballzMolecule(assets,context);world.list.unshift(world.atomicBall);
   world.quark=createOddballzQuark(assets,context);world.list.unshift(world.quark);
  }
  if(brain&&scene.fireStrip&&scene.snow){
   world.fire=createOddballzFire(assets,context);world.list.unshift(world.fire);
   world.snow=createOddballzSnow(assets,context);world.list.unshift(world.snow);
  }
  if(brain&&scene.ballStrip){world.bigMetalBall=createOddballzBigMetalBall(assets,context);world.list.unshift(world.bigMetalBall);}
  if(brain&&scene.magnetStrip){world.magnet=createOddballzMagnet(assets,context);world.list.unshift(world.magnet);}
  if(brain&&scene.jackStrip){
   world.jack=createOddballzJack(assets,context);world.list.unshift(world.jack);
   world.jackHead=createOddballzJackHead(assets,context);world.list.unshift(world.jackHead);
  }
  if(brain&&scene.windStrip){world.roboPogo=createOddballzWind(assets,context);world.list.unshift(world.roboPogo);}
  if(brain&&scene.dropperStrip){world.dropper=createOddballzDropper(assets,context);world.list.unshift(world.dropper);}
  if(brain&&scene.foodStrip){
   world.shelf.field8261=0;world.shelf.field8265=0;
   world.shelf.field8263=oddballzFilmstripSequenceLength({strip:scene.shelf},scene.shelf.named('BarsA').index);
   world.shelf.field8267=10;
   world.slimeFood=createOddballzSlimeFood(assets,context);world.list.unshift(world.slimeFood);
  }
  if(brain&&scene.lollipop){
   world.shelf.field8269=7;
   world.lollipop=createOddballzLollipop(assets,context);world.list.unshift(world.lollipop);
  }
  if(scene.flavorStrip){world.flavorPicker=createOddballzFlavor(assets,context);world.list.unshift(world.flavorPicker);}
  if(world.toyCopies&&brain){
   initializeOddballzToyFactory(world,assets,context,owner=>{
    world.list.unshift(owner);dirtyOddballzPhysicalOwner(owner);return owner;
   });
   for(const toy of world.list)if(ODDBALLZ_COPY_SLOTS.has(toy.type))world.toys.set(toy.type,[toy]);
  }
  compactOddballzShelfControls(world.shelf,scene.shelf);
  if(world.lollipop)refreshOddballzShelfLollipop(world);
 }
 prepareCreature(world);
 // The first unit's own view, made with the second unit (addCreatureUnit): its sprite lookup, and the routines bound
 // above and the two its body calls now reading through it.
 Object.defineProperty(world,'splitFirstUnit',{value(){
  // The page's checkpoint (leaving, hiding, every 60 seconds) is the world's one call: from here on it writes
  // every unit's rows, the first unit's as before.
  const checkpointFirst=world.checkpointActiveCreature;
  const view=createOddballzCreatureView(world,0,made=>{
   made.resolveSprite=createOddballzUnitLookup(world,made);made.checkpointActiveCreature=checkpointFirst;
  });
  world.checkpointActiveCreature=options=>{
   const first=checkpointFirst(options);
   for(const unit of world.allUnits.slice(1))unit.checkpointActiveCreature(options);
   return first;
  };
  self=view;rebind(view);
  if(world.cat.being){
   const {body}=world.cat.being;
   body.resolveSprite=view.resolveSprite;body.updateAttachment=()=>updateOddballzCatAttachment(view);
  }
  // The stage's two eyes are the first creature's pair from here on (units.js: the eyes), and look sprites up as
  // the creature they belong to does.
  if(world.foodOwners){
   world.cat.eyes=[world.resolveSprite(12),world.resolveSprite(13)];
   for(const eye of world.cat.eyes){eye.eyeCat=world.cat;rebindOddballzFoodLookup(eye,type=>eyeUnit(world,eye).resolveSprite(type));}
  }
  world.allUnits[0]=view;world.units[0]=view;
  rememberOddballzUnit(view);
  return view;
 }});
 if(scene.stageContents){
  initializeOddballzStageContents(world,scene.stageContents,{measureTextHeight:scene.measureTextHeight,soundContext:world.shelfSound.soundContext});
 }
 if(scene.stageContents||(world.legacyCreatureStage&&world.list.some(owner=>ODDBALLZ_COPY_SLOTS.has(owner.type)))){
  world.cleanupPlaypen=()=>{
   cleanupOddballzShelfToys(world);
   // Port addition (units.js): what the original does to its one Cat is done to each creature that is out of its
   // egg (its egg out of the crate and the egg sprite put away again).
   if(world.allUnits.length>1){
    for(const unit of world.allUnits)if(oddballzUnitBusy(unit)&&unit.egg.holder){
     const {sprite,body}=unit.cat.being;
     clearOddballzScript(sprite,1,body);
     changeOddballzGlobalMachine(unit,5);
    }
   }else if(world.crate.out.length&&world.egg.holder){
    const {sprite,body}=world.cat.being;
    clearOddballzScript(sprite,1,body);
    changeOddballzGlobalMachine(world,5);
   }
  };
 }
 startOddballzCat(world);
 if(world.foodOwners)for(const food of world.foodOwners)startOddballzFood(food);
 // Port additions (kept-playpen.js): the food colours, then the Switch and the toys, as the last visit left them.
 restoreOddballzKeptColours(world);
 if(world.slimeFood){refreshOddballzShelfPaint(world);refreshOddballzShelfFlavor(world);refreshOddballzShelfLollipop(world);}
 else if(world.flavorPicker||world.dropper||world.shelf.staticButtons?.entries[7]||world.shelf.staticButtons?.entries[8])refreshOddballzShelfPaint(world);
 restoreOddballzKeptPlaypen(world);
 // The window's first painting (WM_PAINT, 1080:138c) draws the shelf, which gives the egg in it the crate's rectangle.
 if(world.publishShelfContents)world.publishShelfContents();
 else if(world.egg.holder===world.shelf)setOddballzSpriteRect(world.egg,oddballzEggCrateRect(world.crate,world.place),world.stage);
 if(scene.writeToyOptions)openingShelfRect=shelfWords();
 return world;
}
function bindWorld(w,retainTrace){
 w.readShell=()=>w.shell;
 bindOddballzToySettings(w);
 if(w.scene.popBoxTunes&&w.shelfSound)bindOddballzPopBoxTunes(w);
 // Older bundles omit the entire food library. A partially registered
 // modern stage still needs all three Grubs for the held-state callbacks.
 w.canPickUpCreature=()=>(!w.scene.stageContents&&!w.list.some(s=>s.type>=9&&s.type<=13))||
  [9,10,11].every(type=>w.list.some(owner=>owner.type===type));
 // 1080:17dc searches the main stage, then the background manager. On a
 // miss it returns the first left eye in the main list, or a null pointer.
 const spritesByType=new Map();let spritesListed=-1;
 w.resolveSprite=type=>{
  type=s16(type);
  if(type===6&&w.point)return w.point;
  // Port addition (toy-copies.js): once a toy has copies the stage holds several sprites of a toy type in an order
  // that changes; the room's toy of a type is then the first one made.
  // Likewise the ray, the Quark, the Snow and the Pop Box's head, of which the copies have their own: the stage's.
  if(w.copiedToys){
   const made=w.toys.get(type);if(made!==undefined)return made[0];
   const own=type===27?w.rayBullet:type===28?w.quark:type===29?w.snow:type===37?w.jackHead:undefined;
   if(own)return own;
  }
  // Port addition (units.js): with several creatures the stage holds several sprites of types 8 and 14 in an order
  // that changes; the room's Cat and egg are then the first unit's, as the original's global Cat.
  if(w.allUnits.length>1&&(type===8||type===14))return type===8?w.cat:w.egg;
  // Likewise each creature then has its own eyes (types 12 and 13): the room's are the first unit's.
  if(w.allUnits.length>1&&(type===12||type===13)&&w.cat.eyes)return w.cat.eyes[type-12];
  if(w.allUnits.length>1){
   // Every other type has one sprite, so the search is done once for a type: with many creatures the list is
   // several hundred sprites long and every creature asks many times an update. Misses are cached as null so
   // repeated probes of absent types do not rescan; everything kept is dropped whenever a sprite joins or leaves
   // either list (their order may change; the first sprite of a type that has only one does not).
   const size=w.list.length+w.secondarySprites.length;
   if(size!==spritesListed){spritesByType.clear();spritesListed=size;}
   let found=spritesByType.get(type);
   if(found===undefined){
    found=w.list.find(s=>s.type===type)??w.secondarySprites.find(s=>s.type===type)??null;
    spritesByType.set(type,found);
   }
   return found??(w.cat.eyes?w.cat.eyes[0]:w.list.find(s=>s.type===12))??null;
  }
  return w.list.find(s=>s.type===type)??w.secondarySprites.find(s=>s.type===type)??w.list.find(s=>s.type===12)??null;
 };
 w.note=retainTrace?(...what)=>{w.trace.push(what);}:()=>{};
 // +0x1d0 (1130:21cc): with reset the pointing hand at once (1038:0cfb), then toward resting hand base (1038:08f1).
 w.cursor=(base,reset)=>{if(reset)setOddballzCursor(w.hand,0,w.shell);goOddballzCursor(w.hand,base,w.shell);};
 w.cursorGo=base=>goOddballzCursor(w.hand,base,w.shell);w.cursorReset=keep=>resetOddballzCursor(w.hand,keep);w.cursorRun=(r,hold)=>playOddballzCursor(w.hand,r,hold,w.shell);
 w.strips=code=>w.scene.eggs.find(egg=>egg.code===code)?.filmstrip??(()=>{throw Error(`The bundle has no egg ${code}.`);})();
 w.canHatch=code=>!!w.scene.creatures?.has(code);
}
// What one unit's routines call that is its own: its event queue, its egg, its Brain tables, its model, coat and saved
// rows. w is the unit's view and on is where the functions are kept, as in createCreatureBody: the first unit's are
// the world's (world.event, world.loadCreature ...), and each reads through its view.
function bindCreature(w,on=w){
 // Port addition (toy-copies.js): an event that reaches the creature while a copy's update runs comes from that copy,
 // which is then the toy of its type the creature has in mind.
 // One of several Pop Boxes does not tell every creature that a tune stopped (pop-box.js oddballzPopBoxTells).
 on.event=n=>{
  const toy=w.toyTurn;
  if(toy){
   if(toy.type===20&&!oddballzPopBoxTells(w.cat,toy,n))return;
   oddballzMindToy(w.cat,toy);
  }
  queueOddballzEvent(w.cat,n,toy);
 };
 on.moveEgg=(x,y)=>moveOddballzSprite(w.egg,x,y,w.stage);
 const activeModel=w.cat.being?.model;
 // The current catalog has one installed egg per code. 1120:02ab saves the
 // preceding egg's three tables (0d4a/0ea1), then 0776 resets the same Brain
 // before loading the selected tables. An existing browser profile supplies
 // the starting contents of the egg's learned file.
 const learned=w.sessionProfiles.learned;
 let brainEgg=null;
 const snapshotBrainEgg=()=>{
  if(brainEgg===null)return null;
  const code=brainEgg,{events,responses,groups}=w.brain;
  const brain={events:events.slice(),responses:responses.slice(),groups:groups.slice()};
  return {code,brain};
 };
 const closeBrainEgg=()=>{
  const file=snapshotBrainEgg();
  if(file){
   learned.set(file.code,file.brain);
   brainEgg=null; // 1120:0d4a clears its filename after the 0ea1 write.
  }
  return file;
 };
 // key (port addition, egg-copies.js): the name the egg's learned file is kept under, a copy's own; the egg's code
 // for every installed egg.
 const selectBrainEgg=(code,key=code)=>{
  const brain=w.brain;
  const previous=closeBrainEgg();
  if(previous)w.scene.writeCreatureProfile?.({values:[],...previous});
  // 02ab accepts all three dense saved tables together. If that read
  // fails, 0776 starts again at 0063 and reads the selected species table.
  const saved=learned.get(key),banks=['events','responses','groups'];
  const complete=completeOddballzLearnedBrain(saved,brain);
  if(!complete)brain.reset();
  const species=w.scene.eggBrainTables?.get(code);
  // 1118:0e83 probes this slot's .RDB. Only retail + a successful open
  // selects that edition. 0776 otherwise requests the slot's .SDB.
  const edition=species&&w.retail&&Object.hasOwn(species,'RDB')?'RDB':'SDB';
  const selected=complete?saved:species?.[edition];
  if(selected)for(const bank of banks)brain[bank].set(selected[bank]);
  brainEgg=key;
 };
 let savedModel=null,selectedCreature=null,modelScene=w.scene.drawing,paintStem=null,formStem=null;
 // Port addition (egg-copies.js): the loaded egg's code and the name its saved files go by. They are the same for
 // an installed egg; a copy of an egg (a crate row with a key) keeps what it learned and its coats under its key.
 let loadedCode=null,loadedKey=null;
 let loadedTray=-1,loadedSlot=-1,loadedEggVisit=null;
 const savedPaint=w.sessionProfiles.paint;
 // Port deviation (docs oddballz/creature-behaviour.md "Transformation coats"). The original names a form's coat after the form's LNZ
 // alone (COW.SAV), so every egg that takes a form of that name reads and overwrites one file. Here a form's coat is
 // kept for its egg ('WA/COW'). A coat an earlier page saved under the form's name alone is taken once, when this
 // egg has none of its own and that coat is this model's (oddballzPaintFits); the old one is left where it is.
 const savedCoat=model=>{
  const coat=savedPaint.get(paintStem);
  if(coat!=null||formStem===null)return coat;
  const old=savedPaint.get(formStem);
  if(old==null||!oddballzPaintFits(w.cat.being.ballz,old,model,modelScene))return undefined;
  savedPaint.set(paintStem,old);
  w.scene.writeCreatureProfile?.({values:[],paintStem,paint:old});
  return old;
 };
 const saveCurrentPaint=()=>{
  const paint=saveOddballzPaint(w.cat.being.ballz,activeModel);
  if(paint!==null)savedPaint.set(paintStem,paint);
  return paint;
 };
 on.saveCatPaint=()=>{
  const paint=saveCurrentPaint();
  if(paint!==null)w.scene.writeCreatureProfile?.({values:[],paintStem,paint});
 };
 on.restoreCatPaint=()=>restoreOddballzPaint(w.cat.being.ballz,savedCoat(activeModel),activeModel,modelScene);
 // 10d8:0386 calls Ballz +8 after stage startup whenever a creature enters
 // its egg. A prepared paint save (+dfa) can have acquired new strokes since.
 on.captureEggReturnPaint=()=>w.retail&&paintStem!==null?saveCurrentPaint():null;
 on.saveSelectedCreature=eggReturnPaint=>{
  if(w.shell.eggTray===-1||w.shell.eggSlot===-1||!w.cat.sliders)return;
  const learnedFile=closeBrainEgg();
  let paint=eggReturnPaint;
  if(paint===undefined)paint=w.retail&&paintStem!==null&&!w.cat.being.ballz.field0dfa?saveCurrentPaint():null;
  saveOddballzCatSliderValues(w.cat.sliders,{
   ...w.catProfile,get slot(){return w.shell.eggSlot;},get tray(){return w.shell.eggTray;}
  });
  if(w.scene.writeCreatureProfile){
   const {eggSlot:slot,eggTray:tray}=w.shell,values=[];
   for(let id=6;id<=20;id++)values.push([id,w.catProfile.readProfileInt(id,0,tray,slot)]);
   for(const id of [55,56,57])values.push([id,w.catProfile.readProfileInt(id,0,tray,slot)]);
   w.scene.writeCreatureProfile({tray,slot,values,...learnedFile,paintStem,paint});
  }
 };
 // At shutdown the native Cat saves its selected profile before disposal.
 // A page can also close while a different egg is still in the player's hand.
 on.checkpointActiveCreature=({continuing=false}={})=>{
  const {cat,egg,shell}=w;
  // Local 82 forms the loose egg at cue zero, before local 84 saves the creature.
  const changingEgg=cat.sm.state===ODDBALLZ_STATE.enterEgg||cat.sm.state===ODDBALLZ_STATE.exitEgg;
  // A re-formed floor egg can still lose Fear on each wobble in local 84.
  // Returning the egg removes this visit from the crate's out list. Even
  // taking the same slot again creates a new visit before its Cat is loaded.
  const inLoadedEgg=cat.sm.state===ODDBALLZ_STATE.inEgg&&loadedEggVisit!==null&&w.crate.out.includes(loadedEggVisit);
  if((cat.inEgg&&!changingEgg&&!inLoadedEgg)||cat.code!==egg.code||
     shell.eggTray!==loadedTray||shell.eggSlot!==loadedSlot)return;
  if(!continuing)return w.saveSelectedCreature();
  const {eggTray:tray,eggSlot:slot}=shell;
  if(!w.scene.writeCreatureProfile||tray===-1||slot===-1||!cat.sliders)return;
  const values=[];
  saveOddballzCatSliderValues(cat.sliders,{...w.catProfile,tray,slot,writeProfileInt(id,value){values.push([id,value]);}});
  for(const id of [55,56,57])values.push([id,w.catProfile.readProfileInt(id,0,tray,slot)]);
  const paint=w.retail&&paintStem!==null&&!cat.being.ballz.field0dfa?snapshotOddballzPaint(cat.being.ballz,activeModel):null;
  return w.scene.writeCreatureProfile({tray,slot,values,...snapshotBrainEgg(),paintStem,paint});
 };
 const publishModel=model=>{
  const library=selectedCreature?.header?selectedCreature:w.scene;
  w.cat.being.reloadModel({model,header:library.header,animations:library.animations,scene:modelScene});
  w.cat.scaleBounds=model.scaleBounds;
  if(w.retail&&paintStem!==null)restoreOddballzPaint(w.cat.being.ballz,savedCoat(model),model,modelScene);
 };
 // 28a9 calls 380d with the raw parents and the current age. Before selection
 // both parent pointers are null: 4ac3 returns, but 380d still publishes geometry.
 on.refreshCatAgeModel=()=>{
  if(selectedCreature){
   modelScene={...w.scene.drawing,textures:selectedCreature.textures};
   paintStem=w.cat.code===loadedCode?loadedKey:w.cat.code;formStem=null;
  }
  if(selectedCreature?.parents){
   const {primary,secondary}=selectedCreature.parents;
   reconstructOddballzAgeModel(activeModel,primary,secondary,w.cat.age,w.random);
  }else if(selectedCreature){
   reconstructOddballzSameParentModel(activeModel,selectedCreature.model,w.random);
  }
  publishModel(activeModel);
 };
 // 10f8:04cd..0688 loads a named form or the egg in the selected tray slot.
 // 380d publishes the new model into the existing creature and pose owners.
 on.applySelectedCatTransformation=form=>{
  const {eggTray,eggSlot}=w.shell,cat=w.cat;
  const egg=w.crate.eggs.find(entry=>entry.tray===eggTray&&entry.slot===eggSlot+1);
  const source=form===0?w.scene.creatures?.get(egg?.code):w.scene.resolveTransformation?.(cat.code,form);
  if(!source?.model?.valid)throw Error(form===0?`The selected egg has no original model in tray ${eggTray}, slot ${eggSlot}.`:`Transformation ${form} has no model for ${cat.code}.`);
  const {model}=source,ballz=cat.being.ballz;
  cat.sliders[12].setValue(model.locomoteTypes[0]);
  cat.sliders[13].setValue(model.locomoteTypes[1]);
  if(form!==0&&w.retail)w.saveCatPaint();
  modelScene={...w.scene.drawing,textures:source.textures};
  // Ballz names its .sav from the logical LNZ path: in the original the retail eggs that provide COW.LNZ
  // share COW.SAV even with separate model owners. Here the form's coat is kept for this egg (savedCoat).
  // A copy of an egg (egg-copies.js) keeps both under its key, and takes no coat an earlier page left for the form.
  paintStem=form===0?egg.key??egg.code:(egg?.key??cat.code)+'/'+source.stem;formStem=form===0||egg?.key?null:source.stem;
  reconstructOddballzAgeModel(activeModel,model,model,cat.age,w.random);
  publishModel(activeModel);
  resetOddballzPaint(ballz,activeModel,modelScene);
  if(form!==0)w.scene.rememberCreatureDefaults?.({paintStem,paint:snapshotOddballzPaint(ballz,activeModel),
   paintBallIds:[...paintableBalls(ballz,activeModel)]});
  cat.field920d=form===0?-1:form;
  if(form===0){
   if(w.retail)restoreOddballzPaint(ballz,savedPaint.get(paintStem),activeModel,modelScene);
   cat.lastAge=cat.age;
   w.refreshCatAgeModel();
  }
 };
 // 1408(0) first builds the saved model, then the active model, then loads
 // scripts. The selected profile age is read only after those operations.
 on.loadCreature=code=>{
  const c=w.scene.creatures?.get(code)??(()=>{throw Error(`The creature of egg ${code} is not in the bundle.`);})();
  //Validate the byte format before mutating live owners. This browser input
  //boundary deliberately does not reproduce native malformed-file side effects.
  const library=readOddballzScripts(c.scripts),being=w.cat.being;
  if(!being)throw Error('The creature requires the common startup resources.');
  loadedCode=code;loadedKey=w.crate.eggs?.find(entry=>entry.tray===w.shell.eggTray&&entry.slot===w.shell.eggSlot+1)?.key??code;
  selectedCreature=c;modelScene={...w.scene.drawing,textures:c.textures};paintStem=loadedKey;formStem=null;
  if(c.parents){
   const {primary,secondary}=c.parents;
   savedModel??=emptyOddballzLnzModel();
   reconstructOddballzAgeModel(savedModel,primary,secondary,w.cat.age,w.random);
   publishModel(savedModel);
   reconstructOddballzAgeModel(activeModel,savedModel,savedModel,w.cat.age,w.random);
  }else{
   // Earlier bundles contain only the adult LNZ.
   reconstructOddballzSameParentModel(activeModel,c.model,w.random);
  }
  publishModel(activeModel);
  loadOddballzScripts(being.sprite,library,being.body);being.library=library;
  if(w.brain)selectBrainEgg(code,loadedKey);
  // On a first visit there may be no stored comparison. Use the actual loaded
  // edition's tables and published coat before any gameplay edits.
  w.scene.rememberCreatureDefaults?.({code:loadedKey,brain:w.brain&&{events:w.brain.events,responses:w.brain.responses,groups:w.brain.groups},
   paintStem,paint:w.retail?snapshotOddballzPaint(being.ballz,activeModel):null,
   paintBallIds:w.retail?[...paintableBalls(being.ballz,activeModel)]:undefined});
  // 1408:154a reinitializes the same bank after loading the model and scripts.
  if(w.unit)w.shelfSound?.selectEgg?.(code,w.unit);else w.shelfSound?.selectEgg?.(code);
  // Port addition: the creature's everyday sounds, if its egg's taking out has not asked for them already.
  w.shelfSound?.loadEggVoice?.(code);
  initializeWorldCatSliders(w);
  w.cat.field946d=0;w.cat.ageTicks=0;w.cat.field93e5=0;w.cat.field920d=-1;
  resetVisitResponseIds(w.cat);resetOddballzEmotionRecords(w);applyOddballzCatHeadLimits(being.sprite,being.model);
  w.cat.code=code;w.cat.name=c.name;
  loadedTray=w.shell.eggTray;loadedSlot=w.shell.eggSlot;
  loadedEggVisit=w.crate.out.find(item=>item.tray===loadedTray&&item.slot===loadedSlot)??null;
 };
 on.centreCat=(x,y)=>{const c=w.cat.being,r=c.rect,dy=s16(y-Math.trunc(s16(r.bottom+r.top)/2)),dx=s16(x-Math.trunc(s16(r.right+r.left)/2));
  publishOddballzCreatureRect(c,{left:r.left+dx,top:r.top+dy,right:r.right+dx,bottom:r.bottom+dy});
 };
 on.afterScript=()=>{const b=w.cat.being;b.pose=b.poseOf(b.state);b.updates++;};
 // 10d8:0fb7 (+0x5b8): release each sprite the Cat holds, in type-id order,
 // except utility 7 and food/eyeballs 9..13. They emerge at the shelf's funnel,
 // thrown straight up; this neither returns an egg slot nor puts a toy away.
 on.releaseCatContents=()=>{
  for(let type=1;type<0x26;type++){
   if(type===7||(type>=9&&type<=13))continue;
   // Port addition (toy-copies.js): among copies of a toy, every one this creature holds.
   for(const s of oddballzCopiesOf(w,type)??[w.list.find(sprite=>sprite.type===type)]){
    if(!s||(s.holder!==w.cat&&s.holder!=='cat'))continue;
    // 1150:27b0 reads Shelf +2c for each release, including the closed Incubator frame.
    const shelf=w.resolveSprite(1).rect;
    setOddballzPhysicalHolder(s,null,w);
    moveOddballzSprite(s,oddballzFunnelX(shelf),shelf.top,w.stage);
    pushOddballzSprite(s,0,-40);showOddballzPhysicalOwner(s);
   }
  }
 };
 // The view these routines read through can be given later: the first unit's is the world until it gets its own.
 return next=>{w=next;};
}
// Port addition (units.js): one more unit. It is the first unit's set-up run again on a view of its own: the Cat
// (10c0:07fa), its egg sprite (1158:0000, with the crate's rectangle while it lies in the shelf), its Brain
// (1120:0063) and shape words, its own selected egg, then 0fcf and the egg state. The egg sprites share the first
// one's sound owner. The stage's start-up hunger (10c0:4a4d) is the program's start, not this creature's.
// The unit of the creature an eye belongs to (units.js: the eyes).
const eyeUnit=(world,eye)=>oddballzUnitWithCat(world.allUnits,eye.eyeCat)??world.allUnits[0];
function addCreatureUnit(world){
 const {scene,random}=world;
 if(world.allUnits[0]===world)world.splitFirstUnit();
 // 1018:00b0 clears the device's count of cache rows in use (DS:6a5c) for every sound owner it constructs. The
 // original constructs them all at its start, with nothing sounding; this unit's owners (its creature's, its eyes')
 // are made during play, so the count is kept: cleared while rows are in use, it ran below zero as they were retired
 // and the limit of rows in use (1018:1580, more than 25) no longer held.
 const device=world.shelfSound?.soundContext.shared,rowsInUse=device?.field6a5c;
 const view=createOddballzCreatureView(world,world.allUnits.length,w=>{
  w.cat=createOddballzCat({retainTrace:world.cat.heard!==null});w.cat.field67=1;
  w.egg=createOddballzEgg(world.shelf);w.egg.sound=world.egg.sound;
  setOddballzSpriteRect(w.egg,world.shelf.contents?.crateBounds??world.shelf.paintedTray?.crate??oddballzEggCrateRect(world.crate,world.place),world.stage);
  w.brain=world.brain&&createOddballzBrain(scene.brainDefaults,random);
  w.shapePercentages=new Int16Array(179);w.shapeDefaults=new Int16Array(179);
  w.shell=createOddballzShellView(world.shell);
  // Its own destination point (units.js createOddballzUnitLookup): a hidden sprite of type 6, as the stage's Utility.
  w.point=createWalkingPoint();
  w.catSprite=null;w.catProfile=undefined;
  w.resolveSprite=createOddballzUnitLookup(world,w);
  // Its own pair of eyes and their meeting point (units.js: the eyes; stage-contents.js makes the two Food owners).
  if(world.makeEyes){
   w.eyePoint=createOddballzSprite(7);w.eyePoint.shown=0;w.eyePoint.takeable=0;
   w.cat.eyes=world.makeEyes(w,eye=>eyeUnit(world,eye));
  }
  if(world.processCatEvents)w.processCatEvents=()=>processOddballzCatEvents(w);
  if(world.playEggSound)w.playEggSound=id=>playOddballzPhysicalSound(w.egg,id,world.shell);
  if(world.playEggVoice)w.playEggVoice=(code,id)=>playOddballzEggVoice(w,code,id);
  createCreatureBody(w);bindCreature(w);prepareCreature(w);
  w.cat.awayOverTwoDays=0;startOddballzCat(w);
 });
 if(device)device.field6a5c=rowsInUse;
 world.list.unshift(view.egg,view.cat);world.allUnits.push(view);
 rememberOddballzUnit(view);
 for(const eye of view.cat.eyes??[])startOddballzFood(eye);
 return view;
}
// The unit whose egg sprite, or whose creature, a sprite of the stage's list is (asked for every sprite each update).
const unitOfEgg=oddballzUnitWithEgg,unitOfCat=oddballzUnitWithCat;
// A new unit is wanted when the left button goes down on an egg at home in the crate while every unit made so far
// has its egg out and the crate allows another. Made only then, a playpen with one creature out never draws the 150
// numbers of a second script sprite.
function wantCreatureUnit(w){
 const {crate,shell,allUnits}=w;
 return allUnits.length<crate.most&&!w.held&&oddballzPressed(shell,'left')&&allUnits.every(unit=>oddballzUnitBusy(unit))&&
  oddballzEggAtPoint(crate,w.place,shell.x[0],shell.y[0],w.shelf)!==null;
}
// Port addition (toy-copies.js), where the Shelf hands out copies. A left press that no sprite took (the pointer's
// handling goes front to back, so a creature standing before the Shelf keeps its press) on the slot of a toy that
// has no sprite lying there, whose wait is over, makes a copy lying in the slot: the copy the caller then gives to
// the hand as the first one is given. A toy this playpen does not run (a bundle without its ray, Quark or Snow) and
// a playpen at the ceiling get none. Answers the copy, or nothing.
const RUNS_TOY={16:w=>w.rayBullet,19:w=>w.quark,21:w=>w.roboPogo,22:w=>w.snow,23:w=>w.dropper,25:w=>w.lollipop};
function offerToyCopy(w){
 const waits=w.toyWaits,{shelf,shell}=w;
 if(w.held||!oddballzPressed(shell,'left')||!shelf.field7f73||!w.retail||!w.brain||!w.processCatEvents||!w.toys)return null;
 const x=s16(shell.x[0]),y=s16(shell.y[0]);
 for(const [type,slot] of ODDBALLZ_COPY_SLOTS){
  if(!w.toys.has(type))continue;
  const r=shelf.contents?oddballzShelfSlotRect(shelf.contents.slots[slot],slot):shelf.paintedTray?.copySlots?.[slot];
  if(!r)continue;
  if(x<r.left||x>r.right||y<r.top||y>r.bottom)continue;
  const runs=RUNS_TOY[type];
  return waits[slot]===0&&(!runs||runs(w))&&!w.toys.get(type).some(oddballzToyAtHome)?w.copyToy(type,r):null;
 }
 return null;
}
// A toy's pointer handling (1130:0ed6). Where copies are handed out, a sprite lying in its slot gives nothing while
// the slot waits (its flags are still sampled, so a creature's knock takes it out), and a sprite that leaves its
// slot starts the wait: Petz 5's cell gives no toy for 14 updates after one was taken (4e17a0).
function pointToy(owner,w){
 const slot=w.toyCopies?ODDBALLZ_COPY_SLOTS.get(owner.type):undefined;
 if(slot===undefined){pointOddballzPhysicalToy(owner,w);return;}
 const home=oddballzToyAtHome(owner);
 if(home&&w.toyWaits[slot]>0)sampleOddballzPhysicalFlags(owner,w);
 else pointOddballzPhysicalToy(owner,w);
 if(home&&owner.holder===null)w.toyWaits[slot]=ODDBALLZ_TOY_WAIT;
}
// A toy's update for every sprite of its type (first: the type's handle). Among copies the frame says whose turn it
// is, so that what a copy tells a creature is known to come from it (bindCreature, the event).
function eachToy(w,first,tick){
 const made=oddballzToysLike(w,first);
 if(made.length===1){tick(made[0],w);return;}
 for(const toy of made){w.toyTurn=toy;tick(toy,w);}
 w.toyTurn=null;
}
// Impact events refer to the launcher (10e0:3aa5), including when another copy has fired in the meantime.
function eachCompanion(w,first,toyType,tick){
 const all=w.companions?.get(first.type);
 if(!all){tick(first,w);return;}
 const toys=w.toys.get(toyType),previous=w.toyTurn;
 try{
  for(let i=0;i<all.length;i++){w.toyTurn=toys[i];tick(all[i],w);}
 }finally{w.toyTurn=previous;}
}
// 1080:18ac: for i = 1 .. n-1, for j = i .. n-1: sprite j goes before sprite j-1 when its bottom plus z is above
// sprite j-1's top plus z (so this is not a full sort; it runs every update).
const rectOf=s=>s===undefined?null:(s.type===8?(s.being?s.being.rect:{left:0,top:0,right:0,bottom:0}):s.rect);
export function sortOddballzSprites(list){
 for(let i=1;i<list.length;i++){
  let swapped=false;
  for(let j=i;j<list.length;j++){
   const a=list[j],b=list[j-1];
   if(rectOf(a).bottom+a.z<rectOf(b).top+b.z){list[j-1]=a;list[j]=b;swapped=true;}
  }
  // Every later pass compares a subset of these same neighbours.
  if(!swapped)break;
 }
}
// One update (one WM_TIMER message: 11b0:286e(0), 11a0:407e mode 0): the pointer read (input.js), the hand's step
// (1038:0dad), each sprite's pointer handling (+0xf0) from the last of the list to the first, the fixed objects'
// updates (+0xf4: the shelf, the funnel, the egg, then the creature), the stage's order. The shelf's drawing then gives
// the egg in the shelf the crate's rectangle (1150:4b86).
export function updateOddballzWorld(w,pointer){
 w.pointer=pointer;
 sampleOddballzShell(w.shell,pointer);
 // 11a0:40dc publishes the virtual pointer before the hand tick at 4be8.
 moveOddballzSprite(w.cursorSprite,w.shell.x[0],w.shell.y[0],w.stage);
 tickOddballzCursor(w.hand,w.shell);
 // 11a0:4bf3..4c00 copies the shell preference to the registered Text owner.
 if(w.textTips)w.textTips.field7f73=s16(w.shell.field442);
 // Port addition (units.js): each creature and its egg are handled through their unit's view. every: each unit made,
 // whose egg sprite lies in the crate or is out; units: those in play, whose creatures are updated.
 if(w.crate.most>1&&w.allUnits&&wantCreatureUnit(w))addCreatureUnit(w);
 // Port addition (toy-copies.js): each slot's wait runs down once an update.
 if(w.toyCopies)for(let i=0;i<w.toyWaits.length;i++)if(w.toyWaits[i]>0)w.toyWaits[i]--;
 const every=w.allUnits??oddballzUnits(w);let units=oddballzUnits(w);
 // One unit (always, unless several are allowed): its egg and creature are compared as the one egg and Cat were.
 const alone=every.length===1?every[0]:null,aloneEgg=alone?.egg,aloneCat=alone?.cat;
 // 11a0:4c28..4d70 visits front first. The type-8 and type-14 rows both
 // call +f0, so an input claimed by either reaches the next owner as held.
 for(let i=w.list.length-1;i>=0;i--){
  const owner=w.list[i],eggOf=alone?(owner===aloneEgg?alone:undefined):unitOfEgg(every,owner);
  // WM_SIZE sets DS:82e2. Before this owner's +f0, clamp the egg and
  // physical toys (+124) unless +4c reports an attachment to the Cat.
  if(w.windowResized&&(owner.type===14||(owner.type>=16&&owner.type<=25))&&owner.field5f===0){
   keepOddballzSpriteInside(owner,w.stage);
  }
  if(eggOf){
   // The entry this unit puts on the crate's list (1150:3033) is kept: it says whose egg is out (units.js).
   const out=w.crate.out.length;pointOddballzEgg(owner,eggOf);
   if(w.unitEntries&&w.crate.out.length>out)w.unitEntries[eggOf.unit??0]=w.crate.out[w.crate.out.length-1];
  }
  else if(owner===w.shelf){
   if(owner.contents&&w.retail){
    pointOddballzShelf(w);
   }else if(w.legacyCreatureStage&&w.retail){
    // Compact strips can place both tray cells and command buttons inside
    // the drag strip. Let those controls claim the initial press first.
    if(owner.staticButtons)pointOddballzShelfButtons(w,owner.staticButtons);
    const tray=!w.held&&oddballzPressed(w.shell,'left')&&oddballzOnCrate(w.crate,w.place,w.shell.x[0],w.shell.y[0],owner);
    if(tray&&owner.pressedButton==null)checkCratePress(w);
    if(owner.held||(owner.pressedButton==null&&!tray))pointOddballzPhysicalToy(owner,w);
    else sampleOddballzPhysicalFlags(owner,w);
   }else{
    sampleOddballzPhysicalFlags(owner,w);
    if(owner.contents||owner.staticButtons)pointOddballzShelfButtons(w,owner.staticButtons);
   }
   if(w.legacyCreatureStage&&!w.held&&oddballzPressed(w.shell,'left')){
    explainShelfSlot(w);
   }
  }
  else if(owner===w.flavorPicker)pointOddballzFlavorPicker(owner,w);
  else if(owner.type>=9&&owner.type<=13&&w.foodOwners)pointOddballzFood(owner,w);
  else if(owner.type===15)pointOddballzGrubJar(owner,w);
  else if(owner.type===16&&w.rayBullet&&(w.processCatEvents||w.raygun))pointToy(owner,w);
  // Port addition (toy-copies.js): oddballzToyOf is the toy's first sprite, which the handle names, or a copy of it.
  else if((oddballzToyOf(owner,w.bigMetalBall)||oddballzToyOf(owner,w.magnet)||oddballzToyOf(owner,w.roboPogo)||oddballzToyOf(owner,w.lollipop)||oddballzToyOf(owner,w.dropper)||oddballzToyOf(owner,w.jack)||(oddballzToyOf(owner,w.atomicBall)&&w.quark))&&w.retail&&w.brain)pointToy(owner,w);
  else if(owner.type===22&&w.retail&&w.snow&&w.brain)pointToy(owner,w);
  else if(oddballzToyOf(owner,w.slimeFood)&&w.retail)pointToy(owner,w);
  else if(owner===w.lightSwitch&&(!w.retail||(w.brain&&w.cat.sliders)))pointOddballzPhysicalToy(owner,w);
  else if(alone){if(owner===aloneCat&&owner.being)pointOddballzCreature(alone,owner);}
  else if(owner.being){
   const unit=unitOfCat(units,owner);
   // touchedCat: the creature the hand last took (stroked or lifted), which the camera photographs first (camera.js).
   if(unit){pointOddballzCreature(unit,owner);if(owner.field7e53||owner.held===1)w.touchedCat=owner;}
  }
 }
 // Port addition (toy-copies.js): a press left over on the slot of a toy that is out takes a copy of it.
 if(w.toyCopies){const copy=offerToyCopy(w);if(copy)pointToy(copy,w);}
 // In play: the first unit always, another while its egg is out of the crate (from the press that took it).
 if(!alone)units=w.units=rememberOddballzUnitList(every.filter((unit,i)=>i===0||oddballzUnitBusy(unit)));
 // Shelf +f4 (1150:1cf4) slides before the cover and funnel checks.
 const beforeX=w.place.x,beforeY=w.place.y;
 updateOddballzSprite(w.shelf,w.shell,w.stage,w.random);
 if(w.shelfPopup)requestOddballzShelfPopup(w);
 if(w.crate.funnel&&(beforeX!==w.place.x||beforeY!==w.place.y))openOddballzFunnel(w,0);
 if(w.foodOwners||w.slimeFood)tickOddballzShelfCovers(w);
 updateOddballzFunnel(w);
 if(w.retail&&(w.shelf.contents||w.legacyCreatureStage))tickOddballzShelfHandEdges(w);
 const shelfPlayer=w.shelf.player??w.shelf.staticButtons?.player;
 if(shelfPlayer&&w.shelf.holder===null){
  const next=stepOddballzFilmstrip(shelfPlayer,w.shelf.rect);
  if(next)setOddballzSpriteRect(w.shelf,next,w.stage);
 }
 w.shelf.z=ODDBALLZ_Z.shelf;
 Object.assign(w.shelf.clampRect,w.shelf.rect);
 w.shelf.clampRect.bottom=s16(w.shelf.clampRect.top+ODDBALLZ_SHELF_STRIP);
 keepOddballzSpriteInside(w.shelf,w.stage);
 // 11a0:4e00..4eac updates the three grubs and two eyes in fixed order before the egg.
 // Port addition (units.js: the eyes): a loose eye is the nearest creature's that misses one of its side.
 if(!alone)exchangeOddballzLooseEyes(w);
 if(w.foodOwners)for(const food of w.foodOwners)tickOddballzFood(food,w);
 for(const unit of every)updateOddballzEgg(unit.egg,unit);
 // Port addition (toy-copies.js): each toy's update runs for every sprite of its type (eachToy above), the first as
 // before and then its copies.
 if(w.rayBullet&&(w.processCatEvents||w.raygun))eachToy(w,w.resolveSprite(16),tickOddballzRaygun);
 if(w.rayBullet&&w.brain)eachCompanion(w,w.rayBullet,16,tickOddballzRayBullet);
 if(w.atomicBall&&w.quark&&w.retail&&w.brain)eachToy(w,w.atomicBall,tickOddballzAtomicBall);
 if(w.quark)eachCompanion(w,w.quark,19,tickOddballzQuark);
 // 11a0:407e ticks Text (+b2) before the Shelf popup (+b6) and retail toys.
 if(w.textTips&&(w.scene.eggTipTables||w.scene.tipStrings?.size||w.scene.stageContents?.tipStrings?.size))w.textTips.tick(w);
 if(w.shelfPopup)tickOddballzShelfPopup(w);
 // 11a0:4fd8 dispatches the retail shell's +7e BigMetalBall before Fire.
 if(w.bigMetalBall&&w.retail&&w.brain)eachToy(w,w.bigMetalBall,tickOddballzBigMetalBall);
 if(w.magnet&&w.retail&&w.brain)eachToy(w,w.magnet,tickOddballzMagnet);
 if(w.jack&&w.retail&&w.brain)eachToy(w,w.jack,tickOddballzPopBox);
 if(w.roboPogo)eachToy(w,w.roboPogo,tickOddballzRoboPogo);
 if(w.retail&&w.snow&&w.brain)eachToy(w,w.resolveSprite(22),tickOddballzFire);
 // 11a0:5096..512e dispatches Snow, LightSwitch, SlimeFood, Lollipop and Dropper in order.
 if(w.retail&&w.snow)eachCompanion(w,w.snow,22,tickOddballzSnow);
 if(w.lightSwitch)tickOddballzLightSwitch(w.lightSwitch,w);
 if(w.retail&&w.slimeFood)eachToy(w,w.slimeFood,tickOddballzSlimeFood);
 if(w.lollipop)eachToy(w,w.lollipop,tickOddballzLollipop);
 if(w.dropper)eachToy(w,w.dropper,tickOddballzDropper);
 // The shell's duties inside the Cat's update (states.js tickOddballzCat) are the first creature's; the next
 // creatures are handed its answer.
 let called;for(const unit of units)called=tickOddballzCat(unit,called);
 // Port addition (notice.js): with two or more in play, a creature may notice another. Nothing with one.
 if(units.length>1)noticeOddballzCreatures(w,units);
 if(w.windowResized){tellOddballzCreatures(w,1);w.windowResized=false;}
 // 11a0:5241..53dd consumes one WM_MOVE latch. The angle subtracts
 // signed WORDs; the squared length subtracts the expanded coordinates.
 if(pointer.windowMoved){
  tellOddballzCreatures(w,0);
  if(w.retail&&w.jack){
   const dx=w.shell.x[1]-w.shell.x[0],dy=w.shell.y[1]-w.shell.y[0];
   const x=s16(dx),y=s16(dy),speed=Math.sqrt(Math.fround(dx*dx+dy*dy)),angle=x||y?Math.atan2(y,x):0;
   for(const box of oddballzToysLike(w,w.jack))pushOddballzPopBoxHead(box,speed,angle);
  }
  pointer.windowMoved=false;
 }
 sortOddballzSprites(w.list);
 if(!w.publishShelfContents)for(const {egg} of every)if(egg.holder===w.shelf)setOddballzSpriteRect(egg,w.shelf.paintedTray?.crate??oddballzEggCrateRect(w.crate,w.place),w.stage);
 w.updates++;
}
// A new size of the window (WM_SIZE, then the next update): the stage takes it; the shelf's strip is kept inside
// (1130:0739 from 1150:1cf4).
export function resizeOddballzWorld(w,stage){
 if(stage.width!==w.stage.width||stage.height!==w.stage.height)w.windowResized=true;
 const {left,right}=w.shelf.rect;
 w.stage.width=stage.width;w.stage.height=stage.height;w.shell.width=stage.width;w.shell.height=stage.height;
 w.place=oddballzShelfKeptInside(w.stage,w.place,{width:right-left});
 for(const {cat} of w.allUnits??oddballzUnits(w))if(cat.being)cat.being.stage={...w.stage};
}
// The stage drawn (1080:19f5): the background, then the sprites shown in the list's order, the first under the rest.
// The shelf draws its funnel frame only while the funnel sprite is not out, and the eggs at home; the funnel sprite
// "FunlA" at its rectangle; the egg its filmstrip's frame at its rectangle's corner; the creature its frame.
function publishCompactShelfSlot(w,owner,icon,base,slot){
 const open=w.shelf.field7f73!==0;
 const dx=w.place.x-base.left,dy=w.place.y-base.top;
 const rect={left:icon.left+dx,top:icon.top+dy,right:icon.right+dx,bottom:icon.bottom+dy};
 const bounds=slot===undefined?rect:oddballzShelfSlotRect(rect,slot);
 const made=oddballzToysLike(w,owner);let home=0;
 for(const toy of made){
  if(toy.holder!==w.shelf)continue;
  home=1;toy.takeable=Number(open);
  if(open)setOddballzSpriteRect(toy,bounds,w.stage);
 }
 if(slot!==undefined){
  const tray=w.shelf.paintedTray;
  if(slot===7)tray.foodAtHome=home;
  if(w.toys?.has(owner.type))(tray.copySlots??=[])[slot]=bounds;
  tray.homeToys[slot]=w.toys?.has(owner.type)?oddballzToyOffer(w,slot,owner.type,home):home;
 }
 return rect;
}

// The playpen is indexed. Blend once per creature, after its overlapping balls, then use the nearest
// colour in the displayed palette. Retain one clipped work area per world. Drawing even at zero opacity
// keeps the depth order, whisker clock and random stream in step with an opaque draw.
const creatureLayers=new WeakMap();
function drawTranslucentCreature(w,surface,being,frame,lightsOn){
 const {scene,creatureOpacity:opacity}=w,{pixels,width,height}=surface,r=being.rect;
 const pad=7+Math.max(0,frame.state.eyeWiden??0); // fur can reach seven pixels beyond the ball
 const left=Math.max(0,r.left-pad),right=Math.min(width,r.right+pad);
 const top=Math.max(0,r.top-pad),bottom=Math.min(height,r.bottom+pad);
 if(left>=right||top>=bottom)return drawOddballzBallzFrame(surface,being.scene,frame,lightsOn,w);
 const rgb=scene.shown??scene.rgb,count=(right-left)*(bottom-top);
 let layer=creatureLayers.get(w);
 if(!layer||layer.rgb!==rgb){
  layer={rgb,lookup:scene.shown?oddballzColourLookup(rgb).lookup:scene.colours.lookup};
  creatureLayers.set(w,layer);
 }
 function copy(key){
  if(!layer[key]||layer[key].length<count)layer[key]=new Uint8Array(count);
  for(let y=top;y<bottom;y++)layer[key].set(pixels.subarray(y*width+left,y*width+right),(y-top)*(right-left));
  return layer[key];
 }
 const under=copy('under'),attachment=frame.drawAttachment;
 if(attachment)frame.drawAttachment=()=>{
  // A toy held between two layers of the creature is still opaque beneath the nearer balls.
  // Draw against the filmstrip key so a held pixel the same colour as a rear ball still covers it.
  const before=copy('before'),clear=scene.colours.index(253);
  for(let y=top;y<bottom;y++)pixels.fill(clear,y*width+left,y*width+right);
  attachment();
  let i=0;
  for(let y=top;y<bottom;y++)for(let p=y*width+left,end=y*width+right;p<end;p++,i++)
   if(pixels[p]===clear)pixels[p]=before[i];else under[i]=pixels[p];
 };
 drawOddballzBallzFrame(surface,being.scene,frame,lightsOn,w);
 const blend=(a,b)=>Math.round((rgb[a]*(100-opacity)+rgb[b]*opacity)/100);
 let i=0;
 for(let y=top;y<bottom;y++)for(let p=y*width+left,end=y*width+right;p<end;p++,i++){
  if(pixels[p]===under[i])continue;
  if(opacity===0){pixels[p]=under[i];continue;}
  const a=under[i]*3,b=pixels[p]*3;
  pixels[p]=layer.lookup[oddballzColourKey(blend(a,b),blend(a+1,b+1),blend(a+2,b+2))];
 }
}

export function drawOddballzWorld(w,background=null,surface=null){
 const {scene,stage}=w,clear=scene.colours.index(253),lightsOn=w.lightsOn??true;
 surface??=createOddballzSurface(stage.width,stage.height);
 if(surface.width!==stage.width||surface.height!==stage.height||!(surface.pixels instanceof Uint8Array)||surface.pixels.length!==stage.width*stage.height)
  throw Error('The indexed draw surface must match the stage size.');
 // 1060:17ab maps the RGB black at DS:1402 through 1010:0646's RGB lookup.
 if(!lightsOn)surface.pixels.fill(scene.colours.lookup[0]);
 else if(background&&background.width===stage.width&&background.height===stage.height)surface.pixels.set(background.pixels);else drawOddballzBackground(surface,scene.tile);
 // 1060:0423 draws the background manager's shown owners after the fill.
 // Its secondary TextTips does not use the primary manager's +67 eligibility.
 if(w.textTips&&scene.textPlatform&&(scene.eggTipTables||scene.tipStrings?.size||scene.stageContents?.tipStrings?.size))drawOddballzTextTips(w.textTips,surface,scene.textPlatform);
 let whiskered;
 const units=w.allUnits??oddballzUnits(w),one=units.length===1?units[0]:null;
 const isCat=one?s=>s===one.cat:s=>unitOfCat(units,s)!==undefined,isEgg=one?s=>s===one.egg:s=>unitOfEgg(units,s)!==undefined;
 for(const owner of w.list){
  if(!owner.shown||(!lightsOn&&!owner.field67))continue;
  const cat=isCat(owner);
  const body=cat?owner.being:owner;
  if(!body?.model?.whiskers?.length||(!cat&&!(owner.type>=9&&owner.type<=13)&&!((oddballzToyOf(owner,w.lollipop)||owner.type===29)&&owner.holder===null)))continue;
  const frame=oddballzCreatureDrawing(body);
  if(!cat)frame.pose=body.poseOf(body.state);
  (whiskered??=new Map()).set(owner,{frame,rect:body.publishedRect??body.rect});
 }
 if(whiskered)prepareOddballzStageWhiskers(surface,whiskered,lightsOn,w);
 for(const s of w.list){
  if(!lightsOn&&!s.field67)continue; // 1080:19f5, before the owner's +1c draw
  if(s===w.shelf){
   const layout=w.publishShelfContents?.();
   const eggs=layout?.trayEggs??oddballzEggsAtHome(w.crate).sort((a,b)=>a.slot-b.slot);
   if(!layout&&w.legacyCreatureStage){
    // 1150:4b86 publishes the slot rectangles from this paint. Input may
    // arrive after another physics step has already moved the Shelf.
    let tray=w.shelf.paintedTray;
    const player=w.shelf.staticButtons?.player,frame=player?.strip.frames[player.current];
    if(!tray||tray.frame!==frame||tray.shelf.left!==w.place.x||tray.shelf.top!==w.place.y){
     tray=w.shelf.paintedTray=oddballzCrateRects(w.crate,w.place,frame);tray.frame=frame;
     if(w.shelfPopup||w.textTips){
      const base=frame??scene.shelf.named('ShlfA'),dx=w.place.x-base.left,dy=w.place.y-base.top;
      tray.helpSlots=ODDBALLZ_SHELF_TOYS.map(name=>{
       const icon=scene.shelf.named(name);
       return {left:icon.left+dx,top:icon.top+dy,right:icon.right+dx,bottom:icon.bottom+dy};
      }).concat(tray.slots);
     }
     if(scene.dropperStrip||scene.ballStrip||scene.magnetStrip||scene.windStrip||scene.jackStrip||scene.foodStrip||scene.rayStrip||scene.fireStrip||scene.moleculeStrip||scene.lollipop){
      const base=frame??scene.shelf.named('ShlfA');
      if(w.slimeFood)tray.foodSlot={};
      tray.toyBounds=compactOddballzToyBounds(scene.shelf,w.place.x-base.left,w.place.y-base.top,tray.foodSlot);
      tray.homeToys=new Uint8Array(13).fill(1);
     }
    }
    const home=tray.home??=new Uint8Array(12);
    home.fill(0);
    if(w.shelf.field7f73&&w.shelf.field7f77)for(const egg of eggs)home[egg.slot-1]=1;
    const base=frame??scene.shelf.named('ShlfA');
    if(w.compactDarkSwitch){
     const switchRect=publishCompactShelfSlot(w,w.lightSwitch,lightsOn?scene.shelf.named('SwchA'):w.compactDarkSwitch,base);
     if(tray.helpSlots)tray.helpSlots[10]=switchRect;
    }
    if(scene.flavorStrip)publishCompactShelfSlot(w,w.flavorPicker,scene.shelf.named('ViewA'),base);
    if(scene.dropperStrip&&w.dropper){
     publishCompactShelfSlot(w,w.dropper,scene.shelf.named('DropA'),base,11);
    }
    if(scene.ballStrip&&w.bigMetalBall){
     publishCompactShelfSlot(w,w.bigMetalBall,scene.shelf.named('BallA'),base,1);
    }
    if(scene.jackStrip&&w.jack){
     publishCompactShelfSlot(w,w.jack,scene.shelf.named('JackA'),base,4);
    }
    if(scene.windStrip&&w.roboPogo){
     publishCompactShelfSlot(w,w.roboPogo,scene.shelf.named('WindA'),base,5);
    }
    if(w.atomicBall){
     publishCompactShelfSlot(w,w.atomicBall,scene.shelf.named('MoleA'),base,3);
    }
    if(w.fire){
     publishCompactShelfSlot(w,w.fire,scene.shelf.named('FireA'),base,6);
    }
    if(w.raygun){
     publishCompactShelfSlot(w,w.raygun,scene.shelf.named('RGunA'),base,0);
    }
    if(scene.foodStrip&&w.slimeFood){
     publishCompactShelfSlot(w,w.slimeFood,scene.shelf.named('BarsA'),base,7);
    }
    if(scene.lollipop&&w.lollipop){
     publishCompactShelfSlot(w,w.lollipop,scene.shelf.named('LPopA'),base,8);
    }
    if(scene.magnetStrip&&w.magnet){
     publishCompactShelfSlot(w,w.magnet,scene.shelf.named('MagnA'),base,2);
    }
    for(const {egg} of units)if(egg.holder===w.shelf)setOddballzSpriteRect(egg,tray.crate,w.stage);
   }
   // The retail layout publishes the tray in paint order and marks the slots of the eggs that are out in home.
   drawOddballzShelf(surface,scene.shelf,{clear,place:w.place,funnel:!w.crate.funnel,eggs,home:layout?.home??s.paintedTray?.homeToys,owner:layout?w.shelf:null,foodOffset:w.shelf.field8265,
    tray:w.crate.tray,drawEggTrayNumber:scene.textPlatform?.drawEggTrayNumber,staticButtons:w.shelf.staticButtons,shelfOpen:w.shelf.field7f73!==0,crateOpen:w.shelf.field7f73!==0&&w.shelf.field7f77!==0,darkSwitch:!lightsOn&&w.compactDarkSwitch});
  }
  else if(s===w.shelfPopup)drawOddballzShelfPopup(s,surface,scene.textPlatform);
  else if(s===w.funnel){if(s.shown&&scene.funnel)drawOddballzFrame(surface,scene.funnel.named('FunlA'),s.rect.left,s.rect.top,clear);}
  else if(isEgg(s)){if(s.shown&&s.player)drawOddballzFrame(surface,s.player.strip.frames[s.player.current],s.rect.left,s.rect.top,clear);}
  else if(oddballzToyOf(s,w.jack)&&s.shown&&s.holder===null&&s.player?.current!==undefined)
   drawOddballzPopBox(s,w,surface,clear);
  else if(s===w.flavorPicker&&s.shown&&s.field7f7b)drawOddballzFlavorPicker(s,w,surface,clear);
  else if((s.type===22||s.type===16||(oddballzToyOf(s,w.atomicBall)&&w.quark)||oddballzToyOf(s,w.magnet)||oddballzToyOf(s,w.roboPogo)||oddballzToyOf(s,w.dropper)||oddballzToyOf(s,w.bigMetalBall)||oddballzToyOf(s,w.rayBullet)||oddballzToyOf(s,w.slimeFood)||
           (oddballzToyOf(s,w.quark)&&s.player.current!==undefined))&&s.shown&&s.holder===null&&s.player)
   drawOddballzFrame(surface,s.player.strip.frames[s.player.current],s.rect.left,s.rect.top,clear);
  else if(s.shown&&s.being&&isCat(s)){
   const frame=whiskered?.get(s)?.frame??oddballzCreatureDrawing(s.being);
   if(lightsOn&&s.attachedType===20){
    frame.attachedBall=s.attachedBall;
    // Jack +20 calls its multipart +1c, including the spring head.
    // Port addition (units.js, toy-copies.js): what a creature holds is looked up as that creature does, here and
    // below (holder: its unit): its own eye, where every creature has a pair, and its own copy of a toy. Looked up
    // through the room, an eye in a later creature's mouth was drawn as the first creature's.
    const holder=one??unitOfCat(units,s);
    frame.drawAttachment=()=>drawOddballzPopBox(oddballzAttachedSprite(holder,s),w,surface,clear);
   }else if(lightsOn&&((s.attachedType>=16&&s.attachedType<=24)||s.attachedType===26)){
    frame.attachedBall=s.attachedBall;
    frame.drawAttachment=()=>{
     // 1080:0a53 -> +20 -> physical Filmstrip +1c (1130:2d0e).
     // The attachment draws even when its stage owner is hidden. LightSwitch
     // (26) has this receiver too, but its constructor supplies no player.
     const toy=oddballzAttachedSprite(one??unitOfCat(units,s),s);
     if(toy.player&&toy.holder===null)
      drawOddballzFrame(surface,toy.player.strip.frames[toy.player.current],toy.rect.left,toy.rect.top,clear);
    };
   }else if(lightsOn&&((s.attachedType>=9&&s.attachedType<=13)||s.attachedType===25)){
    frame.attachedBall=s.attachedBall;
    frame.drawAttachment=()=>{
     // 1080:0a82 passes the attached owner's +6d rectangle to its +1c.
     // Its position already follows the anchor through the physical update.
     const owner=oddballzAttachedSprite(one??unitOfCat(units,s),s);
     if(owner.type===25&&owner.holder!==null)return;
     const attached=oddballzCreatureDrawing(owner);
     attached.pose=owner.poseOf(owner.state);
     drawOddballzBallzFrame(surface,scene.drawing,attached,lightsOn,w);
    };
   }
   if(w.creatureOpacity<100)drawTranslucentCreature(w,surface,s.being,frame,lightsOn);
   else drawOddballzBallzFrame(surface,s.being.scene,frame,lightsOn,w);
  }
  else if(s.shown&&((s.type>=9&&s.type<=13)||((oddballzToyOf(s,w.lollipop)||s.type===29)&&s.holder===null))){
   const r=s.rect;
   if(r.right<=0||r.bottom<=0||r.left>=stage.width||r.top>=stage.height||r.left>=r.right||r.top>=r.bottom)continue;
   // Food +1c (1108:12bc), released Snow (1140:299e) and Lollipop (1158:bce2)
   // draw the working BallState at +c79 with the owner's realized materials.
   let frame=whiskered?.get(s)?.frame;
   if(!frame){frame=oddballzCreatureDrawing(s);frame.pose=s.poseOf(s.state);}
   drawOddballzBallzFrame(surface,scene.drawing,frame,lightsOn,w);
  }
 }
 const {left,top,right,bottom}=w.shelf.rect;
 return{surface,shelf:{x:left,y:top,width:right-left,height:bottom-top}};
}
// The cursor the page shows: the window class's (the one set last), as the resource number.
export const oddballzWorldCursor=w=>w.hand.classCursor===null?null:ODDBALLZ_CURSOR_RESOURCE+w.hand.classCursor;
