import {clearOddballzFilmstrip,keepOddballzSpriteInside,oddballzFilmstripIdle,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {playOddballzPhysicalSound,putOddballzPhysicalInShelf} from './physical-owner.js';
import {reinforceOddballzCat} from './cat-reinforcement.js';
import {refreshOddballzShelfFlavor} from './shelf-contents.js';
import {nearestOddballzToyContact,oddballzUnits,tellOddballzCreatures} from './units.js';

const word=n=>n<<16>>16;

// 1158:a746..a94e. Only empty queues accept an idle sequence. The partial
// food levels publish their new picture after a bite sets +7f75.
function animateIdle(tube,w){
 const {shell}=w,{rect,player}=tube,x=shell.x[0],y=shell.y[0];
 if(shell.rightDouble[0]&&x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)shell.field4=2;
 if(!oddballzFilmstripIdle(player))return;
 if(tube.held||tube.heldRight)queueOddballzFilmstrip(player,'GrabLoopA');
 else if(tube.field7f73===100)queueOddballzFilmstrip(player,'PlayLoopA');
 else if(tube.field7f75&&tube.field7f73>0){
  const amount=tube.field7f73;
  queueOddballzFilmstrip(player,amount>75?'PlayLoopB':amount>50?'PlayLoopC':amount>25?'PlayLoopD':'PlayLoopE');
 }
 if(tube.field7f75){keepOddballzSpriteInside(tube,w.stage);tube.field7f75=0;}
}

function cue(tube,w,first){
 const pick=word(w.random.next())%2===1?1:0;
 playOddballzPhysicalSound(tube,first+pick,w.shell);
}
function sequence(tube,name){
 clearOddballzFilmstrip(tube.player);queueOddballzFilmstrip(tube.player,name);
}
function drop(tube,w){
 w.cursor(0,0);
 if(tube.speed>50){tellOddballzCreatures(w,50);return;}
 // ac4e..ac5e expands the Cat's right edge twice, with no change to bottom.
 const r=tube.rect;
 const u=nearestOddballzToyContact(w,tube,({rect})=>
  Math.max(r.left,word(rect.left-100))<Math.min(r.right,word(rect.right+200))&&
  Math.max(r.top,word(rect.top-100))<Math.min(r.bottom,rect.bottom));
 if(u){
  u.event(49);if(u.cat.sm.state!==84)reinforceOddballzCat(u.cat,1,u);
  // Port addition (units.js): to the other creatures it was dropped somewhere else.
  for(const unit of oddballzUnits(w))if(unit!==u)unit.event(48);
 }else tellOddballzCreatures(w,48);
}

// Slime Food +f4 (1158:a746). +f0 has already sampled the button edges.
export function tickOddballzSlimeFood(tube,w){
 updateOddballzSprite(tube,w.shell,w.stage,w.random);
 if(tube.holder===null)animateIdle(tube,w);
 if(tube.field7f73===0){
  putOddballzPhysicalInShelf(tube,1,w);w.resolveSprite(1).field8267=10;
  refreshOddballzShelfFlavor(w);tube.field7f73=100;
 }
 const edge=oddballzSpriteEdges(tube);
 if(edge.leftHolder){
  tube.field7f73=100;sequence(tube,'GrabbedA');cue(tube,w,111);
  if(tube.was.field7e49||!tube.field7e49){w.cursor(4,1);tellOddballzCreatures(w,45);}
 }else if(edge.enteredHolder){
  cue(tube,w,113);w.cursor(0,0);tellOddballzCreatures(w,46);
 }else if(edge.dropped||edge.droppedRight||(!tube.was.field7e47&&tube.field7e47)){
  if(tube.field7f73===100)sequence(tube,'DroppedA');
  tube.field7f75=1;cue(tube,w,113);
  if(edge.dropped)drop(tube,w);
 }else if(edge.grabbed||edge.grabbedRight){
  sequence(tube,'GrabbedA');cue(tube,w,111);
  if(edge.grabbed){w.cursor(4,1);w.resolveSprite(30)?.showTip?.(0x2347);tellOddballzCreatures(w,47);}
 }
 if(tube.holder===null){
  const rect=stepOddballzFilmstrip(tube.player,tube.rect);
  if(rect)setOddballzSpriteRect(tube,rect,w.stage);
 }
}
