import {clearOddballzFilmstrip,oddballzFilmstripIdle,oddballzSpriteEdges,queueOddballzFilmstrip,setOddballzSpriteRect,stepOddballzFilmstrip,updateOddballzSprite} from './egg.js';
import {playOddballzPhysicalSound} from './physical-owner.js';
import {nearestOddballzToyContact,oddballzCreatureFor,oddballzUnits,tellOddballzCreatures} from './units.js';

const word=n=>n<<16>>16;
const pi=3.14159265358979,turn=6.28318530717959,maxTurn=.5235987755982984,maxDrift=.39269908169872375;

// Wind +1fc, 1158:8d92. Distance uses the full POINT difference, whereas
// the two atan2 arguments pass through signed 16-bit subtractions.
function follow(pogo,target,width){
 if(target.holder!==null)return;
 const dx=target.middle.x-pogo.middle.x,dy=target.middle.y-pogo.middle.y;
 const distance=Math.sqrt(Math.fround(dx*dx+dy*dy));
 const angle=dx||dy?Math.atan2(word(dy),word(dx)):0;
 const difference=angle-pogo.angle,step=Math.min(maxTurn,Math.abs(difference)*(width-distance)/width);
 if(difference<0)pogo.angle+=-difference<=pi?-step:step;
 else if(difference>0)pogo.angle+=difference<pi?step:-step;
}

// 1158:82c6..844e. Profile option 8 selects cursor, Oddball, or nobody.
function steer(pogo,w){
 if(pogo.field7f73<=0)return;
 switch(w.shell.roboPogoFollow){
  case 0:follow(pogo,w.resolveSprite(5),w.stage.width);break;
  // Port addition (units.js): with several creatures, the one nearest (the original looks up its one Cat).
  case 1:follow(pogo,oddballzUnits(w).length>1?oddballzCreatureFor(w,pogo).cat:w.resolveSprite(8),w.stage.width);break;
  case 2:{
   const choice=word(w.random.next())%4;
   if(choice>=0)pogo.field7f75+=choice%2?.2:-.1;
   pogo.field7f75=Math.max(-maxDrift,Math.min(maxDrift,pogo.field7f75));
   pogo.angle+=pogo.field7f75;
   while(pogo.angle>pi)pogo.angle-=turn;
   while(pogo.angle< -pi)pogo.angle+=turn;
   break;
  }
 }
}

function intersects(a,b,pad=0){
 return Math.max(a.left,word(b.left-pad))<Math.min(a.right,word(b.right+pad))&&
  Math.max(a.top,word(b.top-pad))<Math.min(a.bottom,word(b.bottom+pad));
}

// Apply Wind's rectangle test before choosing among creatures. A larger creature can
// touch the toy while another creature's centre is nearer. Equal distances keep stage order.
function contactUnit(pogo,w,pad=0){
 return nearestOddballzToyContact(w,pogo,cat=>(pad||cat.z!==-20000)&&intersects(pogo.rect,cat.rect,pad));
}

// 1158:7e11..86d5. A new charge starts with three sequences. Subsequent
// choices use the charge after its random decrement for contact and steering.
function freeMotion(pogo,w){
 const p=pogo.player,draw=n=>word(w.random.next())%n;
 if(pogo.field7f73===0){
  if(--pogo.field7f87<=0){
   if(draw(3)===0)pogo.field7f87=1680+draw(840);
   else{
    pogo.friction=1;pogo.field7f73=60;
    for(const name of ['TakeOutA','AngryA','PlayLoopC'])queueOddballzFilmstrip(p,name);
    playOddballzPhysicalSound(pogo,144,w.shell);
   }
  }
  return;
 }
 if(oddballzFilmstripIdle(p)){
  const charge=pogo.field7f73;
  if(charge>=42||charge>=2&&charge<=40){
   const angry=charge>=42,slow=charge<=10;
   queueOddballzFilmstrip(p,angry?'PlayLoopC':slow?'PlayLoopB':'PlayLoopA');
   pogo.field7f7f=angry?15:slow?4:10;
   playOddballzPhysicalSound(pogo,angry?142:slow?147:143,w.shell);
   if(draw(101)<10)tellOddballzCreatures(w,angry?134:133);
  }else if(charge===41){
   queueOddballzFilmstrip(p,'CalmA');playOddballzPhysicalSound(pogo,148,w.shell);pogo.field7f73--;
  }else if(charge===1){
   pogo.friction=.85;pogo.speed=0;pogo.field7f87=1680+draw(840);
   queueOddballzFilmstrip(p,'TiredA');pogo.field7f73--;
  }
  if(draw(101)<25&&pogo.field7f73>0)pogo.field7f73--;
  if(pogo.field7f73>10){
   const angry=pogo.field7f73>=42,hit=contactUnit(pogo,w);
   if(hit)hit.event(angry?139:138);
   else contactUnit(pogo,w,50)?.event(angry?137:136);
  }
  steer(pogo,w);
 }
 const current=p.strip.frames[p.current]?.name;
 if(current==='PlayLoopA1'||current==='PlayLoopB1'||current==='PlayLoopC1'){
  pogo.field7f7d=1;pogo.speed=pogo.field7f7f;
 }else if(current==='PlayLoopA2'||current==='PlayLoopB2'||current==='PlayLoopC2'){
  pogo.field7f7d=0;pogo.speed=0;
 }
 if(pogo.field7f7d&&pogo.speed===0){
  pogo.angle=draw(20);
  while(pogo.angle>pi)pogo.angle-=turn;
 }
}

function launch(pogo,sequence){
 pogo.friction=1;pogo.speed=20;pogo.field7f73=40;
 clearOddballzFilmstrip(pogo.player);queueOddballzFilmstrip(pogo.player,sequence);
}

function handEdges(pogo,w){
 const edge=oddballzSpriteEdges(pogo);
 if(edge.leftHolder){
  pogo.field7f75=0;launch(pogo,'TakeOutA');playOddballzPhysicalSound(pogo,98,w.shell);
  if(pogo.was.field7e49||!pogo.field7e49){w.cursor(5,1);tellOddballzCreatures(w,121);}
 }else if(edge.enteredHolder){
  Object.assign(pogo.clampRect,{left:0,top:0,right:0,bottom:0});
  playOddballzPhysicalSound(pogo,99,w.shell);w.cursor(0,0);tellOddballzCreatures(w,122);
 }else if(edge.dropped||edge.droppedRight||(!pogo.was.field7e47&&pogo.field7e47)){
  if(edge.dropped){
   w.cursor(0,0);
   if(pogo.speed>50){launch(pogo,'PlayLoopA');tellOddballzCreatures(w,125);}
   else tellOddballzCreatures(w,124);
  }
  if(pogo.field7f73===0)playOddballzPhysicalSound(pogo,145,w.shell);
 }else if(edge.grabbed||edge.grabbedRight){
  pogo.field7f89=0;
  queueOddballzFilmstrip(pogo.player,pogo.field7f73>=41?'GrabbedC':pogo.field7f73===0?'GrabbedB':'GrabbedA');
  playOddballzPhysicalSound(pogo,144,w.shell);
  if(edge.grabbed){w.cursor(5,1);w.resolveSprite(30)?.showTip?.(pogo.field7f73>=41?0x2394:0x2344);tellOddballzCreatures(w,123);}
 }
}

// Wind +f4, 1158:7d92. Frame markers affect the next inherited movement.
export function tickOddballzRoboPogo(pogo,w){
 const {shell,stage}=w;
 updateOddballzSprite(pogo,shell,stage,w.random);
 if(pogo.holder===null){
  const r=pogo.rect,x=shell.x[0],y=shell.y[0];
  if(shell.rightDouble[0]&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)shell.field4=2;
  if(!pogo.held&&!pogo.heldRight)freeMotion(pogo,w);
  if(pogo.held){
   if(pogo.field7f89<=0&&pogo.field7f73>=42){
    const hit=contactUnit(pogo,w);
    if(hit){pogo.field7f89=10;hit.event(139);}
   }
   pogo.field7f89=Math.max(0,pogo.field7f89-1);
  }
 }
 handEdges(pogo,w);
 if(pogo.holder!==null)return;
 const frame=stepOddballzFilmstrip(pogo.player,pogo.rect);
 if(frame)setOddballzSpriteRect(pogo,frame,stage);
 const r=pogo.rect;
 Object.assign(pogo.clampRect,{left:word(r.left-8),top:word(r.top-8),right:word(r.right+8),bottom:word(r.bottom+8)});
}
