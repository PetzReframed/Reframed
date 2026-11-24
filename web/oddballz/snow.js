import {createOddballzSprite,moveOddballzSprite,updateOddballzSprite} from './egg.js';
import {initializeOddballzNamedPhysicalOwner,putOddballzPhysicalInLimbo,playOddballzPhysicalSound} from './physical-owner.js';
import {initializeOddballzMode0Model} from './lollipop.js';
import {clearOddballzScript,playOddballzAction,stepOddballzScript} from './script.js';
import {recordOddballzSnowContacts,applyOddballzSnowContact} from './snow-collision.js';
import {recordOddballzCreatures,tellOddballzCreatures} from './units.js';
import {oddballzLinkedOf} from './toy-copies.js';

// 1140:1a85,1cfe. 10e0:0fb9 consults the WORD +7fc5 of this registered owner.
export function createOddballzSnow(resources,context){
 const owner=createOddballzSprite(29);
 Object.assign(owner,{takeable:0,friction:1,spread:0,field7f45:-1,model:null,
  field7f73:0,field7fc1:0,field7fc3:0,field7fc5:0});
 initializeOddballzNamedPhysicalOwner(owner,29,'Snow',resources,context);
 if(context.retail===undefined)throw Error('Snow setup requires the retail flag.');
 if((context.retail<<16>>16)!==0){
  if(!resources.snow?.model)throw Error('Snow setup requires the decoded SNOW model.');
  initializeOddballzMode0Model(owner,resources.snow,context,0x7fcb);
 }
 putOddballzPhysicalInLimbo(owner,1,context);
 return owner;
}

// 1140:279e. The Fire position and sound service each use a fresh type22
// lookup. A failed sound or script request precedes both release and event 147.
// own (port addition, toy-copies.js): among copies of the Sno-Blaster, the one that fires; nothing for the one.
function launchSnow(snow,w,own){
 if(snow.field7f73!==0)return;
 const p=(own??w.resolveSprite(22)).middle;
 moveOddballzSprite(snow,p.x,(p.y-12)<<16>>16,w.stage);
 snow.state[9]=64;
 const banks=snow.sprite.fudgers;
 banks[17].setNow(-100);banks[18].setNow(60);
 snow.field7fc1=0;snow.model.field7881=0;
 playOddballzPhysicalSound(own??w.resolveSprite(22),49,w.shell);
 clearOddballzScript(snow.sprite,2,snow.body);
 playOddballzAction(snow.sprite,1,-1,snow.body);
 snow.field7f73=1;
 putOddballzPhysicalInLimbo(snow,0,w);
 tellOddballzCreatures(w,147);
}

// 1158:96f3..9774, in Fire's +f4 before its +44 steps to the next frame.
export function triggerOddballzFireSnow(fire,w){
 if(fire.holder!==null)return;
 const player=fire.player,frame=player.current;
 if(frame===player.strip.named('DroppedA1').index)launchSnow(oddballzLinkedOf(fire)??w.resolveSprite(29),w,w.copiedToys?fire:undefined);
}

// 1140:1f1b..273e: all eligible overlaps are recorded before the first
// response runs. Only a flight with no target reaches the left-edge test.
export function tickOddballzSnow(snow,w){
 updateOddballzSprite(snow,w.shell,w.stage,w.random);
 if(snow.holder!==null)return;
 const {sprite,body}=snow,banks=sprite.fudgers;
 if(snow.field7f73!==0){
  moveOddballzSprite(snow,(snow.middle.x-40)<<16>>16,snow.middle.y,w.stage);
  snow.field7fc1=(snow.field7fc1+1)<<16>>16;
  if(snow.field7fc1===2){banks[17].configure(5000,1,90,0);banks[17].setTarget(60);}
  const contact=recordOddballzSnowContacts(snow,w).findIndex(value=>value!==0);
  if(contact!==-1)applyOddballzSnowContact(snow,w,contact);
  else if(snow.rect.left<0){
   tellOddballzCreatures(w,150);recordOddballzCreatures(w,150,-1);snow.field7f73=0;
  }
  if(snow.field7f73===0){
   clearOddballzScript(sprite,2,body);playOddballzAction(sprite,3,-1,body);
   playOddballzPhysicalSound(snow,47,w.shell);
   snow.field7fc1=0;snow.field7fc3=1;snow.model.field7881=1;
   banks[17].setNow(120);banks[18].setNow(120);
  }
 }
 const result=stepOddballzScript(sprite,body);
 if(snow.field7f73!==0){
  if(result&1)playOddballzAction(sprite,2,-1,body);
 }else if(snow.field7fc3!==0){
  snow.field7fc1=(snow.field7fc1+1)<<16>>16;
  if(snow.field7fc1===5){banks[17].configure(5000,1,90,0);banks[17].setTarget(-100);}
  if(result&1){snow.field7fc3=0;putOddballzPhysicalInLimbo(snow,1,w);snow.model.field7881=0;}
 }
}
