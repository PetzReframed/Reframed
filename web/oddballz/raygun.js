import {createOddballzSprite,createOddballzFilmstripOwner,setupOddballzFilmstripOwner,clearOddballzFilmstrip,
 queueOddballzFilmstrip,moveOddballzSprite,updateOddballzSprite,oddballzFilmstripIdle,stepOddballzFilmstrip,setOddballzSpriteRect} from './egg.js';
import {initializeOddballzNamedPhysicalOwner,playOddballzPhysicalSound,putOddballzPhysicalInLimbo,
 setOddballzPhysicalHolder,hideOddballzPhysicalOwner} from './physical-owner.js';
import {addPolarVelocity} from './snow-collision.js';
import {hitOddballzFoodWithRay} from './food.js';
import {openOddballzPopBoxLid,startOddballzPopBoxSong} from './pop-box.js';
import {oddballzCreatureFor,oddballzEyesOf,oddballzUnits,recordOddballzCreatures,tellOddballzCreatures} from './units.js';
import {oddballzCopiesOf,oddballzLinkedOf} from './toy-copies.js';

export const rayBulletPath='\\art\\flmstrps\\RBul.flm';
const word=n=>n<<16>>16;

// 1048:33af maps both native colour arguments to current palette indices
// and replaces every matching byte, including row padding, on a private copy.
function selectRayColours(bullet,option,index){
 bullet.field7f73=option;
 const original=bullet.originalStrip;
 if(!option){bullet.player.strip=original;return;}
 const a=index(120),b=index(249),c=index(180),d=index(149);
 const frames=original.frames.map(frame=>{
  const pixels=Uint8Array.from(frame.pixels,n=>n===a?b:n);
  for(let i=0;i<pixels.length;i++)if(pixels[i]===c)pixels[i]=d;
  return {...frame,pixels};
 });
 bullet.player.strip={frames,named:name=>frames[original.named(name).index]};
}

// 1140:02b8/043d. The bullet is a physical sprite with its own filmstrip
// and sound owner. Profile row 100 has authored bounds [0,1] and default 0.
export function createOddballzRayBullet(resources,context){
 const bullet=createOddballzSprite(27);
 Object.assign(bullet,{field67:1,takeable:0,friction:1,spread:0,field7f45:-1,
  field7f73:context.rayOption(),field7f75:0,contacts:new Int16Array(38)});
 initializeOddballzNamedPhysicalOwner(bullet,27,'RaygunBullet',resources,context);
 bullet.player=createOddballzFilmstripOwner();
 setupOddballzFilmstripOwner(bullet.player,rayBulletPath,1,resources);
 bullet.originalStrip=bullet.player.strip;
 if(bullet.field7f73)selectRayColours(bullet,bullet.field7f73,context.colourIndex);
 putOddballzPhysicalInLimbo(bullet,1,context);bullet.fieldaf=1;
 return bullet;
}

// 1140:1118. A second attempt during flight plays the empty gun cue on
// the bullet's own channel. The firing point is the gun's stored middle.
// gun (port addition, toy-copies.js): among copies of the Transformer, the one that fires; the one gun otherwise.
export function launchOddballzRayBullet(bullet,w,gun=w.resolveSprite(16)){
 const {x,y}=gun.middle;
 if(bullet.field7f75){playOddballzPhysicalSound(bullet,103,w.shell);return;}
 playOddballzPhysicalSound(bullet,104,w.shell);bullet.field7f75=1;
 putOddballzPhysicalInLimbo(bullet,0,w);
 moveOddballzSprite(bullet,word(x-15),word(y+15),w.stage);
 clearOddballzFilmstrip(bullet.player);queueOddballzFilmstrip(bullet.player,'FiredA');
 tellOddballzCreatures(w,63);
}

// 1140:06ef..0a51. Save all contacts before applying the first response.
// +40 searches both stage lists and otherwise returns the first Eye.
const lookup=(w,id)=>w.list.find(s=>s.type===id)??w.secondarySprites.find(s=>s.type===id)??w.resolveSprite(12);
function markContacts(bullet,w){
 const {left,top,right,bottom}=bullet.rect,units=oddballzUnits(w);
 for(let id=0;id<bullet.contacts.length;id++){
  bullet.contacts[id]=0;
  if(id===8&&units.length>1){
   // Port addition (units.js): with several creatures, the first one out that the ray overlaps is the one hit.
   bullet.hitUnit=units.find(({cat})=>cat.holder===null&&cat.z!==-20000&&cat.sm.state!==71&&
    Math.max(left,cat.rect.left)<Math.min(right,cat.rect.right)&&Math.max(top,cat.rect.top)<Math.min(bottom,cat.rect.bottom));
   if(bullet.hitUnit)bullet.contacts[id]=1;
   continue;
  }
  if(id===14&&units.length>1){
   // And the first loose egg it overlaps, whichever unit's.
   bullet.hitEgg=units.map(unit=>unit.egg).find(egg=>egg.holder===null&&
    Math.max(left,egg.rect.left)<Math.min(right,egg.rect.right)&&Math.max(top,egg.rect.top)<Math.min(bottom,egg.rect.bottom));
   if(bullet.hitEgg)bullet.contacts[id]=1;
   continue;
  }
  // And the first eye of a side it overlaps that the ray can move, whichever creature's (units.js: the eyes;
  // hitEyes keeps it for the response). The lookup below finds one sprite of the type, so every other creature's
  // eye let the ray through.
  const eyes=id===12||id===13?oddballzEyesOf(w,id):null;
  if(eyes){
   const hit=eyes.find(eye=>eye.holder===null&&eye.behavior.state!==5&&eye.sm.state!==1&&
    Math.max(left,eye.rect.left)<Math.min(right,eye.rect.right)&&Math.max(top,eye.rect.top)<Math.min(bottom,eye.rect.bottom));
   (bullet.hitEyes??=[])[id-12]=hit;
   if(hit)bullet.contacts[id]=1;
   continue;
  }
  // Port addition (toy-copies.js): among copies of a toy, the first one out of the Shelf that the ray overlaps
  // (hitToys keeps it for the response); the gun's own type is passed over, as below.
  const made=oddballzCopiesOf(w,id);
  if(made){
   const hit=id===16?undefined:made.find(toy=>toy.holder===null&&
    Math.max(left,toy.rect.left)<Math.min(right,toy.rect.right)&&Math.max(top,toy.rect.top)<Math.min(bottom,toy.rect.bottom));
   (bullet.hitToys??=new Map()).set(id,hit);
   if(hit)bullet.contacts[id]=1;
   continue;
  }
  if(id<8||id>25||id===15||id===16)continue;
  const target=lookup(w,id);
  if(!target||(w.legacyCreatureStage&&target.type!==id)||target.holder!==null)continue;
  const r=target.rect;
  if(Math.max(left,r.left)>=Math.min(right,r.right)||Math.max(top,r.top)>=Math.min(bottom,r.bottom))continue;
  if(id===8&&(target.z===-20000||target.sm.state===71))continue;
  if(id>=9&&id<=13&&(target.behavior.state===5||target.sm.state===1))continue;
  bullet.contacts[id]=1;
 }
 return bullet.contacts.indexOf(1);
}
function applyContact(w,id,bullet){
 if(id===8)return w.rayOption()===0?64:65;
 if(id>=9&&id<=11){hitOddballzFoodWithRay(lookup(w,id),w);return 66;}
 if(id<0)return 66;
 const copy=oddballzCopiesOf(w,id)?bullet.hitToys?.get(id):undefined;
 // Port addition (units.js): the eye the ray met, among several creatures' (markContacts).
 const eye=(id===12||id===13)&&oddballzEyesOf(w,id)?bullet.hitEyes?.[id-12]:undefined;
 const target=id===14&&oddballzUnits(w).length>1?bullet.hitEgg:eye??copy??lookup(w,id),roll=()=>word(w.random.next());
 if(id===21){target.field7f73=60;return 66;}
 if(id===20){
  if(target.field7fd3)startOddballzPopBoxSong(target,w);
  else openOddballzPopBoxLid(target);
 }
 if(id===18)target.field7f77=1;
 if(id===22)target.field7e39=1;
 if(id===25)target.sprite.fudgers[1].setNow(roll()%80-40);
 const angle=(roll()%789/1000+2.3562)*(roll()%2===0?-1:1);
 addPolarVelocity(target,id===19?100:id===12||id===13?50:roll()%20+10,angle);
 if(id===19){
  const variant=roll()%2;
  // The Quark of the ball that was hit, where each Atomic Ball has its own (toy-copies.js).
  (oddballzLinkedOf(target)??w.resolveSprite(28)).activate(w,variant,copy);
 }
 return 66;
}

// 1140:0614..10c8. The edge check uses the requested middle before the
// physical move. A hit puts the bullet in Limbo without changing its Z.
export function tickOddballzRayBullet(bullet,w){
 updateOddballzSprite(bullet,w.shell,w.stage,w.random);
 if(bullet.holder!==null)return;
 if(bullet.field7f75){
  const x=word(bullet.middle.x-40);
  moveOddballzSprite(bullet,x,bullet.middle.y,w.stage);
  const id=markContacts(bullet,w);
  if(id>=0||x<0){
   const event=applyContact(w,id,bullet);
   // The creature hit learns of it (64, 65); a hit on anything else, or a miss (66), is the room's.
   if(id===8){const u=oddballzUnits(w).length>1?bullet.hitUnit:oddballzCreatureFor(w,bullet);u.event(event);u.brain.recordEvent(event,-1);}
   else{tellOddballzCreatures(w,event);recordOddballzCreatures(w,event,-1);}
   bullet.field7f75=0;
   setOddballzPhysicalHolder(bullet,w.resolveSprite(4),w);
   playOddballzPhysicalSound(bullet,106,w.shell);hideOddballzPhysicalOwner(bullet);
  }
 }
 const option=w.rayOption();
 if(option!==bullet.field7f73)selectRayColours(bullet,option,id=>w.scene.colours.index(id));
 if(oddballzFilmstripIdle(bullet.player))queueOddballzFilmstrip(bullet.player,'FiredA');
 const rect=stepOddballzFilmstrip(bullet.player,bullet.rect);
 if(rect)setOddballzSpriteRect(bullet,rect,w.stage);
}
