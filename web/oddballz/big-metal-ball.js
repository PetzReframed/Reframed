import {clearOddballzFilmstrip,oddballzFilmstripIdle,oddballzSpriteEdges,pushOddballzSprite,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {playOddballzPhysicalSound} from './physical-owner.js';
import {applyOddballzBallDrop,applyOddballzFastBallContacts,collideRollingOddballzBall} from './metal-ball-contacts.js';
import {oddballzCreatureFor,tellOddballzCreatures} from './units.js';

const word=n=>n<<16>>16;
const draw=w=>word(w.random.next());
const roll=w=>draw(w)%101;

// 1130:28e8..294c. The speed cap of 22 applies to the subsequent Windows
// MoveWindow displacement only. Even a slow wall impact plays BB_THUD2.
function soundWallHit(ball,shell){
 if(!shell.field2b8&&ball.sound)playOddballzPhysicalSound(ball,5,shell);
}

function queueBallSound(ball,id){
 if(!ball.sound)return;
 const defaults=ball.sound.requestDefaults,request=ball.soundRequest??={};
 Object.assign(request,{id,loop:defaults.field3a,pan:defaults.field3c,pitch:defaults.field40,volume:defaults.field44,filenameFlag:0});
 ball.sound.enqueueIndexed(request);
}

// 1158:2752..2d75. The original clears pending sound requests each rolling
// tick. The fade-in is queued only on the first tick above the threshold.
function updateRollingBall(ball,w){
 if(ball.speed>2&&!ball.field7f77){
  ball.sound?.clear();
  if(!ball.field7f75){ball.field7f75=1;queueBallSound(ball,0);}
  queueBallSound(ball,4);
  if(ball.speed>10)applyOddballzFastBallContacts(ball,w);
  if(roll(w)<2)tellOddballzCreatures(w,75);
 }else if(ball.field7f75){
  ball.field7f75=0;ball.sound?.clear();queueBallSound(ball,1);
 }
}

function replaceSequence(ball,name){clearOddballzFilmstrip(ball.player);queueOddballzFilmstrip(ball.player,name);}

// 1158:2d75..30fd. Taking a toy off the Shelf precedes the hand's own
// pickup edge. Only an ordinary left-hand acquisition changes the cursor.
function handleBallEdges(ball,w,edge,nearCat){
 if(edge.leftHolder){
  replaceSequence(ball,'GrabbedA');if(ball.sound)playOddballzPhysicalSound(ball,98,w.shell);
  ball.field7f73=0;ball.field7f77=0;
  if(ball.was.field7e49||!ball.field7e49){w.cursor(4,1);tellOddballzCreatures(w,67);}
 }else if(edge.enteredHolder){
  if(ball.sound)playOddballzPhysicalSound(ball,99,w.shell);ball.speed=0;ball.field7f77=0;
  w.cursor(0,0);tellOddballzCreatures(w,68);
 }else if(edge.dropped||edge.droppedRight||(!ball.was.field7e47&&ball.field7e47)){
  replaceSequence(ball,'DroppedA');ball.field7f73=0;ball.field7f77=0;
  if(edge.dropped){w.cursor(0,0);if(ball.speed>50)tellOddballzCreatures(w,71);else if(!nearCat)tellOddballzCreatures(w,70);}
 }else if(edge.grabbed||edge.grabbedRight){
  replaceSequence(ball,'GrabbedA');ball.field7f73=0;ball.speed=0;ball.field7f77=0;
  if(edge.grabbed){w.cursor(4,1);w.resolveSprite(30)?.showTip?.(0x233d);tellOddballzCreatures(w,69);}
 }
}

function kickIdleBall(ball,w){
 if(roll(w)<95)ball.field7f73=word(ball.field7f73-draw(w)%15*14);
 else ball.field7f73=0;
 let dx,dy;
 const u=oddballzCreatureFor(w,ball),{cat}=u;
 if(cat.holder===null){
  dx=word(cat.middle.x-ball.middle.x);dy=word(cat.middle.y-ball.middle.y);
  const divisor=Math.trunc(Math.max(Math.abs(dx),Math.abs(dy))/5)||1;
  dx=Math.trunc(dx/divisor);dy=Math.trunc(dy/divisor);u.event(76);
 }else{dx=5-draw(w)%10;dy=5-draw(w)%10;}
 pushOddballzSprite(ball,dx,dy);if(ball.sound)playOddballzPhysicalSound(ball,3,w.shell);ball.field7f77=1;
}

// 1158:3116..3414. The direction window is asymmetric and both limits are
// strict. The original doubles at DS:459a/45a2 select the authored A/B/C bank.
function animateLooseBall(ball,w){
 if(ball.speed>1&&oddballzFilmstripIdle(ball.player)){
  const forward=ball.angle>-.7853981633974475&&ball.angle<2.3561944901923426;
  const sequence=ball.speed>10?(forward?'PlayLoopC':'PlayLoopF'):
   ball.speed>5?(forward?'PlayLoopB':'PlayLoopE'):(forward?'PlayLoopA':'PlayLoopD');
  queueOddballzFilmstrip(ball.player,sequence);
 }
 ball.field7f73=word(ball.field7f73+1);
 if(ball.speed===0&&ball.field7f73%840===0)kickIdleBall(ball,w);
}

// 1158:1e63. The original runs inherited physical motion before any toy
// effects. A held-by-Shelf Ball goes straight to the holder transitions.
export function tickOddballzBigMetalBall(ball,w){
 const startX=ball.middle.x,startY=ball.middle.y;
 updateOddballzSprite(ball,w.shell,w.stage,w.random,soundWallHit);
 const edge=oddballzSpriteEdges(ball);
 if(ball.holder===null&&!ball.held&&!ball.heldRight&&ball.speed>0&&!edge.leftHolder&&!edge.dropped&&!edge.droppedRight)
  collideRollingOddballzBall(ball,w,startX,startY);
 let nearCat=false;
 if(ball.holder===null){
  const {shell}=w,{rect}=ball,x=shell.x[0],y=shell.y[0];
  if(shell.rightDouble[0]&&x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)shell.field4=2;
  if(edge.dropped||edge.droppedRight)nearCat=applyOddballzBallDrop(ball,w);
  updateRollingBall(ball,w);
 }
 handleBallEdges(ball,w,edge,nearCat);
 if(ball.holder!==null)return;
 animateLooseBall(ball,w);
 const rect=stepOddballzFilmstrip(ball.player,ball.rect);
 if(rect)setOddballzSpriteRect(ball,rect,w.stage);
}
