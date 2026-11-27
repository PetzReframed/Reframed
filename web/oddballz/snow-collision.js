import {applyOddballzBaseResponse} from './states.js';
import {resetOddballzPopBoxHead} from './pop-box.js';
import {x87Double,x87Mul,x87Round,x87Store} from './raster.js';
import {oddballzCreatureFor,oddballzEyesOf,oddballzSnowCounter,oddballzUnits,recordOddballzCreatures,tellOddballzCreatures} from './units.js';
import {oddballzCopiesOf,oddballzLinkedOf} from './toy-copies.js';

const word=n=>n<<16>>16;
const roll=w=>word(w.random.next());
const lookup=(w,type)=>w.list.find(owner=>owner.type===type)??w.secondarySprites.find(owner=>owner.type===type)??w.resolveSprite(12);

// 1140:2014..2199 snapshots Snow's rectangle once. Every holder is read,
// including excluded types. An eligible type is looked up again for its rect.
export function recordOddballzSnowContacts(snow,w){
 const {left,top,right,bottom}=snow.rect,flags=snow.contacts??=new Int16Array(38);
 const units=oddballzUnits(w);
 for(let type=0;type<38;type++){
  if(type===8&&units.length>1){
   // Port addition (units.js): with several creatures, the first one out that the Snow overlaps is the one hit.
   snow.hitUnit=units.find(({cat})=>cat.holder===null&&cat.z!==-20000&&
    Math.max(left,cat.rect.left)<Math.min(right,cat.rect.right)&&Math.max(top,cat.rect.top)<Math.min(bottom,cat.rect.bottom));
   flags[type]=Number(snow.hitUnit!==undefined);continue;
  }
  if(type===14&&units.length>1){
   // And the first loose egg it overlaps, whichever unit's.
   snow.hitEgg=units.map(unit=>unit.egg).find(egg=>egg.holder===null&&
    Math.max(left,egg.rect.left)<Math.min(right,egg.rect.right)&&Math.max(top,egg.rect.top)<Math.min(bottom,egg.rect.bottom));
   flags[type]=Number(snow.hitEgg!==undefined);continue;
  }
  // And the first eye of a side it overlaps, whichever creature's (units.js: the eyes; hitEyes keeps it for the
  // response). The lookup below finds one sprite of the type, so every other creature's eye went through the Snow.
  const eyes=type===12||type===13?oddballzEyesOf(w,type):null;
  if(eyes){
   const hit=eyes.find(eye=>eye.holder===null&&
    Math.max(left,eye.rect.left)<Math.min(right,eye.rect.right)&&Math.max(top,eye.rect.top)<Math.min(bottom,eye.rect.bottom));
   (snow.hitEyes??=[])[type-12]=hit;
   flags[type]=Number(hit!==undefined);continue;
  }
  // Port addition (toy-copies.js): among copies of a toy, the first one out of the Shelf that the Snow overlaps
  // (hitToys keeps it for the response); the blaster's own type is passed over, as below.
  const made=oddballzCopiesOf(w,type);
  if(made){
   const hit=type===22?undefined:made.find(toy=>toy.holder===null&&
    Math.max(left,toy.rect.left)<Math.min(right,toy.rect.right)&&Math.max(top,toy.rect.top)<Math.min(bottom,toy.rect.bottom));
   (snow.hitToys??=new Map()).set(type,hit);
   flags[type]=Number(hit!==undefined);continue;
  }
  const owner=lookup(w,type);
  if(!owner||(w.legacyCreatureStage&&owner.type!==type)||owner.holder!==null||type<8||type>25||type===15||type===22||(type===8&&oddballzCreatureFor(w,snow).cat.z===-20000)){
   flags[type]=0;continue;
  }
  const r=lookup(w,type).rect;
  flags[type]=Number(Math.max(left,r.left)<Math.min(right,r.right)&&Math.max(top,r.top)<Math.min(bottom,r.bottom));
 }
 return flags;
}

// 1130:0de8/+194 accumulates two polar velocities in Cartesian coordinates.
// Speed and angle narrow to FLOAT before trig; +188 narrows the squared
// length to FLOAT. The native implementation clears fraction.x twice.
export function addPolarVelocity(owner,speed,angle){
 const oldSpeed=x87Double(Math.fround(owner.speed)),oldAngle=Math.fround(owner.angle);
 const newSpeed=x87Double(Math.fround(speed)),newAngle=Math.fround(angle);
 const component=trig=>{
  const old=x87Store(x87Mul(oldSpeed,x87Double(trig(oldAngle))));
  return x87Store(x87Round(x87Double(old)+x87Mul(newSpeed,x87Double(trig(newAngle)))));
 };
 const x=component(Math.cos),y=component(Math.sin);
 const square=v=>x87Mul(x87Double(v),x87Double(v));
 owner.speed=Math.sqrt(x87Store(x87Round(square(x)+square(y)),24));
 owner.angle=x===0&&y===0?0:Math.atan2(y,x);
 owner.fraction.x=0;
}

// 1140:28fd (+1f4). An eyeball instead receives the fixed speed at 23c0.
function scatter(w,type,fixedSpeed,owner=lookup(w,type)){
 const angle=(roll(w)%789/1000+2.3562)*(roll(w)%2===0?-1:1);
 addPolarVelocity(owner,fixedSpeed??roll(w)%30+15,angle);
}

// 1140:21a2..25b7. Each actionable case terminates the response scan.
// Cat skips the generic event150 tail and enters the same impact animation.
export function applyOddballzSnowContact(snow,w,type){
 if(type===8){
  // 10e0:0fb9 reads the hit count across shots. Each creature receives the hits from every blaster that struck it.
  const several=oddballzUnits(w).length>1,u=several?snow.hitUnit:oddballzCreatureFor(w,snow);
  const counter=oddballzSnowCounter(w,w.copiedToys?w.resolveSprite(29):snow,u.cat);
  counter.field7fc5=word(counter.field7fc5+1);
  u.event(148);u.brain.recordEvent(148,-1);
  const banks=u.cat.being.sprite.fudgers;
  for(let i=49;i<=51;i++)if(banks[i].value!==100){
   applyOddballzBaseResponse(u,[22,undefined,36+i-49,100,-1,-2,undefined]);break;
  }
  if(several)scatter(w,type,undefined,u.cat);else scatter(w,type);
 }else{
  // Port addition (toy-copies.js): the copy the Snow met, where the type has copies (copy; nothing otherwise).
  const copy=oddballzCopiesOf(w,type)?snow.hitToys?.get(type):undefined,found=()=>copy??lookup(w,type);
  // Port addition (units.js): the eye the Snow met, among several creatures' (recordOddballzSnowContacts).
  const eye=(type===12||type===13)&&oddballzEyesOf(w,type)?snow.hitEyes?.[type-12]:undefined;
  if(type>=9&&type<=13){
   const food=eye??lookup(w,type);food.field823b=Math.min(100,word(food.field823b+30));
  }else if(type===16)found().field7e39=1;
  else if(type===18)found().field7f77=1;
  else if(type===21)found().field7f73=1;
  else if(type===25)found().sprite.fudgers[1].setNow(roll(w)%80-40);
  else if(type===19){
   found().speed=0.1;
   const variant=roll(w)%2;
   (oddballzLinkedOf(found())??w.resolveSprite(28)).activate(w,variant,copy);
  }else if(type===20)resetOddballzPopBoxHead(found(),w);
  else if(type!==14&&type!==17&&type!==23&&type!==24)throw Error('Unexpected Snow contact type '+type+'.');
  if(type!==19&&type!==21)scatter(w,type,type===12||type===13?50:undefined,type===14&&oddballzUnits(w).length>1?snow.hitEgg:eye??copy);
  tellOddballzCreatures(w,150);recordOddballzCreatures(w,150,-1);
 }
 snow.field7f73=0;
}
