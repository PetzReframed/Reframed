import {oddballzCreatureBallPoint} from './creature.js';
import {moveOddballzSprite} from './egg.js';
import {oddballzUnits} from './units.js';
import {oddballzCopiesOf,oddballzHolds,oddballzLinkedOf,oddballzMindToy} from './toy-copies.js';
// The sprite linked to a held one (its type at +61: the Pop Box's head). Port addition (toy-copies.js): among
// several Pop Boxes, the head of this box.
const linkedOf=(w,target)=>oddballzLinkedOf(target)??w.resolveSprite(target.field61);

// The local 6 wrestling receiver supports the three Grubs, both eyes and
// physical toys 16–25. Its exit releases the saved target through +358.
export const isOddballzWrestleTarget=type=>(type>=9&&type<=13)||(type>=16&&type<=25);

// 1068:4807 and 437d publish the attached sprite's rectangle at Cat +9b.
// A linked, visible sprite (type at +61) contributes its nonempty rectangle.
function publishBounds(w,target){
 const bounds=w.cat.attachmentBounds,r=target.rect;
 Object.assign(bounds,r);
 if(!target.field61)return;
 const linked=linkedOf(w,target),s=linked.rect;
 if(!linked.shown||!(s.left||s.top||s.right||s.bottom))return;
 if(!(r.left||r.top||r.right||r.bottom)){Object.assign(bounds,s);return;}
 bounds.left=Math.min(r.left,s.left);bounds.top=Math.min(r.top,s.top);
 bounds.right=Math.max(r.right,s.right);bounds.bottom=Math.max(r.bottom,s.bottom);
}

// 10c0:38da, Cat +d0. The Shelf and its stored contents cannot be attached.
// Pouncing registers the ordinary sprite draw at the chosen Ballz anchor.
export function attachOddballzCatTarget(w,type,ball){
 if(type===1)return;
 const target=w.resolveSprite(type);
 if(target.holder!=null&&(target.holder===w.resolveSprite(1)||target.holder===w.resolveSprite(3)))return;
 const {cat}=w;
 // Port addition (units.js): a toy another creature has in its mouth or carries stays that creature's. The original
 // has one Cat and no such test; the request is spent as it is for a shelved toy.
 if(oddballzUnits(w).some(unit=>unit.cat!==cat&&(oddballzHolds(unit.cat,target,type)||target.holder===unit.cat)))return;
 if(cat.attachedType)detachOddballzCatTarget(w);
 // Port addition (toy-copies.js): the sprite itself beside its type, which among copies of a toy does not say which.
 cat.attachedType=type;cat.attachedSprite=target;target.field5f=1;
 if(oddballzCopiesOf(w,type))oddballzMindToy(cat,target);
 cat.attachedBall=ball;cat.trackAttachment=0;
 if(target.field61)linkedOf(w,target).field5f=1;
 publishBounds(w,target);
 if(type===25&&cat.sm.state===43)return;
 if(target.held)w.held=0;
 target.held=0;
 if(type<9||type>13)target.field7e35=1;
}

// 1068:4afd, Cat +d8. The next script update applies this setting.
export function trackOddballzCatTarget(w,enabled){
 if(w.cat.attachedType)w.cat.trackAttachment=enabled;
}

// 1068:4b28, Cat +d4. The attachment is only asked for (+24c3 type, +24c5
// ball); 437d makes it. Type zero withdraws the request and releases through +dc.
export function requestOddballzCatAttachment(w,type,ball){
 const {cat}=w;
 cat.attachRequest=type;cat.attachRequestBall=ball;
 if(!type)detachOddballzCatTarget(w);
}

// 1068:437d, called after the script's pose, alignment and throw updates.
// A request comes first: while the Cat's rectangle and the asked sprite's
// overlap, a Cat holding nothing attaches it through +d0 and the request is
// spent (also when 38da refuses a shelved sprite); while they do not overlap,
// whatever the Cat holds is released through +dc.
export function updateOddballzCatAttachment(w){
 const {cat}=w;
 if(cat.attachRequest){
  const a=cat.rect,b=w.resolveSprite(cat.attachRequest).rect;
  if(Math.max(a.left,b.left)<Math.min(a.right,b.right)&&Math.max(a.top,b.top)<Math.min(a.bottom,b.bottom)){
   if(!cat.attachedType){attachOddballzCatTarget(w,cat.attachRequest,cat.attachRequestBall);cat.attachRequest=0;}
  }else if(cat.attachedType)detachOddballzCatTarget(w);
 }
 if(!cat.attachedType)return;
 const target=w.resolveSprite(cat.attachedType);
 if(cat.trackAttachment){
  const {x,y}=oddballzCreatureBallPoint(cat.being,cat.attachedBall);
  moveOddballzSprite(target,x,cat.attachedBall===7&&target.name==='mouse'?y+14:y,w.stage);
 }
 publishBounds(w,target);
}

// 10c0:3a7f and 1068:4bae. The object remains at the last published point.
export function detachOddballzCatTarget(w){
 const {cat}=w,type=cat.attachedType;
 if(!type)return;
 const target=w.resolveSprite(type);
 if(type<9||type>13)target.field7e37=1;
 target.field5f=0;
 if(target.field61)linkedOf(w,target).field5f=0;
 cat.attachedType=0;cat.attachedSprite=null;cat.attachedBall=-1;cat.trackAttachment=0;
}
