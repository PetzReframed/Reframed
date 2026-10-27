import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFrameGeometry} from './native-frame-geometry.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {copyNativeBallStateRaw} from './native-frame-reference.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';

// EdibleSprite (ToySprite3D, root 5bc1c8) bodies shared by Bone, Stick, Milk
// Bottle and Tug Toy: RunClicksGrabbed 4ec6b0, RunClicksDropped 4ec7a0, the
// held update +2ec 4ec930 that only Milk's Host +8 (4a5b30) reaches, the nearest
// pet +2f4 4ed080, its distance +304 4ed570, the hold-to-mouth placement +310
// 4ed740, the drag point +2fc 4ed290, the drink ball +314 4edbc0 and the hand
// distance +308 4ed620 that the suckle state reads. Child virtuals go through
// the caller's dispatcher. In 4ec930's drinking-pet (3ca0) branch only the
// byte-3c70 path (Milk Bottle, Tug Toy) is local; the other path's +300 and
// +2f8 (PutToyInMouth) go through the dispatcher.
const SPIN_SPEED=30; //5bc158
const TWO_PI=6.283185307179586; //5bc150, copied to 66ad58 by 4eb730
const NONE=-129; //0xffffff7f: keep the toy's own aim target
// 45b320: round half away from zero through _ftol.
export const roundNativeEdible=value=>{if(Number.isNaN(value))return 0;const t=Math.trunc(value);return value>0?(value-t>=.5?t+1:t)|0:value<0?(t-value>=.5?t-1:t)|0:0;};
export function createNativeEdibleToyClicks(world,invokeVirtual){
 const fail=n=>{throw Error(`Native edible toy clicks require ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail(`synchronous ${n}`);return r;};
 const nil=x=>x===null||x===0||x===undefined;
 const v=(actor,slot,...args)=>invokeVirtual(actor,actor.execution.field0,slot,...args);
 const host=createNativeLightFrameHost(world),pv=(actor,slot,...args)=>host.invoke(actor,actor.execution.field0,slot,...args);
 const cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 const speed=actor=>v(actor,0x27c);
 const aim=(actor,offset,value)=>createNativeFudgerControls(actor,world).setAimTarget(offset,value);
 const mouse=()=>{const shell=call('getShlGlobals');return{x:shell.field2f8|0,y:shell.field2fc|0};};
 const origin=r=>({left:r.left??r.field0,top:r.top??r.field4,right:r.right??r.field8,bottom:r.bottom??r.fieldc});
 // GetBallOffset 455140/455190: the ball's Cartesian point relative to the origin rect.
 const ballPoint=(actor,rect,ball)=>createNativeFrameGeometry(actor,world).getGazeBallOffset(actor,actor.execution.field3080,0x31b8,origin(rect),ball);
 const setRect=(actor,r)=>createNativeAlpoDrawPoint(actor,world).setDrawRect({field0:r.left,field4:r.top,field8:r.right,fieldc:r.bottom}); //+2c 4a8040
 const holderLink=(actor,holder)=>createNativeReferenceLink(world).assign(actor.execution.field3358,holder);

 function pickup(actor,name){
  createNativeToyPickup(world,invokeVirtual).pickup(actor,name); //4ec6b0..4ec72c is 4ebad0 instruction for instruction
  const held=v(actor,0x21c),c=cursor();holderLink(actor,held===c?c:null);
 }
 function release(actor,dropped,resting){
  createNativeToyPickup(world,invokeVirtual).release(actor,dropped,resting); //4ec7a0..4ec816 is 4ebb50
  const s=actor.execution;holderLink(actor,null);s.field3ca0=0;
  if(speed(actor)>SPIN_SPEED){
   v(actor,0x190,10,3);const first=rand(),second=rand();
   createNativeFudgerControls(actor,world).setDriftTarget(0x298,Math.imul((second%16)+16,(first%2)!==0?1:-1));
   return;
  }
  v(actor,0x190,10,40);const captured=s.field0,z=v(actor,0x330,1),y=v(actor,0x32c,1),x=v(actor,0x328,1);invokeVirtual(actor,captured,0x110,x,y,z,0);
  for(const offset of[0x1f58,0x1de8,0x1ea0])aim(actor,offset,0);
 }
 // +314 4edbc0: the pet ball a toy is offered to (19 for adjective 2 = 18, otherwise 3).
 const drinkBall=actor=>v(actor,0x18c,2)===18?19:3;
 const petBall=(actor,pet)=>{const index=pv(pet,0xe8,drinkBall(actor));return ballPoint(pet,pv(pet,0x28),index);};
 // +304 4ed570: truncated distance from the toy's 3c68 ball to the pet's drink ball.
 function distance(actor,pet){
  const a=ballPoint(actor,pv(actor,0x28),actor.execution.field3c68),b=petBall(actor,pet),dx=(a.x-b.x)|0,dy=(a.y-b.y)|0;
  const d=Math.sqrt(dx*dx+dy*dy);return d>=2**31?0:Math.trunc(d)|0;
 }
 // +308 4ed620: truncated distance from the mouse point (read first) to the pet's drink ball.
 function handDistance(actor,pet){
  const m=mouse(),b=petBall(actor,pet),dx=(b.x-m.x)|0,dy=(b.y-m.y)|0;
  const d=Math.sqrt(dx*dx+dy*dy);return d>=2**31?0:Math.trunc(d)|0;
 }
 // +2f4 4ed080: the scene's pets (41b6b0 with PetzMatch 5a76e0), first minimum of +304.
 function nearestPet(actor){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(28)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);
  const vector=views.record(0,12),predicateViews=createNativeHeapRecordViews(heap,raw);for(const n of[12,16,20])predicateViews.pointers.add(n);
  const predicate=predicateViews.record(12,16),predicates=createNativeWorldFrameOutput(world);let constructed=false;
  try{
   vector.field0=call('allocateNativePetConstruction',1);if(nil(vector.field0)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native edible PetzNew failed.'),{nativeCode:error.code});}
   heap.bytes(vector.field0).fill(0);vector.field4=0;vector.field8=0;
   predicates.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;predicate.fieldc=0;constructed=true;
   const found=createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0);
   constructed=false;predicates.destroyPredicate(predicate);
   let pet=null;
   if(found!==0){let best=0,low=0x7fffffff;for(let i=0;i<(vector.field4|0);i++){const d=distance(actor,heap.readPointer(vector.field0,i*4));if(d<low){low=d;best=i;}}pet=heap.readPointer(vector.field0,best*4);}
   call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);return nil(pet)?null:pet;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(constructed)predicates.destroyPredicate(predicate);if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 // +310 4ed740(unused, near, far, options): pose the toy so ball A rests on near.
 function place(actor,near,far,options){
  const s=actor.execution;
  let positive=0,negative=0,ballA=s.field3c68,ballB=s.field3c6c,toNear=1,toFar=0,aimX=s.field3c84,aimY=s.field3c90,aimZ=s.field3c78,reach=s.field3c74;
  if(options){positive=options.positive;negative=options.negative;if(options.ballA>=0)ballA=options.ballA;if(options.ballB>=0)ballB=options.ballB;toNear=options.toNear;toFar=options.toFar;
   if(options.aimX!==NONE)aimX=options.aimX;if(options.aimY!==NONE)aimY=options.aimY;if(options.aimZ!==NONE)aimZ=options.aimZ;if(options.reach>=0)reach=options.reach;}
  if(near.x===far.x&&near.y===far.y)return;
  for(const offset of[0x1e1c,0x1ed4,0x1f8c])s[`flag${offset.toString(16)}`]=0;
  aim(actor,0x1de8,aimX);aim(actor,0x1ea0,aimY);aim(actor,0x1f58,aimZ);s.field31c8=0;
  const dy=(far.y-near.y)|0,dx=(far.x-near.x)|0;
  s.field3200=dy===0&&dx===0?0:roundNativeEdible(Math.atan2(dx,dy)*256/TWO_PI);
  // 455190 after 4564b0: ball points relative to the refreshed Cartesian bounds 32bc..32c8.
  const points=()=>{ballPoint(actor,{left:0,top:0},ballA);const rect={left:s.field32bc,top:s.field32c0,right:s.field32c4,bottom:s.field32c8};return[rect,ballPoint(actor,rect,ballA),ballPoint(actor,rect,ballB)];};
  for(let pass=0;pass<2;pass++){
   const[,a,b]=points();if(!positive&&!negative)continue;
   const ax=(a.x-b.x)|0,ay=(a.y-b.y)|0,length=roundNativeEdible(Math.sqrt((Math.imul(ay,ay)+Math.imul(ax,ax))|0));
   const fx=(near.x-far.x)|0,fy=(near.y-far.y)|0;let wanted=roundNativeEdible(Math.sqrt((Math.imul(fy,fy)+Math.imul(fx,fx))|0));if(wanted>reach)wanted=reach;
   if(length===0)continue;
   const base=s.field31cc;s.field31c8=(Math.trunc(Math.imul((base+s.field31c8)|0,wanted)/length)-base)|0;
   if(!positive&&s.field31c8>0)s.field31c8=0;
   if(!negative&&s.field31c8<0)s.field31c8=0;
  }
  const[rect,a,b]=points();let dxr=0,dyr=0;
  if(toNear){if(!toFar){dxr=(near.x-a.x)|0;dyr=(near.y-a.y)|0;}}
  else if(toFar){dxr=(far.x-b.x)|0;dyr=(far.y-b.y)|0;}
  else{dxr=Math.trunc((((far.x-b.x)|0)+((near.x-a.x)|0))/2)|0;dyr=Math.trunc((((near.y-a.y)|0)+((far.y-b.y)|0))/2)|0;}
  setRect(actor,{left:(rect.left+dxr)|0,top:(rect.top+dyr)|0,right:(rect.right+dxr)|0,bottom:(rect.bottom+dyr)|0});
  copyNativeBallStateRaw(s,0x3084,s,0x31b8,world); //4512b0 on 3084 from 31b8
 }
 // +2fc 4ed290: move the toy so its 3c6c ball sits under the mouse.
 function followMouse(actor){
  const s=actor.execution,b=ballPoint(actor,pv(actor,0x28),s.field3c6c),r=origin(pv(actor,0x28)),m=mouse(),dx=(m.x-b.x)|0,dy=(m.y-b.y)|0;
  setRect(actor,{left:(r.left+dx)|0,top:(r.top+dy)|0,right:(r.right+dx)|0,bottom:(r.bottom+dy)|0});
 }
 // +2ec 4ec930, reached when +21c is set.
 function heldUpdate(actor){
  const s=actor.execution,holder=v(actor,0x21c);
  if(nil(holder))return;
  if(holder===cursor()){
   // 4ec970: aim targets from 3c84, 3c90 and 3c78. With byte 3c70 set, +310
   // puts the toy on the drinking pet's ball under the mouse, first profile byte set.
   if(!nil(s.field3ca0)){
    const pet=s.field3ca0;aim(actor,0x1de8,s.field3c84);aim(actor,0x1ea0,s.field3c90);aim(actor,0x1f58,s.field3c78);
    if(nativeRuntimeMemoryFor(actor).bytes(actor)[0x3c70]!==0){place(actor,petBall(actor,pet),mouse(),{positive:1,negative:1,ballA:-1,ballB:-1,toNear:1,toFar:0,aimX:NONE,aimY:NONE,aimZ:NONE,reach:-1});return v(actor,0x208);}
    v(actor,0x300,pet);v(actor,0x2f8,pet);return v(actor,0x208);
   }
   const pet=nearestPet(actor);
   if(pet){
    place(actor,petBall(actor,pet),mouse(),{positive:0,negative:1,ballA:-1,ballB:-1,toNear:1,toFar:0,aimX:NONE,aimY:NONE,aimZ:NONE,reach:-1});
    followMouse(actor);return v(actor,0x208);
   }
   holderLink(actor,cursor());aim(actor,0x1f58,0);return v(actor,0x208);
  }
  if(nil(s.field3ca0)){
   v(actor,0x190,10,40);const captured=s.field0,z=v(actor,0x330,1),y=v(actor,0x32c,1),x=v(actor,0x328,1);invokeVirtual(actor,captured,0x110,x,y,z,0);
   for(const offset of[0x1f58,0x1de8,0x1ea0])aim(actor,offset,0);
  }
  return v(actor,0x208);
 }
 return{pickup,release,heldUpdate,nearestPet,distance,handDistance,place:(actor,near,far,options)=>place(actor,near,far,options),followMouse,drinkBall};
}
