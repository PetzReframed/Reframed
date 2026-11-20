import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToyClassOverrides} from './native-toy-class-overrides.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {normalizePetzAngle} from './motion.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeToySpawn} from './native-toy-spawn.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeLightFrameUpdate} from './native-light-frame-update.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {createNativePetUpdate} from './native-pet-update.js';

// Auto-Rolling Ball.toy (Sprite_Ball_A1, a ToySprite3D with module tables 4530/44fc/44ec/44dc):
// Host +8 RunUpdate 100014f0, +19c 100018f0, +208 10001960, +2b0 10001ac0, +2bc DoPhysics
// 10001ae0, +334 collisions 10002070 and +338 pet goal 10002580, with the EXE XRotation
// bodies they call: AxisRotate 475cc0, AsRotation 475f30, ConvertTo 475500/Euler 475900,
// Orthogonalize 4751a0 and the products 4762c0/4763e0. Module fields: 3ca8 speed ramp,
// 3cb0 drift, 3cb8 orientation (3x3 doubles), 3d00/3d04/3d08 countdowns, byte 3d0c physics.
export const isNativeAutoRollingBallTable=table=>nativeStarterToyKind(table)==='autoroll';
export const NATIVE_AUTO_ROLLING_BALL_SLOTS=[0x19c,0x208,0x2b0,0x2bc,0x334,0x338,0x2a8];
const PI=Math.PI,HALF_PI=PI/2,TWO_PI=2*PI; //statics 10006618, 10006608, 10006628
const K=256/6.283185307179586; //6657a8 = 5a7678 / 5aa4f8

// 4762c0: X·Y, each element summed in the original k order.
const PRODUCT=[[2,0,1],[0,2,1],[2,1,0],[2,1,0],[0,2,1],[2,1,0],[0,2,1],[1,2,0],[2,0,1]];
// 4763e0: Xᵀ·Y.
const TRANSPOSE=[[0,2,1],[2,1,0],[2,1,0],[2,1,0],[0,2,1],[2,1,0],[1,0,2],[1,0,2],[2,0,1]];
const sum=(terms,order)=>(terms[order[0]]+terms[order[1]])+terms[order[2]];
export function nativeRotationTimes(x,y){return PRODUCT.map((order,n)=>{const i=Math.floor(n/3),j=n%3;return sum([0,1,2].map(k=>x[i*3+k]*y[k*3+j]),order);});}
export function nativeRotationTransposeTimes(x,y){return TRANSPOSE.map((order,n)=>{const i=Math.floor(n/3),j=n%3;return sum([0,1,2].map(k=>x[k*3+i]*y[k*3+j]),order);});}
const IDENTITY=Object.freeze([1,0,0,0,1,0,0,0,1]);
// AxisRotate 475cc0 then AsRotation 475f30.
export function nativeAxisRotation([x0,y0,z0],angle){
 const length=Math.sqrt((x0*x0+y0*y0)+z0*z0);
 if(length<0.0001||Math.abs(angle)<0.0001)return[...IDENTITY]; //axis (1,0,0), angle 0
 const inverse=1/length,x=inverse*x0,y=inverse*y0,z=inverse*z0;
 const s=Math.sin(angle),c=Math.cos(angle),t=1-c;
 return[x*x*t+c,y*x*t+s*z,z*x*t-s*y, y*x*t-s*z,y*y*t+c,y*z*t+s*x, z*x*t+s*y,y*z*t-s*x,z*z*t+c];
}
// Orthogonalize 4751a0: R·(I + Σ c_i (RᵀR − I)^i), at most five terms.
const SERIES=[1,-0.5,0.375,-0.3125,0.2734375];
export function nativeOrthogonalize(r,n){
 const e=nativeRotationTransposeTimes(r,r).map((v,i)=>v-IDENTITY[i]);
 let t=[...IDENTITY],p=[...IDENTITY];
 for(let i=1;i<Math.min(n,5);i++){t=nativeRotationTimes(t,e);p=t.map((v,k)=>SERIES[i]*v+p[k]);}
 return nativeRotationTimes(r,p);
}
// 45b320-style rounding inlined in ConvertTo, then the >= 128 wrap.
const round=v=>{const t=Math.trunc(v);return v>0?(v-t>=.5?t+1:t):v<0?(t-v>=.5?t-1:t):0;};
const wrap=v=>v>=128?-128:v;
// ConvertTo 475500: Euler 475900 with order 0x14 (axes 0,2,1; negate; swap) to three fudger bytes.
export function nativeRotationFudgers(m){
 const cy=Math.sqrt(m[2]*m[2]+m[0]*m[0]);
 let a,b,c;
 if(cy>0.0001){a=Math.atan2(m[7],m[4]);b=Math.atan2(-m[1],cy);c=Math.atan2(m[2],m[0]);}
 else{a=Math.atan2(-m[5],m[8]);b=Math.atan2(-m[1],cy);c=0;}
 [a,b,c]=[-c,-b,-a];
 return[wrap(round(c*K)|0),wrap(-round(a*K)|0),wrap(round(b*K)|0)];
}

export function createNativeAutoRollingBall(world,invokeVirtual){
 const fail=n=>{throw Error(`Native Auto-Rolling Ball requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 const v=(actor,slot,...args)=>invokeVirtual(actor,actor.execution.field0,slot,...args);
 const data=actor=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length);};
 const f64=(actor,o)=>data(actor).getFloat64(o,true),setF64=(actor,o,x)=>data(actor).setFloat64(o,x,true);
 const i32=(actor,o)=>data(actor).getInt32(o,true),setI32=(actor,o,x)=>data(actor).setInt32(o,x|0,true);
 const speed=a=>f64(a,0x3bd0),setSpeed=(a,x)=>setF64(a,0x3bd0,x),dir=a=>f64(a,0x3bd8),setDir=(a,x)=>setF64(a,0x3bd8,x);
 const matrix=a=>Array.from({length:9},(_,i)=>f64(a,0x3cb8+i*8)),setMatrix=(a,m)=>m.forEach((x,i)=>setF64(a,0x3cb8+i*8,x));
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 const chance=n=>rand()%100<n; //+2b8 420b90
 const cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const notify=(event,a,b,c)=>world.notifyNativeToyEvent4cefd0===undefined?createNativeAlpoDestruction(world).notify(event,a,b,c):call('notifyNativeToyEvent4cefd0',event,a,b,c);
 const shell=()=>{const r=call('getShlGlobals').field2ac;return{left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom};};
 const rect=r=>({left:r.field0??r.left,top:r.field4??r.top,right:r.field8??r.right,bottom:r.fieldc??r.bottom});
 const setRect=(actor,r)=>createNativeAlpoDrawPoint(actor,world).setDrawRect({field0:r.left,field4:r.top,field8:r.right,fieldc:r.bottom}); //+2c 4a8040
 const normalize=a=>{if(a>PI){do a-=TWO_PI;while(a>PI);}if(-PI>a){do a+=TWO_PI;while(a< -PI);}return a;};
 function automatic(actor,size,fn){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(size));try{const r=fn(heap,raw);heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 // Another scene sprite's IsPet/IsToy/+260 (4b2670/4cfdb0 by class), rect, adjective, point and SetUsed.
 function sv(actor,sprite,slot,...args){
  if(sprite===actor)return v(actor,slot,...args);
  const table=sprite.execution.field0;
  if([0x10,0x20,0x260].includes(slot))return createNativeGoalTargetTypes(world).invoke(sprite,table,slot,...args);
  if(slot===0x28)return rect(createNativeFramePointVirtuals(world).invoke(sprite,table,slot,...args)); //420c10
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(sprite,table,slot,...args); //4206c0
  if(slot===0x34){const p=createNativeFramePointVirtuals(world).invoke(sprite,table,slot,...args);return{field0:p.field0??p.x,field4:p.field4??p.y};} //48d490
  if(slot===0x274&&(nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return createNativeToySpawn(world).toyVirtual(sprite,table,slot,...args);
  return createNativeToyUpdateVirtuals(world)(sprite,table,slot,...args);
 }
 const point=(actor,target)=>automatic(actor,8,(heap,raw)=>{const p=sv(actor,target,0x34,createNativeHeapRecordViews(heap,raw).record(0,8));return{x:p.field0??p.x,y:p.field4??p.y};});

 // Host +8 100014f0.
 function runUpdate(actor,updateScenePhase){
  if(world.runNativeEdibleAlpoUpdate===undefined)createNativePetUpdate(actor,world,updateScenePhase).runAlpoUpdate();else call('runNativeEdibleAlpoUpdate',actor); //AlpoSprite::RunUpdate 4a7670
  const s=actor.execution;
  if(nil(v(actor,0x21c))){
   const a=dir(actor),m=nativeAxisRotation([-Math.sin(a),0,-Math.cos(a)],speed(actor)*0.05),r=matrix(actor);
   // 1000159b..100016fd: A = M·A with the module's own summation order.
   const next=[];for(let i=0;i<3;i++){const mi=[m[i*3],m[i*3+1],m[i*3+2]];
    next.push((mi[0]*r[0]+mi[1]*r[3])+mi[2]*r[6],(mi[2]*r[7]+mi[0]*r[1])+mi[1]*r[4],(mi[0]*r[2]+mi[1]*r[5])+mi[2]*r[8]);}
   setMatrix(actor,next);
   const [p6,p7,p8]=nativeRotationFudgers(next);
   if(i32(actor,0x3d00))setI32(actor,0x3d00,i32(actor,0x3d00)-1);else{setI32(actor,0x3d00,50);setMatrix(actor,nativeOrthogonalize(matrix(actor),2));}
   const controls=createNativeFudgerControls(actor,world);controls.setFudgerNow(0x350,p6);controls.setFudgerNow(0x1e0,p7);controls.setFudgerNow(0x298,p8);
   if(i32(actor,0x3d08))setI32(actor,0x3d08,i32(actor,0x3d08)-1);
   else{
    const sp=speed(actor),sound=id=>{if(nil(s.field3320))automatic(actor,20,(_h,raw)=>v(actor,0x2a4,raw,id,0,100,0,0));};
    if(sp>5){setI32(actor,0x3d08,10);sound(1);}
    else if(sp>2){setI32(actor,0x3d08,12);sound(0);}
    else if(sp!==0){setI32(actor,0x3d08,14);sound(2);}
    setMatrix(actor,nativeOrthogonalize(matrix(actor),2));
   }
  }
  if(i32(actor,0x3d04))setI32(actor,0x3d04,i32(actor,0x3d04)-1);
  else{setI32(actor,0x3d04,rand()%10+10);v(actor,0x334);if(speed(actor)>2&&chance(10))notify(0x14,actor,cursor(),0);}
  s.flag384=0;s.flag214=0;s.flag2cc=0;
  if(world.popNativeEdibleScriptOnHoldPoint===undefined)createNativeLightFrameUpdate(actor,Object.assign(Object.create(world),createNativeLightFrameHost(world).hostServices)).popScriptOnHoldPoint();else call('popNativeEdibleScriptOnHoldPoint',actor); //PopScriptOnHoldPoint 47f1a0
  v(actor,0x1ac,0);
 }
 // +19c 100018f0: EdibleSprite release, a fresh heading when stopped, reset ramp, drift and sound countdown.
 function release(actor,dropped,resting){
  createNativeEdibleToyClicks(world,invokeVirtual).release(actor,dropped,resting);
  if(speed(actor)===0)setDir(actor,rand()%6-3);
  setF64(actor,0x3ca8,0);setF64(actor,0x3cb0,0);setI32(actor,0x3d08,0);
 }
 // +208 10001960: keep the draw rectangle, inset by 5, inside the playpen.
 function clip(actor){
  const s=actor.execution;if(!low(s.flag3665))return;
  const l=rect(v(actor,0x28)),q=rect(v(actor,0x28));q.left+=5;q.top+=5;q.right-=5;q.bottom-=5;
  const g=shell();let moved=false;
  if(q.right>g.right){const d=g.right-q.right;l.left+=d;l.right+=d;moved=true;}
  if(q.bottom>g.bottom){const d=g.bottom-q.bottom;l.top+=d;l.bottom+=d;moved=true;}
  if(q.left<g.left){const d=g.left-q.left;l.left+=d;l.right+=d;moved=true;}
  if(q.top<g.top){const d=g.top-q.top;l.top+=d;l.bottom+=d;moved=true;}
  if(moved)setRect(actor,l);
 }
 // +2bc DoPhysics 10001ae0: ordinary Alpo physics while airborne or outside, otherwise self-propelled.
 function doPhysics(actor,alpoPhysics){
  const g=shell(),area=world.global66a820,s=actor.execution,b=data(actor);
  const horizon=automatic(actor,8,(heap,raw)=>{const p=v(actor,0x34,createNativeHeapRecordViews(heap,raw).record(0,8));return createNativeAlpoPhysicsArea(world).invoke(area,area.field0,0xc4,p);}); //area +c4 4afe60
  if(low(v(actor,0x1d4))){
   b.setUint8(0x3d0c,0);const p=point(actor,actor);
   if(p.x<g.left||p.x>=g.right||p.y<horizon||p.y>=g.bottom||speed(actor)>0)b.setUint8(0x3d0c,1);
  }
  if(b.getUint8(0x3d0c)){
   if(speed(actor)===0&&rect(v(actor,0x28)).bottom>horizon)b.setUint8(0x3d0c,0);
   if(b.getUint8(0x3d0c))return alpoPhysics(actor); //AlpoSprite::DoPhysics 4a9400
  }
  setF64(actor,0x3ca8,f64(actor,0x3ca8)+0.1);
  setF64(actor,0x3cb0,(rand()%2?0.025:-0.025)+f64(actor,0x3cb0));
  if(!(f64(actor,0x3ca8)<8))setF64(actor,0x3ca8,8);
  if(!(f64(actor,0x3cb0)<0.2))setF64(actor,0x3cb0,0.2);
  if(!(f64(actor,0x3cb0)>-0.2))setF64(actor,0x3cb0,-0.2);
  setSpeed(actor,((100-v(actor,0x18c,10))*speed(actor))*0.01);
  if(speed(actor)<f64(actor,0x3ca8)){setDir(actor,f64(actor,0x3cb0)+dir(actor));setSpeed(actor,f64(actor,0x3ca8));}
  setDir(actor,normalize(dir(actor)));
  createNativeToyClassOverrides(world).smoothPolarOffset(actor,speed(actor),dir(actor)); //+2c8 4ac660
  const grab=rect(v(actor,0x228));grab.left+=5;grab.top+=5;grab.right-=5;grab.bottom-=5;
  const old=dir(actor);let dx=0,dy=0,a=old;
  if(grab.left<g.left&&(a>HALF_PI||-HALF_PI>a)){a=PI-a;setDir(actor,a);dx=g.left-grab.left;dy=0;}
  if(grab.right>g.right&&-HALF_PI<a&&a<HALF_PI){a=PI-a;setDir(actor,a);dx+=g.right-grab.right;dy=0;}
  if(grab.top<horizon&&-PI<a&&a<0){a=a*-1;setDir(actor,a);dy=horizon-grab.top;}
  if(grab.bottom>g.bottom&&a>0&&a<PI){a=a*-1;setDir(actor,a);dy+=g.bottom-grab.bottom;}
  const r=rect(v(actor,0x28));setRect(actor,{left:(r.left+dx)|0,top:(r.top+dy)|0,right:(r.right+dx)|0,bottom:(r.bottom+dy)|0});
  if(old!==dir(actor)){
   setF64(actor,0x3ca8,0);setF64(actor,0x3cb0,0);
   setSpeed(actor,(v(actor,0x18c,26)*speed(actor))*0.01);
   setDir(actor,(((rand()%100)*0.01)-0.5)+dir(actor));
   s.flag3b9c=1; //+1dc SetBounced 420780
   if(speed(actor)>10)notify(6,actor,cursor(),actor);
   v(actor,0x2a8,4,-1);
  }
  setDir(actor,normalize(dir(actor)));
 }
 // 10002d00/10002e90: scene snapshot through Host::GetHostList with Match(0) or PetzMatch.
 function snapshot(actor,pets){
  return automatic(actor,28,(heap,raw)=>{
   const views=createNativeHeapRecordViews(heap,raw);for(const n of[0,12,16,20])views.pointers.add(n);
   const vector=views.record(0,12),predicate=views.record(12,16),output=createNativeWorldFrameOutput(world);
   vector.field0=call('allocateNativePetConstruction',1);if(nil(vector.field0)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Auto-Rolling Ball PetzNew failed.'),{nativeCode:e.code});}
   heap.bytes(vector.field0).fill(0);vector.field4=0;vector.field8=0;
   output.constructPredicate(predicate,0);predicate.fieldc=0;if(pets)predicate.field0=NATIVE_PET_SCENE_PREDICATE;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(o):x;}});
   try{createNativeSceneCandidateQuery(adapter).query(world.global66a820,vector,predicate,0);}finally{output.destroyPredicate(predicate);}
   const list=Array.from({length:vector.field4|0},(_,i)=>heap.readPointer(vector.field0,i*4));call('freeNativePetConstruction',vector.field0);return list;
  });
 }
 // PtToPtAngle 4b60e0 on a pet.
 function pointAngle(a,b){
  const dy=(a.y-b.y)|0,dx=(a.x-b.x)|0;if(dx===0&&dy===0)return 0x7fff;
  const tau=world.global66a2a0===undefined?6.283185307179586:world.global66a2a0;
  return normalizePetzAngle((round(Math.atan2(dy,dx)*256/tau)+0x40)|0);
 }
 // +334 10002070.
 function collide(actor){
  if(!nil(v(actor,0x21c)))return;
  const r=rect(v(actor,0x28));r.left+=20;r.top+=20;r.right-=20;r.bottom-=20;
  if(r.left>r.right)[r.left,r.right]=[r.right,r.left];
  if(r.top>r.bottom)[r.top,r.bottom]=[r.bottom,r.top];
  const sprites=snapshot(actor,false);snapshot(actor,true); //the PetzMatch list is built and never read
  const petVirtual=(pet,slot,...args)=>slot===0x310?createNativePetStateVirtuals(world).invoke(pet,pet.execution.field0,slot,...args):slot===0x374?createNativePetLocomotionVirtuals(world).invoke(pet,pet.execution.field0,slot,...args):v(pet,slot,...args);
  for(const sprite of sprites){
   if(sprite===actor)continue;
   const o=rect(sv(actor,sprite,0x28));if(!(r.left<o.right&&r.top<o.bottom&&r.right>o.left&&r.bottom>o.top))continue;
   if(low(sv(actor,sprite,0x10))){
    if(low(petVirtual(sprite,0x310))){v(actor,0x338,sprite,92);continue;}
    if(!chance(20)||!(speed(actor)>0))continue;
    const ball=point(actor,actor),pet=point(actor,sprite);let d=pointAngle(pet,ball);if(d===0x7fff)d=0;
    if(Math.abs(normalizePetzAngle((petVirtual(sprite,0x374,sprite)-d)|0))<=75)continue;
    const g=call('getShlGlobals');if(g&&low(g.flag2b))continue;
    v(actor,0x338,sprite,speed(actor)>8?65:92);
   }else if(low(sv(actor,sprite,0x20))){
    if(sv(actor,sprite,0x18c,8)>=100)continue;
    if(!nil(createNativeSpriteHolderQuery(world).find(sprite)))continue;
    if(low(sv(actor,sprite,0x260)))sv(actor,sprite,0x274,actor);
    else{
     if(chance(50)){sv(actor,sprite,0x274,actor);notify(0x14,actor,cursor(),0);}
     const factor=rand()%2?1:0.5,add=factor*speed(actor),heading=dir(actor);
     // AddVelocity 4a8c10: the sprite's own velocity plus (add, heading), then +294 (4a8a80).
     const own=f64(sprite,0x3bd8),ownSpeed=f64(sprite,0x3bd0),vx=Math.cos(heading)*add+Math.cos(own)*ownSpeed,vy=Math.sin(heading)*add+Math.sin(own)*ownSpeed;
     automatic(actor,16,(heap,raw)=>setNativeAlpoVelocity(sprite,createNativeHeapRecordViews(heap,raw).record(0,16),vx,vy));
    }
    const p=point(actor,actor),q=point(actor,sprite),dy=(p.y-q.y)|0,dx=(p.x-q.x)|0;
    setDir(actor,dy===0&&dx===0?0:Math.atan2(dy,dx));
    setSpeed(actor,speed(actor)*0.7);setF64(actor,0x3ca8,f64(actor,0x3ca8)*0.7);
    v(actor,0x2a8,1,-1);
   }
  }
 }
 // +338 10002580: queue goal 65 (chase the ball) or 92 (watch it) on a willing pet.
 function petGoal(actor,pet,goal){
  const p=pet.execution;if(low(p.flag3e0c))return;
  const manager=p.field3d50;if(!low(manager.flag20))return;
  const active=manager.field0?.address===0x5bf1ec?manager.field14[0]:call('callNativePetManagerVirtual',manager,0xc);
  if(active.field38>98)return;
  if(goal===65)insert(pet,65,100,actor,actor,[-1,-1,-1]);
  else if(goal===92){const empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite'); /*Get_EmptySprite 4eace0*/insert(pet,92,100,actor,empty,[510,0,-1]);createNativeScriptSpriteAttachment(world).invoke(pet,p.field0,0x3a0,-1,666);}
 }
 function insert(pet,id,priority,first,second,values){
  const heap=nativeRuntimeMemoryFor(pet),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
  const argsRaw=heap.registerStackStorage(new Uint8Array(32)),views=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)views.pointers.add(i);
  let frame=null,token=null,argsLive=true;
  try{
   const b=constructNativeSpriteReference(views.record(16,16)),a=constructNativeSpriteReference(views.record(0,16));
   links.assign(b,nil(second)?null:second);links.assign(a,nil(first)?null:first);
   frame=heap.registerStackStorage(new Uint8Array(0x14c));token=notifications.projectGoal(createNativeHeapRecordViews(heap,frame),0xc);
   createNativeGoalTokens(pet,world).constructParameterizedGoal(token,id,priority,a,b,...values); //GoalToken 51a460
   heap.releaseStackStorage(argsRaw);argsLive=false;
   const manager=pet.execution.field3d50;
   if(manager.field0?.address===0x5bf1ec)runNativeSynchronousTask(createNativeGoalInsertion(pet,world).addGoalTask(manager,token));else call('invokeNativeAutoRollingBallManagerVirtual',pet,manager,manager.field0,0x10,token);
  }finally{if(argsLive)heap.releaseStackStorage(argsRaw);if(token)notifications.destroyGoal(token);if(frame)heap.releaseStackStorage(frame);}
 }
 function invoke(actor,table,slot,...args){
  if(slot===0x19c)return release(actor,...args);
  if(slot===0x208)return clip(actor);
  if(slot===0x2b0){args[2].field0=0;args[3].field0=0;return;} //10001ac0
  if(slot===0x334)return collide(actor);
  if(slot===0x338)return petGoal(actor,...args);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{invoke,runUpdate,release,clip,doPhysics,collide,petGoal};
}
