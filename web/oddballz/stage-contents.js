import {createOddballzFilmstripPlayer,oddballzFilmstripSequenceLength} from './egg.js';
import {createOddballzFoodOwner} from './food.js';
import {createOddballzLollipop} from './lollipop.js';
import {createOddballzSnow} from './snow.js';
import {createOddballzRayBullet,rayBulletPath} from './raygun.js';
import {createOddballzQuark,quarkPath} from './quark.js';
import {createOddballzJackHead} from './jack-head.js';
import {createOddballzTextTips} from './text-tips.js';
import {createOddballzShelfPopup} from './shelf-popup.js';
import {bindOddballzScriptSound} from './script.js';
import {createOddballzSoundOwner} from './sound-queue.js';
import {playOddballzEggVoice} from './cat-sound.js';
import {publishOddballzShelfContents} from './shelf-contents.js';
import {createOddballzShelfLimbo,createOddballzUtility,createOddballzLightSwitch,createOddballzGrubJar,createOddballzRaygun,
 createOddballzBigMetalBall,createOddballzMagnet,createOddballzMolecule,createOddballzJack,createOddballzWind,
 createOddballzFire,createOddballzDropper,createOddballzSlimeFood,createOddballzFlavor,dirtyOddballzPhysicalOwner,playOddballzPhysicalSound} from './physical-owner.js';

// 11a0:1bbb prepends each physical owner. The public world already owns
// Shelf, Funnel, Limbo, Cursor, Cat and Egg; retain them at their native positions.
export function initializeOddballzStageContents(world,resources,{measureTextHeight,soundContext}){
 const {shelf,crate,list}=world,assets=resources.shelf;
 const profile=world.profileInts??=new Map();
 // 1108:0d47 reads profile rows 21..24 (1020:01bb, the game's own section) into the four sliders of every Food owner:
 // the three Grubz and both eyes read the same four rows. They are the option rows 'toy/21'..'toy/24' here.
 const stored=world.scene?.creatureProfiles?.toyOptions;
 for(let id=21;id<=24;id++){const value=stored?.get(id);if(Number.isInteger(value))profile.set(id,value);}
 const context={shelf,crate,stage:world.stage,random:world.random,retail:world.retail,
  stageRoot:'',soundContext,measureTextHeight,resolveSprite:world.resolveSprite,
  otherEggs:()=>world.allUnits?.length>1?world.allUnits.slice(1).map(unit=>unit.egg):undefined,
  readTicks:()=>Math.trunc((soundContext.readTicks()>>>0)/17),
  readProfileInt:(id,fallback)=>profile.get(id)??fallback};
 const register=(owner,index=0)=>{
  if(owner.sprite&&soundContext.platform?.readShell)bindOddballzScriptSound(owner.sprite,owner,world.shell);
  list.splice(index,0,owner);dirtyOddballzPhysicalOwner(owner);
  return owner;
 };

 // At 1e6d Shelf and Funnel are the only registered receivers. Type 4 is
 // constructed at 1eb2, so 233c assigns the null search result to ShelfLimbo.
 const early=list.slice(list.indexOf(world.funnel));
 register(createOddballzShelfLimbo(assets,{...context,resolveSprite:type=>early.find(owner=>owner.type===type)??null}),
  list.indexOf(world.funnel));
 // 11a0:2118/2136 and 21fd/221b set up and prepend the two Utility
 // owners at shell +52/+56. LightSwitch follows them at 22e4.
 const afterCursorCreation=list.indexOf(world.cursorSprite);
 for(const type of [6,7])register(createOddballzUtility(type,assets,context),afterCursorCreation);
 world.lightSwitch=register(createOddballzLightSwitch(assets,context),afterCursorCreation);

 // 260d..29cb, after Cat and before Egg. Keep the live Food owners in ID
 // order for the secondary-machine starts at 3b8a, after the Cat starts.
 world.foodOwners=[];
 for(let type=9;type<=13;type++){
  const owner=createOddballzFoodOwner(type,resources.food,context);
  register(owner,list.indexOf(world.egg)+1);world.foodOwners.push(owner);
 }
 // Port addition (units.js: the eyes): the pair of eyes of a creature unit after the first, made as the stage's
 // two are and updated after them. unit: the unit's view; unitOf(eye): the unit of the creature the eye belongs to
 // now, whose lookup the eye's routines use (an eye can change creature).
 world.makeEyes=(unit,unitOf)=>[12,13].map(type=>{
  let eye=null;
  eye=createOddballzFoodOwner(type,resources.food,{...context,resolveSprite:wanted=>(eye?unitOf(eye):unit).resolveSprite(wanted)});
  eye.eyeCat=unit.cat;
  register(eye,list.indexOf(world.egg)+1);world.foodOwners.push(eye);
  return eye;
 });
 // 1108:0360, the Food destructor, writes its four sliders to rows 21..24 (1020:0200). The stage's destructor
 // 11a0:0cce deletes its owners in the order of their types, so what a clean exit leaves in the profile is the
 // sliders of the last one, type 13 (the second eye). A page has no such exit: the rows are written with the page's
 // other checkpoints (app.js: leaving, hiding, every 60 seconds), each when it differs from what was read or last
 // written, so the first checkpoint of a fresh profile writes all four as the original's first exit does.
 world.checkpointFoodSliders=()=>{
  if(!world.scene?.writeToyOptions)return;
  const changes=new Map();
  world.foodOwners[4].sliders.forEach((slider,i)=>{if(slider.value!==profile.get(21+i))changes.set(21+i,slider.value);});
  if(!changes.size)return;
  for(const [id,value] of changes){profile.set(id,value);stored?.set(id,value);}
  // A write that failed is made again by the next checkpoint.
  return Promise.resolve(world.scene.writeToyOptions(changes)).then(written=>{
   if(written===false)for(const id of changes.keys())profile.delete(id);
   return written;
  });
 };
 if(world.shelfSound){
  const egg=world.egg;
  egg.sound=createOddballzSoundOwner(soundContext.shared,{...soundContext,random:world.random});
  egg.sound.setup(assets.defaultSounds,'');
  world.playEggSound=id=>playOddballzPhysicalSound(egg,id,world.shell);
  world.playEggVoice=(code,id)=>playOddballzEggVoice(world,code,id);
 }
 for(const create of [createOddballzGrubJar,createOddballzRaygun])register(create(assets,context));
 if(assets.filmstrips.has(rayBulletPath)){
  world.rayOption=()=>Math.max(0,Math.min(1,(profile.get(100)??0)<<16>>16));
  world.rayBullet=register(createOddballzRayBullet(assets,{...context,rayOption:world.rayOption,colourIndex:id=>world.scene.colours.index(id)}));
 }
 world.bigMetalBall=register(createOddballzBigMetalBall(assets,context));
 world.magnet=register(createOddballzMagnet(assets,context));
 world.atomicBall=register(createOddballzMolecule(assets,context));
 if(assets.filmstrips.has(quarkPath))world.quark=register(createOddballzQuark(assets,context));
 world.jack=register(createOddballzJack(assets,context));
 const wind=register(createOddballzWind(assets,context));
 if(world.retail&&world.brain)world.roboPogo=wind;
 register(createOddballzFire(assets,context));
 // 11a0:33e0/3485/34a5, after Fire and before Dropper. Older retail packages lack SNOW.
 if(!context.retail||assets.snow)world.snow=register(createOddballzSnow(assets,context));
 const dropper=register(createOddballzDropper(assets,context));
 if(world.retail&&world.brain)world.dropper=dropper;
 world.slimeFood=register(createOddballzSlimeFood(assets,context));
 const lollipop=register(createOddballzLollipop(assets,context));
 if(world.retail&&world.brain)world.lollipop=lollipop;
 // 384d registers Text with the secondary stage manager, before Flavor.
 world.textTips=createOddballzTextTips({defaultSounds:assets.defaultSounds,tipStrings:resources.tipStrings},context);
 world.secondarySprites.unshift(world.textTips);
 // 11a0:3916/3936 registers the popup with the primary manager before Flavor.
 if(resources.popupStrings)world.shelfPopup=register(createOddballzShelfPopup(resources.popupStrings,assets,context));
 world.flavorPicker=register(createOddballzFlavor(assets,context));
 // 11a0:3af4..3b14. Head is the last physical owner prepended to the main list.
 world.jackHead=register(createOddballzJackHead(assets,context));

 // 1150:0214 opens shelf and crate and clears all thirteen button offsets.
 // The public Shelf draws its original SHLF strip starting on ShlfA.
 const player=createOddballzFilmstripPlayer(crate.strip);
 player.current=crate.strip.named('ShlfA').index;
 Object.assign(shelf,{player,field7f73:1,field7f75:0,field7f77:1,field8259:0,buttonFrameOffsets:new Int16Array(13),
  fieldaf:1,fieldb5:0,fieldb7:0,fieldb9:0,fieldbb:0,
  field825b:0,field825d:oddballzFilmstripSequenceLength(player,crate.strip.named('GJarA').index),field825f:0,
  field8261:0,field8263:oddballzFilmstripSequenceLength(player,crate.strip.named('BarsA').index),field8265:0,field8267:10,field8269:7});
 world.publishShelfContents=()=>publishOddballzShelfContents(shelf,shelf.rect,context);
}
