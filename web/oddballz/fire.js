import {clearOddballzFilmstrip,queueOddballzFilmstrip,stepOddballzFilmstrip,oddballzSpriteEdges,
 setOddballzSpriteRect,updateOddballzSprite,oddballzFilmstripIdle,ODDBALLZ_SPRITE_PHYSICS} from './egg.js';
import {playOddballzPhysicalSound} from './physical-owner.js';
import {triggerOddballzFireSnow} from './snow.js';
import {launchOddballzRayBullet} from './raygun.js';
import {tellOddballzCreatures} from './units.js';
import {oddballzLinkedOf} from './toy-copies.js';

// Fire +f4, 1158:9344. Holder changes precede hand edges. The current
// DroppedA1 launches Snow before the strip advances to the following frame.
export function tickOddballzFire(fire,w){tickLauncher(fire,w,false);}
// Transformer +f4, 1158:1545. Each launcher has its own hand cursor,
// event range, payload and grip inset, but their shelf transitions match.
export function tickOddballzRaygun(gun,w){tickLauncher(gun,w,true);}
function tickLauncher(fire,w,ray){
 const {shell,stage}=w,player=fire.player;
 const cursor=ray?4:5,firstEvent=ray?56:140;
 updateOddballzSprite(fire,shell,stage,w.random);
 if(fire.holder===null&&shell.rightDouble[0]){
  const {left,top,right,bottom}=fire.rect,x=shell.x[0],y=shell.y[0];
  if(x>=left&&x<=right&&y>=top&&y<=bottom)shell.field4=2;
 }
 const edge=oddballzSpriteEdges(fire);
 if(edge.leftHolder){
  clearOddballzFilmstrip(player);queueOddballzFilmstrip(player,'GrabbedA');
  playOddballzPhysicalSound(fire,98,shell);
  if(fire.was.field7e49||!fire.field7e49){w.cursor(cursor,1);tellOddballzCreatures(w,firstEvent);}
 }else if(edge.enteredHolder){
  Object.assign(fire.clampRect,{left:0,top:0,right:0,bottom:0});
  playOddballzPhysicalSound(fire,99,shell);w.cursor(0,0);tellOddballzCreatures(w,firstEvent+1);
 }else if(edge.dropped||edge.droppedRight||(!fire.was.field7e47&&fire.field7e47)){
  clearOddballzFilmstrip(player);
  // Port addition (toy-copies.js): the ray or Snow of this launcher, where each copy has its own.
  if((oddballzLinkedOf(fire)??w.resolveSprite(ray?27:29)).holder!==null)queueOddballzFilmstrip(player,'DroppedA');
  if(edge.dropped){w.cursor(0,0);tellOddballzCreatures(w,firstEvent+(fire.speed>ODDBALLZ_SPRITE_PHYSICS.dropMost?4:3));}
 }else if(edge.grabbed||edge.grabbedRight){
  clearOddballzFilmstrip(player);queueOddballzFilmstrip(player,'GrabbedA');
  if(ray)playOddballzPhysicalSound(fire,103,shell);
  if(edge.grabbed){w.cursor(cursor,1);w.resolveSprite(30)?.showTip?.(ray?0x233c:0x2341);tellOddballzCreatures(w,firstEvent+2);}
 }
 if(fire.holder!==null)return;
 if(ray){
  if((fire.held||fire.heldRight)&&oddballzFilmstripIdle(player))queueOddballzFilmstrip(player,'GrabLoopA');
  // Port addition (toy-copies.js): among copies the ray leaves this gun; nothing is passed for the one gun.
  if(player.current===player.strip.named('DroppedA1').index)launchOddballzRayBullet(oddballzLinkedOf(fire)??w.resolveSprite(27),w,w.copiedToys?fire:undefined);
 }else triggerOddballzFireSnow(fire,w);
 const rect=stepOddballzFilmstrip(player,fire.rect);
 if(rect)setOddballzSpriteRect(fire,rect,stage);
 Object.assign(fire.clampRect,fire.rect,{left:(fire.rect.left+(ray?23:15))<<16>>16});
}
