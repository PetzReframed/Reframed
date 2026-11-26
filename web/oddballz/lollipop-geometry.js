import {oddballzAngleOf} from './ballz.js';
import {oddballzCreatureBallPoint,publishOddballzCreatureRect} from './creature.js';

const word=value=>value<<16>>16;

// 1190:1aa4. Both anchors use their own current pose and stage rectangle.
export function oddballzLollipopDistance(w){
 const toy=w.resolveSprite(25),cat=oddballzCreatureBallPoint(w.cat.being,55,w.cat.rect);
 const tip=oddballzCreatureBallPoint(toy,7,toy.rect);
 const dx=word(tip.x-cat.x),dy=word(tip.y-cat.y);
 return word(Math.trunc(Math.sqrt(dx*dx+dy*dy)));
}

// 1190:1b98. Move the entire toy by the distance between the two balls.
export function alignOddballzLollipop(w,catBall){
 const toy=w.resolveSprite(25),r=toy.rect;
 const cat=oddballzCreatureBallPoint(w.cat.being,catBall,w.cat.rect),tip=oddballzCreatureBallPoint(toy,7,r);
 const dx=cat.x-tip.x,dy=cat.y-tip.y;
 publishOddballzCreatureRect(toy,{left:word(r.left+dx),right:word(r.right+dx),top:word(r.top+dy),bottom:word(r.bottom+dy)});
}

function aimLollipop(toy,x,y,z){
 const radius=word(Math.trunc(Math.sqrt(y*y+z*z)));
 if((!radius&&!x)||(!z&&!y))return;
 toy.sprite.fudgers[1].setTarget(oddballzAngleOf(radius,x)-64);
 toy.sprite.fudgers[2].setTarget(oddballzAngleOf(z,word(y)));
}

// 1190:1e42 uses a fixed depth of ten. The loose toy at 1158:b7a3
// supplies its pose-dependent depth to the same two aiming calculations.
export function aimOddballzLollipopAtHand(w,z=10,heldToy=null){
 const toy=heldToy??w.resolveSprite(25),p=oddballzCreatureBallPoint(w.cat.being,55,w.cat.rect);
 const x=word(p.x-w.shell.x[0]),dy=word(p.y-w.shell.y[0]);
 // The loose owner negates in floating point. The feeding state negates a WORD.
 aimLollipop(toy,x,heldToy?-dy:word(-dy),z);
}

// 1190:1cab. Ballz +8c projects the current Cat state. The XYZ triples at
// +11aa and +11ec are balls 55 and 66 in the +1060 position array.
export function poseOddballzSucklingLollipop(w){
 const toy=w.resolveSprite(25),being=w.cat.being;
 const p=being.poseOf(being.state).positions;
 aimLollipop(toy,word(p[55*3]-p[66*3]),word(p[66*3+1]-p[55*3+1]),word(p[55*3+2]-p[66*3+2]));
}

// 1190:1fd9 tests the toy centre against the inclusive reach of Cat ball 37.
export function oddballzLollipopInReach(w){
 const {being,baseSize,rect}=w.cat,point=oddballzCreatureBallPoint(being,37,rect);
 const reach=being.body.targetRectangle(baseSize.width*2,baseSize.height*2,8,point);
 const {x,y}=w.resolveSprite(25).middle;
 return x>=reach.left&&x<=reach.right&&y>=reach.top&&y<=reach.bottom;
}
