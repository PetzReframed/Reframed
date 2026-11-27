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
import {oddballzCopiesOf,oddballzLinkSprite,oddballzToyOffer} from './toy-copies.js';
import {createOddballzShelfLimbo,createOddballzUtility,createOddballzLightSwitch,createOddballzGrubJar,createOddballzRaygun,
 createOddballzBigMetalBall,createOddballzMagnet,createOddballzMolecule,createOddballzJack,createOddballzWind,
 createOddballzFire,createOddballzDropper,createOddballzSlimeFood,createOddballzFlavor,dirtyOddballzPhysicalOwner,playOddballzPhysicalSound} from './physical-owner.js';

export function initializeOddballzEggSound(world,table,soundContext){
 const egg=world.egg;
 egg.sound=createOddballzSoundOwner(soundContext.shared,{...soundContext,random:world.random});
 egg.sound.setup(table,'');
 world.playEggSound=id=>playOddballzPhysicalSound(egg,id,world.shell);
}

export function initializeOddballzToyFactory(world,assets,context,register){
 // Port addition (toy-copies.js): world.toys lists the sprites of each toy type that leaves the Shelf, the first made
 // first, and world.makeToy(type) makes one as this set-up makes it: the type's own constructor (the original's
 // constructor and set-up, with whatever random numbers they draw), then the stage's list. The set-up below makes
 // the first sprite of each type through it, at the place and in the order it always had; one made after that is a
 // copy and carries its number.
 const makers=new Map([[16,createOddballzRaygun],[17,createOddballzBigMetalBall],[18,createOddballzMagnet],[19,createOddballzMolecule],
  [20,createOddballzJack],[21,createOddballzWind],[22,createOddballzFire],[23,createOddballzDropper],[24,createOddballzSlimeFood],[25,createOddballzLollipop]]);
 Object.defineProperty(world,'toys',{value:new Map(),writable:true,configurable:true});
 Object.defineProperty(world,'companions',{value:new Map(),writable:true,configurable:true});
 const ownSamples=()=>true;
 world.makeToy=type=>{
  const toy=register(makers.get(type)(assets,context)),made=world.toys.get(type);
  if(made===undefined){world.toys.set(type,[toy]);return toy;}
  toy.copy=made.push(toy)-1;world.copiedToys=(world.copiedToys??0)+1;
  // A toy that has copies stops only the samples it started itself (sound-queue.js ownSamplesOnly): the original's
  // stop silences the whole device, with which one of several Pop Boxes would cut the others' tunes and the
  // creatures' voices at every start and stop. The one sprite of a type keeps the original's stop.
  for(const sprite of made)if(sprite.sound)sprite.sound.ownSamplesOnly=ownSamples;
  // The original has one Head sprite (type 37, 1140:16e5), which borrows the one Jack's filmstrip. Each Pop Box of
  // several has its own: the stage's is the first box's, and a copy's is made here on the copy's filmstrip.
  if(type===20){
   if(made.length===2&&world.jackHead)oddballzLinkSprite(made[0],world.jackHead);
   oddballzLinkSprite(toy,register(createOddballzJackHead(assets,{...context,resolveSprite:wanted=>wanted===20?toy:context.resolveSprite(wanted)})));
  }
  // The original has one ray (RaygunBullet, type 27), one Snow (29) and one Quark (Particle, 28) for its one
  // Transformer, Sno-Blaster and Atomic Ball, and each allows one in flight. Each copy of those toys has its own,
  // made here as the stage makes the first (the Snow is a ball model, whose script sprite draws 150 random numbers),
  // so that no copy waits for another's shot. The stage's own is the first toy's. world.companions lists them by
  // their type, the stage's first; a copy's carries the copy's number.
  const shot=type===16&&world.rayBullet?[27,world.rayBullet,()=>createOddballzRayBullet(assets,{...context,rayOption:world.rayOption,colourIndex:id=>world.scene.colours.index(id)})]:
   type===22&&world.snow?[29,world.snow,()=>createOddballzSnow(assets,context)]:
   type===19&&world.quark?[28,world.quark,()=>createOddballzQuark(assets,context)]:null;
  if(shot){
   const [kind,first,create]=shot;
   if(made.length===2){oddballzLinkSprite(made[0],first);world.companions.set(kind,[first]);}
   const own=register(create());
   own.copy=toy.copy;oddballzLinkSprite(toy,own);world.companions.get(kind).push(own);
  }
  return toy;
 };
}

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
  // Port addition (toy-copies.js), for the Shelf's layout: the sprites of a toy that has copies, and whether a slot
  // shows its toy.
  copiesOf:type=>oddballzCopiesOf(world,type),toyOffer:(slot,type,home)=>oddballzToyOffer(world,slot,type,home),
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
  initializeOddballzEggSound(world,assets.defaultSounds,soundContext);
  world.playEggVoice=(code,id)=>playOddballzEggVoice(world,code,id);
 }
 initializeOddballzToyFactory(world,assets,context,register);
 register(createOddballzGrubJar(assets,context));
 world.makeToy(16);
 if(assets.filmstrips.has(rayBulletPath)){
  world.rayOption=()=>Math.max(0,Math.min(1,(profile.get(100)??0)<<16>>16));
  world.rayBullet=register(createOddballzRayBullet(assets,{...context,rayOption:world.rayOption,colourIndex:id=>world.scene.colours.index(id)}));
 }
 world.bigMetalBall=world.makeToy(17);
 world.magnet=world.makeToy(18);
 world.atomicBall=world.makeToy(19);
 if(assets.filmstrips.has(quarkPath))world.quark=register(createOddballzQuark(assets,context));
 world.jack=world.makeToy(20);
 const wind=world.makeToy(21);
 if(world.retail&&world.brain)world.roboPogo=wind;
 world.makeToy(22);
 // 11a0:33e0/3485/34a5, after Fire and before Dropper. Older retail packages lack SNOW.
 if(!context.retail||assets.snow)world.snow=register(createOddballzSnow(assets,context));
 const dropper=world.makeToy(23);
 if(world.retail&&world.brain)world.dropper=dropper;
 world.slimeFood=world.makeToy(24);
 const lollipop=world.makeToy(25);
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
