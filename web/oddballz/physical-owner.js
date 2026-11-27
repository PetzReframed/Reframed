//Named1130 physical owners:030e ->1080:0228 + absent-only sound setup.
//ShelfLimbo1150:628e/632f and GrubJar7655/76f3 use actual shared physical
//storage. Their later input handlers/world registration are separate; no
//mode1 body or fake periodic handler is installed for these owners.
import {createOddballzSprite,createOddballzFilmstripOwner,setupOddballzFilmstripOwner,oddballzFilmstripSequenceLength} from './egg.js';
import {createOddballzSoundOwner} from './sound-queue.js';
import {expireOddballzBaseEmotion} from './states.js';
import {oddballzCatWantsToPlay} from './cat-periodic.js';
import {oddballzCreatureFor,oddballzUnits,recordOddballzCreatures,tellOddballzCreatures} from './units.js';
const fail=message=>{throw Error(message);},s16=value=>value<<16>>16;
// 1130:204e (+1c8) and 210d (+1cc), with a zero loop override.
export function prepareOddballzPhysicalSound(owner,id){
 const request=owner.soundRequest??={},defaults=owner.sound.requestDefaults;
 request.loop=defaults.field3a;request.pan=defaults.field3c;request.pitch=defaults.field40;
 request.volume=defaults.field44;request.filenameFlag=0;request.id=id;
 return request;
}
// 1130:1ffb (+1c4): the owner's sound-player +1c (1018:1f02: every sounding
// sample of the device stops, and rand is drawn) and then +18 (1f44: its queue
// empties). Emptying the queue alone leaves a looped sample sounding on the mixer.
export function stopOddballzPhysicalSound(owner){
 owner.sound.stop();owner.sound.clear();
}
export function playOddballzPhysicalSound(owner,id,shell){
 const request=prepareOddballzPhysicalSound(owner,id);
 owner.sound.admit(request,shell);
}
function resolve(context,type,nullable=false){
 if(typeof context?.resolveSprite!=='function')fail(`Physical owner requires a resolver for type${type}.`);
 const owner=context.resolveSprite(type);
 // A stage search may return null, including the first ShelfLimbo setup
 // before type 4 is registered. Undefined and wrong owners remain errors.
 if(nullable&&owner===null)return null;
 if(!owner||typeof owner!=='object'||owner.type!==type)fail(`Physical owner requires the actual type${type} owner.`);
 return owner;
}
function globalShelf(context){
 const owner=context?.shelf;
 if(!owner||typeof owner!=='object'||owner.type!==1)fail('Physical Shelf put-away requires the global Shelf owner.');
 return owner;
}
//1080:0395/0531: only the null-rectangle +14(null,1) branch used here.
//The actual inline dirty words survive until their native consumer handles
//them. This does not emulate non-null rectangle union or add a callback.
export function dirtyOddballzPhysicalOwner(owner){owner.fieldb3=1;owner.fieldb1=1;}
export function showOddballzPhysicalOwner(owner){owner.shown=1;dirtyOddballzPhysicalOwner(owner);}
export function hideOddballzPhysicalOwner(owner){owner.shown=0;dirtyOddballzPhysicalOwner(owner);}

//1130:220e ->1080:0329. Resolve Shelf again only if the first non-null
//result matches the next/current holder; dirty it before storing the pointer.
export function setOddballzPhysicalHolder(owner,next,context){
 const shelf=resolve(context,1,true);
 if(shelf!==null&&(next===shelf||owner.holder===shelf))dirtyOddballzPhysicalOwner(resolve(context,1));
 owner.holder=next;
}
//1130:22a2 uses the global DS82dc Shelf, not the stage's type lookup. Read
//the global pointer again after dirty dispatch, as22da/22de do natively.
export function putOddballzPhysicalInShelf(owner,away,context){
 owner.field7e67=1;dirtyOddballzPhysicalOwner(globalShelf(context));
 if(s16(away)!==0){
  owner.z=-11000;setOddballzPhysicalHolder(owner,globalShelf(context),context);hideOddballzPhysicalOwner(owner);
 }else{
  owner.z=0;setOddballzPhysicalHolder(owner,null,context);showOddballzPhysicalOwner(owner);
 }
}
//1130:233c has no global-Shelf dirty preamble; its away branch resolves4.
export function putOddballzPhysicalInLimbo(owner,away,context){
 owner.field7e67=1;
 if(s16(away)!==0){
  owner.z=-11000;setOddballzPhysicalHolder(owner,resolve(context,4,true),context);hideOddballzPhysicalOwner(owner);
 }else{
  owner.z=0;setOddballzPhysicalHolder(owner,null,context);showOddballzPhysicalOwner(owner);
 }
}

export function initializeOddballzNamedPhysicalOwner(owner,type,name,resources,context){
 //1080:0228 does not use the rectangle setter: stored middle69, holder77,
 //offstage75, optional clamp and dirtyb1/b3 remain as they were.
 if(typeof name!=='string')fail('Named physical setup requires its native name.');
 owner.name=name;
 const previous=owner.previousRect??(owner.previousRect={});
 previous.left=0;previous.top=0;previous.right=0;previous.bottom=0;
 const rect=owner.rect;rect.left=0;rect.top=0;rect.right=0;rect.bottom=0;
 if(!Number.isInteger(type))fail('Named physical setup requires its type byte.');
 owner.type=type&255;owner.fielda3=0;owner.shown=1;
 owner.fieldb5=0;owner.fieldb7=0;owner.fieldb9=0;owner.fieldbb=0;
 // A compact stage may supply the object's pictures or text without a sound device.
 if(resources===null&&!context?.soundContext)return;
 //1130:030e stores the newly constructed owner before reading/setup of
 //CS:02f5 \ptzfiles\odd\oddsnd.txt. Existing non-null sound bypasses every
 //replacement resource/platform input. The parser owns late input failures.
 if(owner.sound==null){
  const {shared,readTicks,play,onOverflow,stopBackend,platform}=context?.soundContext??{};
  owner.sound=createOddballzSoundOwner(shared,{readTicks,play,onOverflow,stopBackend,platform,random:context?.random});
  owner.sound.setup(resources?.defaultSounds,context.stageRoot);
 }
}
export function createOddballzShelfLimbo(resources,context){
 const owner=createOddballzSprite(3);owner.sound=null;
 initializeOddballzNamedPhysicalOwner(owner,3,'ShelfLimbo',resources,context);
 putOddballzPhysicalInLimbo(owner,1,context);
 return owner;
}
export function createOddballzGrubJar(resources,context){
 const owner=createOddballzSprite(15);owner.sound=null;
 initializeOddballzNamedPhysicalOwner(owner,15,'GrubJar',resources,context);
 putOddballzPhysicalInShelf(owner,1,context);
 return owner;
}
// 1140:01cf/026d. Both Utility instances use the generic +08 centre move
// (1130:0373) and +04 rectangle setter (1130:0541).
export function createOddballzUtility(type,resources,context){
 if(type!==6&&type!==7)throw Error('Utility requires native type 6 or 7.');
 const owner=createOddballzSprite(type);
 initializeOddballzNamedPhysicalOwner(owner,type,'Utility',resources,context);
 setOddballzPhysicalHolder(owner,null,context);
 hideOddballzPhysicalOwner(owner);
 return owner;
}

//1150:789c/7952. The final +60 call is1080:07f6's af WORD store,
//not a shown/takeable change.
export function createOddballzLightSwitch(resources,context){
 const owner=createOddballzSprite(26);owner.sound=null;
 owner.field7f73=1;owner.field7f75=0;
 initializeOddballzNamedPhysicalOwner(owner,26,'LightSwitch',resources,context);
 putOddballzPhysicalInShelf(owner,1,context);
 owner.fieldaf=1;
 return owner;
}

// 1150:799e runs after Snow and before the Cat. A press detaches the switch
// for this update only. The native holder setter leaves its depth untouched.
export function tickOddballzLightSwitch(owner,w){
 owner.field7f75=s16(owner.field7f75+1);
 if(!owner.field7f73&&owner.field7f75>0&&owner.field7f75%2520===0)tellOddballzCreatures(w,164);
 if(owner.holder!==null)return;
 if(!w.retail){w.shell.field4=0x12;return;}
 w.held=0;owner.held=0;
 setOddballzPhysicalHolder(owner,w.resolveSprite(1),w);
 toggleOddballzLightSwitch(w,!oddballzCatWantsToPlay(oddballzCreatureFor(w,owner).cat));
}

// 1150:7a87 toggles the visible switch and the stage lighting separately.
export function toggleOddballzLightSwitch(w,report){
 // Port addition (units.js): the lights are the room's, so what the original does to its one Cat is done to each.
 const owner=w.resolveSprite(26),units=oddballzUnits(w);
 owner.field7f73=Number(!owner.field7f73);
 w.lightsOn=!w.lightsOn;
 for(const {cat} of units)cat.field920f=0;
 const notify=id=>{tellOddballzCreatures(w,id);recordOddballzCreatures(w,id,-1);};
 if(owner.field7f73){
  if(owner.field7f75<=28){
   for(const u of units){
    if(u.cat.field920d!==-1)expireOddballzBaseEmotion(u,153);
    else{u.event(163);u.brain.recordEvent(163,-1);}
   }
  }else if(report)notify(161);
 }else if(report)notify(162);
 if(owner.sound)playOddballzPhysicalSound(owner,owner.field7f73?66:65,w.shell);
 owner.field7f75=0;
}

// 1158:128d reads DS:4576 as float, then 457a and 4582 as doubles.
export function createOddballzRaygun(resources,context){
 const owner=createOddballzSprite(16);owner.sound=null;
 owner.friction=0.75;owner.spread=1.0471975511965967;owner.field7f45=0.9;
 initializeOddballzNamedPhysicalOwner(owner,16,'Raygun',resources,context);
 owner.player=createOddballzFilmstripOwner();
 setupOddballzFilmstripOwner(owner.player,'\\art\\flmstrps\\RGun.flm',0,resources);
 owner.fieldaf=1;
 putOddballzPhysicalInShelf(owner,1,context);
 return owner;
}

// 1158:1b43/1cb9. DS:82e0 selects the retail Shelf or the non-retail Limbo.
export function createOddballzBigMetalBall(resources,context){
 const owner=createOddballzSprite(17);owner.sound=null;
 owner.friction=0.95;owner.spread=0;owner.field7f45=0.5;
 owner.field7f73=0;owner.field7f75=0;owner.field7f77=0;
 initializeOddballzNamedPhysicalOwner(owner,17,'BigMetalBall',context.soundContext?resources:null,context);
 const retail=context.retail;
 if(retail===undefined)throw Error('BigMetalBall setup requires the retail flag.');
 if(s16(retail)===0){
  putOddballzPhysicalInLimbo(owner,1,context);
 }else{
  owner.player=createOddballzFilmstripOwner();
  setupOddballzFilmstripOwner(owner.player,'\\art\\flmstrps\\Ball.flm',0,resources);
  owner.fieldaf=1;
  putOddballzPhysicalInShelf(owner,1,context);
 }
 return owner;
}

// 1158:3571/36eb. The retail test follows named sound setup.
export function createOddballzMagnet(resources,context){
 const owner=createOddballzSprite(18);owner.sound=null;
 owner.friction=0.9;owner.spread=1.0471975511965967;owner.field7f45=0;
 owner.field7f73=1;owner.field7f75=0;owner.field7f77=0;owner.field7f79=0;
 initializeOddballzNamedPhysicalOwner(owner,18,'Magnet',resources,context);
 const retail=context.retail;
 if(retail===undefined)fail('Magnet setup requires the retail flag.');
 if(s16(retail)===0)putOddballzPhysicalInLimbo(owner,1,context);
 else{
  owner.player=createOddballzFilmstripOwner();
  setupOddballzFilmstripOwner(owner.player,'\\art\\flmstrps\\Magn.flm',0,resources);
  owner.fieldaf=1;
  putOddballzPhysicalInShelf(owner,1,context);
 }
 return owner;
}

// 1158:462a/477e place Molecule on the Shelf after loading its filmstrip.
export function createOddballzMolecule(resources, context){
 const owner=createOddballzSprite(19);
 owner.sound = null;
 owner.friction = 1;
 owner.spread = 2.0943951023931935;
 owner.field7f45 = -0.5;
 owner.field7f73 = 0;
 initializeOddballzNamedPhysicalOwner(owner, 19, 'Molecule', resources, context);
 owner.player = createOddballzFilmstripOwner();
 setupOddballzFilmstripOwner(owner.player, '\\art\\flmstrps\\Mole.flm', 0, resources);
 owner.fieldaf = 1;
 putOddballzPhysicalInShelf(owner, 1, context);
 return owner;
}

// 1158:5a42 initializes the head using three independent named queries.
export function initializeJackHead(owner,random){
 const p=owner.player,head=p.strip.named('HeadA');
 owner.field7f73=head.left;owner.field7f77=head.right;owner.field7f75=head.top;owner.field7f79=head.bottom;
 const y=s16(Math.trunc(s16(owner.field7f79+owner.field7f75)/2));
 owner.field7fa9=s16(Math.trunc(s16(owner.field7f77+owner.field7f73)/2));owner.field7fab=y;
 owner.field7f77=s16(owner.field7f77-owner.field7f73);owner.field7f73=0;
 owner.field7f79=s16(owner.field7f79-owner.field7f75);owner.field7f75=0;
 owner.field7f81=0;owner.field7f89=0;owner.field7faf=0;owner.field7fb7=0;owner.field7f7b=0;
 owner.field7f7d=p.strip.named('HeadA').index;
 owner.field7f7f=oddballzFilmstripSequenceLength(p,p.strip.named('HeadA').index);
 owner.field7f99=20;owner.field7f91=-1.570796326794895;owner.field7fa1=0.99;owner.field7fad=0;
 owner.field7fbf=s16(s16(random.next())%20);owner.field7fc7=0;owner.field7fc9=0;
 if(s16(random.next())%101<5)owner.field7fcb=58;
 else{
  const choice=s16(random.next())%3;
  owner.field7fcb=choice===1?60:choice===2?61:59;
 }
 owner.field7fcd=-1;owner.field7fcf=0;owner.field7fd1=0;owner.field7fd3=0;
}

// 1158:5781/58e4. Jack initializes the head before +1dc(1).
export function createOddballzJack(resources,context){
 const owner=createOddballzSprite(20);owner.sound=null;
 owner.friction=0.6;owner.spread=1.570796326794895;owner.field7f45=1;
 owner.field7fd5=1;owner.field61=37;
 initializeOddballzNamedPhysicalOwner(owner,20,'Jack',resources,context);
 const retail=context.retail;
 if(retail===undefined)fail('Jack setup requires the retail flag.');
 if(s16(retail)===0)putOddballzPhysicalInLimbo(owner,1,context);
 else{
  owner.player=createOddballzFilmstripOwner();
  setupOddballzFilmstripOwner(owner.player,'\\art\\flmstrps\\Jack.flm',0,resources);
  initializeJackHead(owner,context.random);
  putOddballzPhysicalInShelf(owner,1,context);
 }
 return owner;
}

// 1158:7b8a, 91cc and 9a18 share this sequence after named sound setup.
function placeRetailFilmstripOwner(owner,path,option,resources,context){
 const retail=context.retail;
 if(retail===undefined)fail(owner.name+' setup requires the retail flag.');
 if(s16(retail)===0){
  putOddballzPhysicalInLimbo(owner,1,context);
 }else{
  owner.player=createOddballzFilmstripOwner();
  setupOddballzFilmstripOwner(owner.player,path,option,resources);
  owner.fieldaf=1;
  putOddballzPhysicalInShelf(owner,1,context);
 }
 return owner;
}

// 1158:79fc/7b8a
export function createOddballzWind(resources,context){
 const owner=createOddballzSprite(21);owner.sound=null;
 owner.friction=0.85;owner.spread=1.0471975511965967;owner.field7f45=0.7;
 owner.field7f7d=0;owner.field7f7f=0;owner.field7f87=0;owner.field7f89=0;owner.field7f75=0;
 initializeOddballzNamedPhysicalOwner(owner,21,'Wind',resources,context);
 return placeRetailFilmstripOwner(owner,'\\art\\flmstrps\\Wind.flm',0,resources,context);
}

// 1158:907a/91cc
export function createOddballzFire(resources,context){
 const owner=createOddballzSprite(22);owner.sound=null;
 owner.friction=0.75;owner.spread=1.0471975511965967;owner.field7f45=0.8;
 initializeOddballzNamedPhysicalOwner(owner,22,'Fire',resources,context);
 return placeRetailFilmstripOwner(owner,'\\art\\flmstrps\\Fire.flm',0,resources,context);
}

// 1158:98b9/9a18
export function createOddballzDropper(resources,context){
 const owner=createOddballzSprite(23);owner.sound=null;
 owner.friction=0.85;owner.spread=1.0471975511965967;owner.field7f45=0.65;owner.field7f73=0;
 initializeOddballzNamedPhysicalOwner(owner,23,'Dropper',context.soundContext?resources:null,context);
 return placeRetailFilmstripOwner(owner,'\\art\\flmstrps\\Drop.flm',1,resources,context);
}

// 1158:a429/a59c. DS:45e2 is the stored double used by the constructor.
export function createOddballzSlimeFood(resources,context){
 const owner=createOddballzSprite(24);owner.sound=null;
 owner.friction=0.5;owner.spread=1.570796326794895;owner.field7f45=-2;
 owner.field7f71=11;owner.field7f73=100;
 initializeOddballzNamedPhysicalOwner(owner,24,'Slime Food Sprite',resources,context);
 const retail=context.retail;
 if(retail===undefined)fail('Slime Food Sprite setup requires the retail flag.');
 if(s16(retail)===0){
  putOddballzPhysicalInLimbo(owner,1,context);
 }else{
  owner.player=createOddballzFilmstripOwner();
  setupOddballzFilmstripOwner(owner.player,'\\art\\flmstrps\\Food.flm',1,resources);
  owner.fieldaf=1;
  putOddballzPhysicalInShelf(owner,1,context);
 }
 return owner;
}

// 1150:6725 initializes these four WORDs before named setup.
export function createOddballzFlavor(resources,context){
 const owner=createOddballzSprite(32);owner.sound=null;
 owner.field7f73=0;owner.field7f75=0;owner.field7f77=0;owner.field7f7b=0;
 initializeOddballzNamedPhysicalOwner(owner,32,'Flavor',context.soundContext?resources:null,context);
 owner.player=createOddballzFilmstripOwner();
 setupOddballzFilmstripOwner(owner.player,'\\art\\flmstrps\\View.flm',1,resources);
 putOddballzPhysicalInShelf(owner,1,context);
 return owner;
}
