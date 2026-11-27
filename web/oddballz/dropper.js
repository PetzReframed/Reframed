import {clearOddballzFilmstrip,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {playOddballzPhysicalSound} from './physical-owner.js';
import {oddballzCreatureHitBall} from './creature.js';
import {paintOddballzBodyArea} from './ballz.js';
import {refreshOddballzShelfFlavor,refreshOddballzShelfLollipop} from './shelf-contents.js';
import {oddballzOfType,oddballzUnitOf,tellOddballzCreatures} from './units.js';

const word=n=>n<<16>>16;
const inside=(r,x,y)=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;

// 1158:a048. The native scan visits types 0..37 in order. Only these six
// case labels consume a hit; overlapping targets all receive the same drop.
function applyDrop(dropper,w){
 const x=dropper.middle.x,y=word(dropper.middle.y+16),colour=w.shell.field404,flavor=word(colour+1);
 let applied=false;
 for(const type of [8,9,10,11,24,25])for(const owner of oddballzOfType(w,type,w.resolveSprite(type))){
  // A partial stage's lookup can return its left eye for a missing Grub or food toy.
  if(owner?.type!==type||!inside(owner.rect,x,y))continue;
  if(type===8){
   if(owner.holder!==null)continue;
   const u=oddballzUnitOf(w,owner),cat=u.cat,ball=oddballzCreatureHitBall(cat.being,{x,y},0,0,{...cat.rect});
   if(ball<0)continue;
   paintOddballzBodyArea(cat.being,ball,colour,w);
   let event=158;
   if(flavor===cat.field9223)event=159;
   else if(flavor===cat.field9225){cat.field9199=6;event=160;}
   u.event(event);u.brain.recordEvent(event,flavor);
  }else if(type<=11){
   if(owner.holder!==null)continue;
   owner.field7f71=flavor;
   paintOddballzBodyArea(owner,9,colour,w);
  }else if(type===24){
   w.shelf.field8267=colour;refreshOddballzShelfFlavor(w);
  }else{
   w.shelf.field8269=colour;refreshOddballzShelfLollipop(w);
  }
  applied=true;
 }
 if(applied){dropper.field7f73=14;if(dropper.sound)playOddballzPhysicalSound(dropper,24,w.shell);}
}

// 1158:9b86, Dropper +f4.
export function tickOddballzDropper(dropper,w){
 const {shell,stage}=w,p=dropper.player;
 const play=id=>{if(dropper.sound)playOddballzPhysicalSound(dropper,id,shell);};
 updateOddballzSprite(dropper,shell,stage,w.random);
 if(dropper.holder===null&&shell.rightDouble[0]&&inside(dropper.rect,shell.x[0],shell.y[0]))shell.field4=2;
 const e=oddballzSpriteEdges(dropper);
 if(e.leftHolder){
  clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,'GrabbedA');play(25);
  if(dropper.was.field7e49||!dropper.field7e49){w.cursor(4,1);tellOddballzCreatures(w,151);}
 }else if(e.enteredHolder){
  play(26);w.cursor(0,0);tellOddballzCreatures(w,152);
 }else if(e.dropped||e.droppedRight||(!dropper.was.field7e47&&dropper.field7e47)){
  clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,'DroppedA');play(24);
  if(e.dropped){w.cursor(0,0);tellOddballzCreatures(w,dropper.speed>50?155:154);}
 }else if(e.grabbed||e.grabbedRight){
  clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,'GrabbedA');play(25);
  if(e.grabbed){w.cursor(4,1);w.resolveSprite(30)?.showTip?.(0x2345);tellOddballzCreatures(w,153);}
 }
 if(dropper.holder!==null)return;
 dropper.field7f73=Math.max(0,word(dropper.field7f73-1));
 if(dropper.held&&dropper.field7f73===0)applyDrop(dropper,w);
 const frame=stepOddballzFilmstrip(p,dropper.rect);
 if(frame)setOddballzSpriteRect(dropper,frame,stage);
}
