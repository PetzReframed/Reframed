import {clearOddballzFilmstrip,oddballzFilmstripIdle,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {playOddballzPhysicalSound,prepareOddballzPhysicalSound,stopOddballzPhysicalSound} from './physical-owner.js';
import {clampOddballzCatScale} from './states.js';
import {oddballzCreatureFor,oddballzOfType,oddballzUnits,tellOddballzCreatures} from './units.js';
import {oddballzLinkedOf} from './toy-copies.js';

const word=n=>n<<16>>16;
const targets=[8,9,10,11,12,13,16,17,18,20,21,22,24,25,27,29];
const turnLimit=.08726646259971639,pi=3.14159265358979;
const rightward=angle=>angle> -1.570796326794895&&angle<1.570796326794895;
const contains=(rect,x,y)=>x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom;

// 1158:4abd..4f5d. The attraction changes the ball's own heading once per
// eligible target, so each iteration observes the preceding target's turn.
function steer(ball,w){
 // Port addition (units.js): every creature out pulls the ball; the count toward the burst is the nearest one's.
 const units=oddballzUnits(w);
 let orbitCat=null,orbitDistance=Infinity;
 for(const type of targets)for(const target of oddballzOfType(w,type,type===8?w.cat:w.resolveSprite(type))){
  if(!target||(w.legacyCreatureStage&&target.type!==type)||target.holder!==null||(type===8&&target.sm.state===68))continue;
  const dx=target.middle.x-ball.middle.x,dy=target.middle.y-ball.middle.y;
  const distance=Math.sqrt(Math.fround(dx*dx+dy*dy))/2;
  if(distance===0)continue;
  if(type===8&&(units.length===1||target.shown!==0)&&distance<orbitDistance){
   orbitCat=target;orbitDistance=distance;
  }
  const angle=Math.atan2(word(dy),word(dx)),difference=angle-ball.angle;
  if(difference<0){
   const turn=Math.min(turnLimit,-difference/distance);
   ball.angle+=-difference<=pi?-turn:turn;
  }else if(difference>0){
   const turn=Math.min(turnLimit,difference/distance);
   ball.angle+=difference<pi?turn:-turn;
  }
 }
 if(orbitCat){
  if(orbitDistance<75&&ball.speed!==0)ball.field7f73=word(ball.field7f73+1);
  else ball.field7f73=Math.max(0,ball.field7f73-1);
 }
 if(ball.speed>0&&word(w.random.next())%101<2)tellOddballzCreatures(w,108);
 return orbitCat;
}

// 1158:4f90..50da. Scale relative to the active model on each held tick.
function growCat(ball,w){
 for(const {cat} of oddballzUnits(w)){
  if(!contains(cat.rect,ball.middle.x,ball.middle.y))continue;
  const {state,model,sprite}=cat.being,previous=word(state[0x15]-model.ballScale);
  const next=clampOddballzCatScale(cat,'ball',word(previous+1));
  const scale=clampOddballzCatScale(cat,'model',word(state[7]-model.scale+1));
  sprite.fudgers[17].setNow(next);sprite.fudgers[18].setNow(scale);
  if(next!==previous&&next%25===0){
   const sounds=[128,127,55,82];
   playOddballzPhysicalSound(ball,sounds[Math.max(0,word(w.random.next())%4)],w.shell);
  }
 }
}

function queueSound(ball,id,loop){
 const request=prepareOddballzPhysicalSound(ball,id);if(loop)request.loop=loop;
 ball.sound.enqueueIndexed(request);
}

function handEdges(ball,w){
 const edge=oddballzSpriteEdges(ball),p=ball.player;
 if(edge.leftHolder){
  clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,'GrabbedA');
  playOddballzPhysicalSound(ball,98,w.shell);
  if(ball.was.field7e49||!ball.field7e49){w.cursor(4,1);tellOddballzCreatures(w,99);}
 }else if(edge.enteredHolder){
  Object.assign(ball.clampRect,{left:0,top:0,right:0,bottom:0});
  stopOddballzPhysicalSound(ball);playOddballzPhysicalSound(ball,99,w.shell);w.cursor(0,0);tellOddballzCreatures(w,100);
 }else if(edge.dropped||edge.droppedRight||(!ball.was.field7e47&&ball.field7e47)){
  stopOddballzPhysicalSound(ball);
  if(!ball.speed){
   clearOddballzFilmstrip(p);queueOddballzFilmstrip(p,'DroppedA');playOddballzPhysicalSound(ball,79,w.shell);
  }else{
   if(ball.speed>50)queueSound(ball,80,10);
   queueSound(ball,78,10);queueSound(ball,76,0);
  }
  if(edge.dropped){w.cursor(0,0);tellOddballzCreatures(w,ball.speed>50?103:102);}
 }else if(edge.grabbed||edge.grabbedRight){
  queueOddballzFilmstrip(p,'GrabbedA');stopOddballzPhysicalSound(ball);playOddballzPhysicalSound(ball,79,w.shell);
  if(edge.grabbed){w.cursor(4,1);w.resolveSprite(30)?.showTip?.(0x2342);tellOddballzCreatures(w,101);}
 }
}

// Molecule +f4, 1158:48e2. Valence is slot 6 in the original Toy Options.
export function tickOddballzAtomicBall(ball,w){
 const before=rightward(ball.angle),{shell,stage}=w;
 updateOddballzSprite(ball,shell,stage,w.random);
 if(ball.holder===null){
  if(shell.rightDouble[0]&&contains(ball.rect,shell.x[0],shell.y[0]))shell.field4=2;
  const after=rightward(ball.angle);
  // Port addition (toy-copies.js): among copies the Quark flashes at this ball; own is nothing for the one ball.
  const own=w.copiedToys?ball:undefined;
  // This ball's own Quark where each copy has one; the stage's Quark otherwise, looked up when it is wanted.
  const quark=()=>oddballzLinkedOf(ball)??w.resolveSprite(28);
  if(before!==after)quark().activate(w,Number(before),own);
  const valence=shell.atomicValence,limit=4*(valence===1?.5:valence-1);
  if(ball.speed>limit)ball.friction=.95;
  else if(ball.speed>.5){ball.speed+=.5;ball.friction=1;}
  const orbitCat=!ball.held&&!ball.heldRight?steer(ball,w):null;
  if(ball.held)growCat(ball,w);
  if(ball.field7f73>200){
   ball.field7f73=0;quark().activate(w,Number(after),own);stopOddballzPhysicalSound(ball);
   for(const id of [77,79]){
    const request=prepareOddballzPhysicalSound(ball,id);request.loop=3;ball.sound.admit(request,shell);
   }
   const u=(orbitCat&&oddballzUnits(w).find(unit=>unit.cat===orbitCat))||oddballzCreatureFor(w,ball);
   u.event(107);u.brain.recordEvent(107,-1);
  }
 }
 handEdges(ball,w);
 if(ball.holder!==null)return;
 if(oddballzFilmstripIdle(ball.player))queueOddballzFilmstrip(ball.player,'PlayLoopB');
 const frame=stepOddballzFilmstrip(ball.player,ball.rect);
 if(frame)setOddballzSpriteRect(ball,frame,stage);
 const r=ball.rect;
 Object.assign(ball.clampRect,{left:word(r.left-8),top:word(r.top-8),right:word(r.right+8),bottom:word(r.bottom+8)});
}
