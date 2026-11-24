import {crushOddballzGrub} from './food.js';
import {moveOddballzSprite,keepOddballzSpriteInside} from './egg.js';
import {playOddballzPhysicalSound} from './physical-owner.js';
import {oddballzOfType,oddballzUnits} from './units.js';

const overlaps=(a,b)=>Math.max(a.left,b.left)<Math.min(a.right,b.right)&&Math.max(a.top,b.top)<Math.min(a.bottom,b.bottom);
const contains=(r,p)=>r.left<=p.x&&p.x<=r.right&&r.top<=p.y&&p.y<=r.bottom;
const word=n=>n<<16>>16;

// u: the unit of the creature hit (units.js).
function hitCat(u){
 u.event(74);u.brain.recordEvent(74,-1);
}

// Physical +1bc (1130:1a3c). Even a held receiver loses its outstanding offset.
function jump(owner,strength){
 const p=owner.jump;
 if(strength&&owner.holder===null){p.active=1;p.velocity=-2*strength;}
 else p.active=0;
 p.offset=0;
}

// 1158:1efd..2750. Food centres use the original ball rectangle. The Cat
// instead uses the drop point before clamping against the stage.
export function applyOddballzBallDrop(ball,w){
 const rect={...ball.rect},point={x:ball.middle.x,y:word(ball.middle.y+20)};
 moveOddballzSprite(ball,point.x,point.y,w.stage);
 keepOddballzSpriteInside(ball,w.stage);
 playOddballzPhysicalSound(ball,5,w.shell);
 const strength=w.shell.ballJumpStrength;
 ball.field7f77=0;
 // Port addition (units.js): each creature out is hit or jumps; "near" is any of them.
 let near=false;
 for(const u of oddballzUnits(w)){
  const cat=u.cat,r=cat.rect;
  if(contains({...r,top:word(r.top-25),bottom:word(r.bottom-25)},point)){hitCat(u);near=true;}else jump(cat,strength);
 }
 for(let type=9;type<=11;type++){
  const grub=w.resolveSprite(type);
  if(contains(rect,grub.middle))crushOddballzGrub(grub,w);
  else jump(grub,strength);
 }
 for(const type of [12,13,14,16,18,19,20,21,24,25,22,23])for(const owner of oddballzOfType(w,type,w.resolveSprite(type)))jump(owner,strength);
 // Port addition (toy-copies.js): the four toys the drop sets off are each every sprite of their type (the one
 // sprite the lookup finds until the toy has copies).
 for(const ray of oddballzOfType(w,16,w.resolveSprite(16)))if(ray.holder===null)ray.field7e39=1;
 for(const wind of oddballzOfType(w,21,w.resolveSprite(21)))if(wind.holder===null){wind.field7f73=60;w.resolveSprite(30).showTip(0x2394);}
 for(const magnet of oddballzOfType(w,18,w.resolveSprite(18)))if(magnet.holder===null)magnet.field7f77=1;
 for(const fire of oddballzOfType(w,22,w.resolveSprite(22)))if(fire.holder===null)fire.field7e39=1;
 return near;
}

// 1158:27ef..2cf8. The rolling ball saves one rectangle across all four contacts.
export function applyOddballzFastBallContacts(ball,w){
 if(!(ball.speed>10))return;
 const rect={...ball.rect};
 for(let type=9;type<=11;type++){
  const grub=w.resolveSprite(type);
  if(overlaps(rect,grub.rect)&&grub.behavior.state!==4&&grub.behavior.state!==1)crushOddballzGrub(grub,w);
 }
 for(const u of oddballzUnits(w)){
  const cat=u.cat;
  if(ball.speed>75&&overlaps(rect,cat.rect)&&cat.transformationPacket?.[1]!==74&&cat.responsePacket[1]!==74)hitCat(u);
 }
}
