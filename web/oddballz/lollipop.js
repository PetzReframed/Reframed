import {createOddballzSprite,oddballzSpriteEdges,updateOddballzSprite} from './egg.js';
import {initializeOddballzNamedPhysicalOwner,putOddballzPhysicalInLimbo,putOddballzPhysicalInShelf,playOddballzPhysicalSound} from './physical-owner.js';
import {createOddballzBallz,ODDBALLZ_COS} from './ballz.js';
import {createOddballzMode0Owner,setOddballzWorkingScales,publishOddballzCreatureRect} from './creature.js';
import {readOddballzScripts,loadOddballzScripts,clearOddballzScript,playOddballzAction,stepOddballzScript} from './script.js';
import {aimOddballzLollipopAtHand} from './lollipop-geometry.js';
import {reinforceOddballzCat} from './cat-reinforcement.js';
import {nearestOddballzToyContact,oddballzCreatureFor,oddballzUnits,tellOddballzCreatures} from './units.js';
import {oddballzCopiesOf,oddballzHolds} from './toy-copies.js';

const word=n=>n<<16>>16;
// b7a3..b954. Aim at Cat ball 55 in the working pose, relative to the
// sampled hand. Zero arguments leave the last controller targets intact.
function aimAtCat(owner,unit){
 aimOddballzLollipopAtHand(unit,Math.trunc(ODDBALLZ_COS[owner.state[9]+128]/5),owner);
}
// b975..baa3. A second script step follows the instantaneous tilt. The
// painted pose bounds, centred at the hand, replace the old Shelf slot.
function centerPickup(owner,w,x=w.shell.x[0],y=w.shell.y[0]){
 owner.sprite.fudgers[1].setNow(-23);
 stepOddballzScript(owner.sprite,owner.body);
 const r=owner.poseOf(owner.state).bounds;
 const dx=word(x-Math.trunc(word(r.left+r.right)/2)),dy=word(y-Math.trunc(word(r.top+r.bottom)/2));
 publishOddballzCreatureRect(owner,{left:word(r.left+dx),top:word(r.top+dy),right:word(r.right+dx),bottom:word(r.bottom+dy)});
}
// The script of a Locopop that has just left its holder (the first lines of b511's update for that edge).
function restartScript(owner){
 // 1068:3ac6 increments the DWORD at working BallState +42.
 const state=owner.state,stamp=((state[34]<<16)|(state[33]&65535))+1;
 state[33]=stamp;state[34]=stamp>>>16;
 clearOddballzScript(owner.sprite,2,owner.body);
}
// Port addition (kept-playpen.js): the Locopop a start stands where it was left. Its script and its painted bounds
// are those of a Locopop just taken out of the Shelf, centred on the kept point instead of the hand; nothing is
// sounded and no creature is told, since nothing took it out.
export function standOddballzLollipop(owner,w,x,y){
 restartScript(owner);
 if(stepOddballzScript(owner.sprite,owner.body)&1)playOddballzAction(owner.sprite,1,-1,owner.body);
 centerPickup(owner,w,x,y);
}

function animateLollipop(owner,w,edge){
 const preferred=oddballzCreatureFor(w,owner),r=owner.rect;
 // 1158:b626..b632 expands the right edge twice and leaves the bottom alone.
 const accepts=cat=>cat.gs.state!==4&&Math.max(r.left,word(cat.rect.left-50))<Math.min(r.right,word(cat.rect.right+100))&&
  Math.max(r.top,word(cat.rect.top-50))<Math.min(r.bottom,cat.rect.bottom);
 const claimed=preferred.cat.lickingLocopop===owner||oddballzHolds(preferred.cat,owner);
 const u=owner.held&&!claimed&&oddballzUnits(w).length>1?nearestOddballzToyContact(w,owner,accepts)??preferred:preferred;
 const {shell,cat}=u,x=shell.x[0],y=shell.y[0];
 if(shell.rightDouble[0]&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)shell.field4=2;
 if(edge.leftHolder)restartScript(owner);
 if(stepOddballzScript(owner.sprite,owner.body)&1){
  playOddballzAction(owner.sprite,1,-1,owner.body);
  // Port addition (toy-copies.js): among copies of the Locopop the routine reads its own sprite; the original looks
  // its one Locopop up by its type.
  const self=oddballzCopiesOf(w,25)?owner:w.resolveSprite(25);
  if(self.field5b&&self.held&&accepts(cat)){
    u.event(98);
    if(cat.sm.state!==84&&owner.held)reinforceOddballzCat(cat,1,u);
  }
 }
 if(cat.holder!==null||(!owner.held&&!owner.field5f)){
  owner.sprite.fudgers[1].setTarget(-23);owner.sprite.fudgers[2].setTarget(0);
 }else if(owner.held)aimAtCat(owner,u);
}

// 1158:b511. Inherited +f0 samples the holder/button edges before this
// update. A left hand and a scripted right-hand transfer have different cues.
export function tickOddballzLollipop(owner,w){
 updateOddballzSprite(owner,w.shell,w.stage,w.random);
 const edge=oddballzSpriteEdges(owner);
 if(owner.holder===null)animateLollipop(owner,w,edge);
 if(edge.leftHolder){
  centerPickup(owner,w);playOddballzPhysicalSound(owner,98,w.shell);
  if(owner.was.field7e49||!owner.field7e49){w.cursor(5,1);tellOddballzCreatures(w,88);}
 }else if(edge.enteredHolder){
  playOddballzPhysicalSound(owner,99,w.shell);w.cursor(0,0);tellOddballzCreatures(w,89);
 }else if(edge.dropped||edge.droppedRight||(!owner.was.field7e47&&owner.field7e47)){
  if(edge.dropped){
   w.cursor(0,0);
   // Port addition (units.js): each creature is told unless it is the one eating (global 4).
   for(const unit of oddballzUnits(w))if(unit.cat.gs.state!==4)unit.event(owner.speed>50?92:91);
  }
 }else if(edge.grabbed){w.cursor(5,1);tellOddballzCreatures(w,90);}
}

// 1158:af5e/b1af. Both editions create a named physical owner. Only retail
// loads \ptzfiles\lollipop\lolp.lnz, the LOLP animations and lolp.scp.
export function createOddballzLollipop(resources,context){
 const owner=createOddballzSprite(25);
 owner.friction=.8;owner.spread=1.0471975511965967;owner.field7f45=.3;
 owner.model=null;owner.field7f71=8;owner.sound=null;
 initializeOddballzNamedPhysicalOwner(owner,25,'lolp',resources,context);
 const retail=context.retail;
 if(retail===undefined)throw Error('Lollipop setup requires the retail flag.');
 if((retail<<16>>16)===0){
  putOddballzPhysicalInLimbo(owner,1,context);
  return owner;
 }
 const resource=resources.lollipop;
 if(!resource?.model)throw Error('Lollipop setup requires the decoded LOLP model.');
 const banks=initializeOddballzMode0Model(owner,resource,context,0x7f77);
 banks[0].configure(3000,3,90,0);
 banks[2].configure(2000,3,90,0);banks[2].setDefaultTarget(-23);
 banks[1].configure(2000,3,90,0);banks[1].setDefaultTarget(0);
 banks[1].setLimits(-128,128);banks[2].setLimits(-128,128);
 putOddballzPhysicalInShelf(owner,1,context);
 return owner;
}

// 1140:1df3..1ef8 and 1158:b1af share the model, scripts, working scales and scale fudgers.
export function initializeOddballzMode0Model(owner,resource,context,ownerSize){
 const model=structuredClone(resource.model),header=resource.header;
 owner.model=model;
 const ballz=createOddballzBallz(header,model);
 createOddballzMode0Owner({physicalOwner:owner,model,ballz,header,animations:resource.animations,
  random:context.random,stage:context.stage,scene:{textures:resource.textures},holderContext:context,ownerSize});
 owner.body.resolveSprite=type=>context.resolveSprite(type);
 const library=readOddballzScripts(resource.scripts);
 loadOddballzScripts(owner.sprite,library,owner.body);owner.library=library;
 ballz.tilt=0;owner.sprite.throwDeceleration=3;
 setOddballzWorkingScales(owner.state,model);
 const banks=owner.sprite.fudgers;
 banks[18].setNow(model.scale);banks[17].setNow(model.ballScale);
 return banks;
}
