// The shape a creature gives each animation when the animation is loaded (ODDBALLZ.WAD; addresses are Ghidra
// selector:offset). 1030:427a reads an animation's BDT the first time it is asked for a frame of it and then calls the
// ballz's virtual +0xb0, 1028:0000, which changes every frame of that animation in memory, in this order, each only
// when the creature's LNZ asks for it (the parser 1058:1513 reads the values, 1058:01ea sets the defaults):
//  +0xf8 1028:0280  the facing of every frame (when the LNZ names a butt and a neck ball)
//  +0xd4 1028:58d4  [Body Extension] (not 0)
//  +0xd0 1028:3ce9  [Leg Extension], front and hind (either not 0)
//  +0xd8 1028:5ea7  [Face Extension] (not 0)
//  +0xdc 1028:6331  [Head Enlargement], percent and balance (percent not 100)
//  +0xe0 1028:6554  [Ear Extension] (not 100)
//  +0xe4 1028:6725  [Feet Enlargement], percent and balance (percent not 100)
//  +0xe8 1028:30f4  [Move Up] rows, +0xec 1028:345c [Move Foward] rows, +0xf0 1028:36f6 [Move Sideways] rows
//  +0xf4 1028:3ae8  [Project Ball] rows
//  +0xb4 1028:03f8  nothing (a bare return)
// The balls are the program's fixed numbers (frame offset 0xe + 6 * ball), the same numbers Petz 5's cat versions use
// (XBallzData::CatzExtendBody, CatzExtendLegLength, CatzExtendFace, CatzExtendEars, CatzEnlargeFeet). Head and feet
// also scale the ballz's ball sizes, once: only while the ballz is fresh, that is for the first animation loaded after
// the creature's LNZ was given to it (1030:296c sets this+0x21ed; 1028:0000 clears it).
// Arithmetic as the 16-bit code does it: positions are 16-bit; a length is floor(sqrt(x*x + y*y + z*z)) (1000:132a
// FSQRT, then __ftol cuts); scaling by a length is a 32-bit product and a 32-bit division toward zero, kept to 16 bits;
// a percentage is a 16-bit product (its high word dropped by CWD) divided by 100 toward zero; a middle is a 16-bit sum
// halved toward zero.
import {oddballzAngleOf} from './ballz.js';
const fail=message=>{throw Error(message);};
const s16=v=>(v<<16)>>16,half=v=>Math.trunc(s16(v)/2);
const percentOf=(v,percent)=>Math.trunc(s16(Math.imul(s16(v),s16(percent)))/100);
const scaled=(v,numerator,length)=>s16(Math.trunc(Math.imul(s16(v),numerator|0)/length));
const lengthOf=v=>Math.trunc(Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]));
// The ball lists of the program (in its order; 65 is moved twice by the legs and the face, as the program does).
export const ODDBALLZ_SHAPE_BALLS=Object.freeze({
 body:[3,43,44,45,46,47,48,26,25,33,32,1,0,42,41,52,53,54,49,50,51,34,35],
 hind:[[42,1,33,26],[41,0,32,25]],front:[[42,64,13,39],[41,63,12,38]],
 rear:[3,43,44,45,46,47,48],fore:[10,11,8,9,15,28,14,27,24,29,7,40,31,30,55,56,36,37,6,4,5,57,58,59,60,61,62,65,65],
 face:[37,40,7,31,30,55,56,4,5,57,58,59,60,61,62,65,65],ears:[[24,9],[24,11]],
 feet:[[23,19],[23,20],[23,21],[22,16],[22,17],[22,18],[42,52],[42,53],[42,54],[41,49],[41,50],[41,51]],
 feetSizes:[23,19,20,21,22,16,17,18,42,52,53,54,41,49,50,51]});
const BELLY=2,BUTT=3,CHEST=6,HEAD=24,JAW=29,NECK=36,NOSE=37,SOLE_L=41,SOLE_R=42,HAND_L=22,HAND_R=23;
// One frame's positions: get/set a ball's three values (16-bit), refusing a ball outside the frame (the program would
// write past it).
function points(frame,balls){
 const p=frame.positions;
 const at=ball=>{if(!Number.isInteger(ball)||ball<0||ball>=balls)fail(`A shape change names ball ${ball}, outside the frame.`);return 3*ball;};
 return{get:ball=>{const i=at(ball);return[p[i],p[i+1],p[i+2]];},set:(ball,v)=>{const i=at(ball);p[i]=s16(v[0]);p[i+1]=s16(v[1]);p[i+2]=s16(v[2]);},
  add:(ball,d)=>{const i=at(ball);p[i]=s16(p[i]+d[0]);p[i+1]=s16(p[i+1]+d[1]);p[i+2]=s16(p[i+2]+d[2]);}};
}
const minus=(a,b)=>[s16(a[0]-b[0]),s16(a[1]-b[1]),s16(a[2]-b[2])],middle=(a,b)=>[half(a[0]+b[0]),half(a[1]+b[1]),half(a[2]+b[2])];
// 1028:0280: the facing of each frame, the angle (1090:1c60) of the butt seen from the neck on the ground, taken
// (dz, dx), or 9999 when the two are less than 23 apart (dx*dx + dz*dz < 500). Balls 3 and 36 are fixed numbers, whatever
// the key balls are. The program keeps it per frame (this+0xdf2) for blending one animation into another.
export function oddballzFrameFacing(frame,balls){
 const q=points(frame,balls),butt=q.get(BUTT),neck=q.get(NECK),dx=s16(butt[0]-neck[0]),dz=s16(butt[2]-neck[2]);
 return dx*dx+dz*dz<500?9999:oddballzAngleOf(dz,dx);
}
// 1028:58d4: the butt end moves along the line from the butt to the chest by -amount (toward the chest when amount is
// below 0), the belly half as far.
function extendBody(q,amount){
 let v=minus(q.get(CHEST),q.get(BUTT));const length=lengthOf(v),by=s16(-amount);
 if(length)v=v.map(c=>scaled(c,by,length));
 for(const ball of ODDBALLZ_SHAPE_BALLS.body)q.add(ball,v);q.add(BELLY,v.map(c=>half(c)));
}
// 1028:3ce9: each leg is a chain of four balls from its foot up; its three links are lengthened, the first by amount / 5
// and the other two by amount, and the chain is laid again from the foot. The hind legs take the second value, the front
// legs the first; the body behind (rear) and in front (fore) moves as far as the middle of the hips, or shoulders, did,
// and the belly by the middle of the two moves.
function chain(q,ids,amount,fifth){
 const p=ids.map(ball=>q.get(ball)),links=[minus(p[1],p[0]),minus(p[2],p[1]),minus(p[3],p[2])];
 const lengths=links.map(lengthOf),grown=links.map((v,k)=>lengths[k]?v.map(c=>scaled(c,lengths[k]+(k?amount:fifth),lengths[k])):v);
 for(let k=0;k<3;k++)q.set(ids[k+1],q.get(ids[k]).map((c,axis)=>c+grown[k][axis]));
}
function pairOfLegs(q,legs,amount){
 const top=()=>middle(q.get(legs[0][3]),q.get(legs[1][3])),before=top(),fifth=Math.trunc(s16(amount)/5);
 for(const ids of legs)chain(q,ids,s16(amount),fifth);
 return minus(top(),before);
}
function extendLegs(q,front,hind){
 const rear=pairOfLegs(q,ODDBALLZ_SHAPE_BALLS.hind,hind);for(const ball of ODDBALLZ_SHAPE_BALLS.rear)q.add(ball,rear);
 const fore=pairOfLegs(q,ODDBALLZ_SHAPE_BALLS.front,front);for(const ball of ODDBALLZ_SHAPE_BALLS.fore)q.add(ball,fore);
 q.add(BELLY,[half(fore[0]+rear[0]),half(fore[1]+rear[1]),half(fore[2]+rear[2])]);
}
// 1028:5ea7: the face balls move along the line from the nose to the jaw by -amount.
function extendFace(q,amount){
 let v=minus(q.get(JAW),q.get(NOSE));const length=lengthOf(v),by=s16(-amount);
 if(length)v=v.map(c=>scaled(c,by,length));
 for(const ball of ODDBALLZ_SHAPE_BALLS.face)q.add(ball,v);
}
// A ball moved toward or away from an anchor ball to percent of its distance (6331, 6554, 6725, 3ae8).
const project=(q,anchor,ball,percent)=>{const a=q.get(anchor),b=q.get(ball);q.set(ball,b.map((c,axis)=>percentOf(c-a[axis],percent)+a[axis]));};
// Per-frame BallState words 0xc..0x14, called by 1030:4e80 after copying the frame and clearing radii, before
// added-ball placement. 1028:1f47/03f9/245a share the body/leg/face arithmetic above. Unlike loaded-animation
// shaping, 282c adds a radius offset (not a size multiplier); 297b/2a93 only project ears/feet. No cached frame,
// persistent ball size or fresh flag changes. The head's FILD/FMUL(8.0)/__ftol is exact for every signed word.
export function shapeOddballzPose(positions,radii,ballz,model,shape){
 if(!shape)return;
 const body=s16(shape[0]),front=s16(shape[1]),hind=s16(shape[2]),face=s16(shape[3]),head=s16(shape[4]),balance=s16(shape[5]),ears=s16(shape[6]),feet=s16(shape[7]),feetBalance=s16(shape[8]);
 if(!(body||front||hind||face||head||balance||ears||feet||feetBalance))return;
 const q=points({positions},ballz.balls);
 if(body)extendBody(q,body);
 if(front||hind)extendLegs(q,front,hind);
 if(face)extendFace(q,face);
 if(head||balance){
  const eighth=Math.trunc(head/8),offset=s16(eighth+balance),percent=s16(s16(eighth-balance)*8+100);
  for(let i=0;i<ballz.balls;i++)if(model.limbs[8][i])radii[i]=s16(radii[i]+offset);
  for(let i=0;i<ballz.balls;i++)if(model.limbs[8][i])project(q,HEAD,i,percent);
 }
 if(ears)for(const [anchor,ball] of ODDBALLZ_SHAPE_BALLS.ears)project(q,anchor,ball,s16(ears+100));
 if(feet||feetBalance){const percent=s16(feet-feetBalance+100);for(const [anchor,ball] of ODDBALLZ_SHAPE_BALLS.feet)project(q,anchor,ball,percent);}
}
// 1028:30f4, 345c, 36f6: the frame's "down" (from the belly to the middle of the middles of the soles and of the hands)
// and "forward" (from the nose to the head) lines; sideways is (fy*dz + fz*dy, fx*dz + fz*dx, fx*dy + fy*dx), each
// product and sum 16-bit (all added: not a cross product). Each row's ball moves along its line by -amount.
const downOf=q=>minus(middle(middle(q.get(SOLE_R),q.get(SOLE_L)),middle(q.get(HAND_R),q.get(HAND_L))),q.get(BELLY));
const forwardOf=q=>minus(q.get(HEAD),q.get(NOSE));
const sidewaysOf=(f,d)=>{const m=(a,b)=>s16(Math.imul(a,b));return[s16(m(f[1],d[2])+m(f[2],d[1])),s16(m(f[0],d[2])+m(f[2],d[0])),s16(m(f[0],d[1])+m(f[1],d[0]))];};
function moveAlong(q,v,rows){
 const length=lengthOf(v);if(!length)return;
 for(const {ball,amount} of rows){const by=s16(-amount);q.add(ball,v.map(c=>scaled(c,by,length)));}
}
// Shapes every frame of one animation in place, as 1028:0000 does, and answers each frame's facing (1028:0280; null
// when the LNZ names no butt or no neck). frames: readOddballzBallzFrames's; ballz: createOddballzBallz's (its sizes
// are scaled by head and feet while ballz.fresh, which this clears); model: readOddballzLnzModel's shape fields.
export function shapeOddballzFrames(frames,ballz,model){
 const s=model.shape,balls=ballz.balls,facings=model.keyBalls.butt>=0&&model.keyBalls.neck>=0?Int16Array.from(frames,frame=>oddballzFrameFacing(frame,balls)):null;
 const headBalls=model.limbs[8];
 if(ballz.fresh){
  if(s.head[0]!==100)for(let i=0;i<balls;i++)if(headBalls[i])ballz.sizes[i]=percentOf(ballz.sizes[i],s.head[1]+s.head[0]);
  if(s.feet[0]!==100)for(const ball of ODDBALLZ_SHAPE_BALLS.feetSizes)ballz.sizes[ball]=percentOf(ballz.sizes[ball],s.feet[1]+s.feet[0]);
 }
 for(const frame of frames){
  const q=points(frame,balls);
  if(s.body)extendBody(q,s.body);
  if(s.legs[0]||s.legs[1])extendLegs(q,s.legs[0],s.legs[1]);
  if(s.face)extendFace(q,s.face);
  if(s.head[0]!==100){const percent=s16(s.head[0]-s.head[1]);for(let i=0;i<balls;i++)if(headBalls[i])project(q,HEAD,i,percent);}
  if(s.ears!==100)for(const [anchor,ball] of ODDBALLZ_SHAPE_BALLS.ears)project(q,anchor,ball,s.ears);
  if(s.feet[0]!==100){const percent=s16(s.feet[0]-s.feet[1]);for(const [anchor,ball] of ODDBALLZ_SHAPE_BALLS.feet)project(q,anchor,ball,percent);}
  if(s.moveUp.length)moveAlong(q,downOf(q),s.moveUp);
  if(s.moveForward.length)moveAlong(q,forwardOf(q),s.moveForward);
  if(s.moveSideways.length)moveAlong(q,sidewaysOf(forwardOf(q),downOf(q)),s.moveSideways);
  for(const {anchor,ball,percent} of s.project)project(q,anchor,ball,percent);
 }
 ballz.fresh=false;
 return{facings};
}
