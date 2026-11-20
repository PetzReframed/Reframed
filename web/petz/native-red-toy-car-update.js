import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeRedToyCar,nativeRedToyCarView,NATIVE_RED_CAR_GROUPS} from './native-red-toy-car.js';
import {createNativeRedToyCarGoals} from './native-red-toy-car-goals.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeReferenceLink,registerNativeModuleReleasingReferenceTable} from './native-reference-link.js';
import {createNativeToyUpdateVirtuals,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';

// Red Toy Car.toy Sprite_Auto_R1 Host +8 RunUpdate 10001750 and +2f8 BumpLove 10002d60, with the
// module's RealGetAlpoList 100036d0 and pfvector GrowSize/Allocate 10003630/10003670 inlined.
// Fields: 3c68 heading (SE,SW,NW,NE), 3c6c turn target, 3c70 goal (EAutoGoal), 3c74 horn,
// 3c78/3c7c/3c80 goal vector, 3c84 next-goal, 3c88 double speed, 3c90 arrow-key hold, 3c94 left,
// 3c98 bump cooldown, 3c9c alignment, 3c9e..3ca4 horn frames, 3ca6 engine, 3ca8 engine countdown.
// The new virtuals 2ec..2fc follow ToySprite's last slot 2e8; 2ec GetHoldPoint is non-const, so it
// hides AlpoSprite::GetHoldPoint (+3c) instead of overriding it and nothing calls it.
export const NATIVE_RED_TOY_CAR_SLOTS=Object.freeze([0x198,0x19c,0x200,0x27c,0x2a8,0x2bc,0x2ec,0x2f0,0x2f4,0x2f8,0x2fc,0x2c,0x1e0,0x178]);
const TARGETS=Object.freeze([0,10,-10,20,10,0]); //10005810 0, 10005470 10, -10005470, 10005478 20, 10005468 10
const TURNING=Object.freeze([['TurningSESW','TurningSENE',1],['TurningSWNW','TurningSWSE',2],['TurningNWNE','TurningNWSW',3],['TurningNESE','TurningNENW',0]]);
const HEADINGS=Object.freeze([0.25,0.75,-0.75,-0.25]); //10005840/38/30/28 times 10007788 (pi from 10005450 by _$E18)
const smartTables=new WeakMap();
export function nativeRedToyCarSmartPointerTable(module){let t=smartTables.get(module);if(!t){t=registerNativeModuleReleasingReferenceTable(Object.freeze({module,rva:0x584c}));smartTables.set(module,t);}return t;}
export function createNativeRedToyCarUpdate(world,dispatch){
 const core=createNativeRedToyCar(world,dispatch),goals=createNativeRedToyCarGoals(world,dispatch),low=n=>Number(n)&255,nil=p=>p===null||p===0;
 const fail=n=>{throw Error(`Native Red Toy Car update requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const at=(a,t,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(a,t,slot,...args);},v=(a,slot,...args)=>at(a,a.execution.field0,slot,...args);
 const rand=()=>{const fn=world.nextRandom;if(typeof fn!=='function')fail('nextRandom');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n>>2;};
 const data=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);},speed=a=>data(a).getFloat64(0x3c88,true),setSpeed=(a,n)=>data(a).setFloat64(0x3c88,n,true);
 const word=(h,p,i)=>{const b=h.bytes(p,i*4,4);return new DataView(b.buffer,b.byteOffset,4);};
 const playback=createNativeFilmstripPlayback(world),push=(film,name)=>use('pushNativeRedCarGroup',(f,n)=>playback.selectNamed(f,n),film,name),reset=film=>use('resetNativeRedCarFilm',(f,n)=>playback.reset(f,n),film,0);
 const notify=(...a)=>use('notifyNativeRedCarEvent',(...x)=>createNativeAlpoDestruction(world).notify(...x),...a),empty=()=>'global66acf8' in world?world.global66acf8:call('getNativeNullSprite'),shell=()=>call('getShlGlobals');
 const sound=(a,table,out,index)=>at(a,table,0x2a4,out,index,0,100,0,0),playing=a=>{const q=a.execution.field3c24.field114;return q.field90>q.field98;};
 const area=(receiver,slot,...args)=>use('invokeNativeRedCarAreaVirtual',(r,t,n,...x)=>n===0xbc?createNativePetRestoredAdmission(world).floor(r,t,...x):createNativeAlpoPhysicsArea(world,dispatch).invoke(r,t,n,...x),receiver,receiver.field0,slot,...args);
 // At most 0.5 per update toward the goal speed (10005818). Equal or unordered speeds stay. Below
 // the reverse target the original adds 10+speed (unreachable: goal speeds keep it in [-10,20]).
 function approach(a,target){const n=speed(a);if(n===target||Number.isNaN(n))return false;if(n>target){const d=n-target;setSpeed(a,n-(d<0.5?d:0.5));}else{const d=target===-10?10+n:target-n;setSpeed(a,n-(-(d<0.5?d:0.5)));}return true;}
 function finish(a,value){const s=a.execution,h=nativeRuntimeMemoryFor(a),index=(s.field3c7c+1)|0;s.field3c7c=index;const w=word(h,s.field3c78,index-1);w.setInt32(0,0,true);w.setInt32(0,value,true);}
 function appendInline(a,value){const s=a.execution,requested=(s.field3c7c+1)|0,cap=s.field3c80;if(requested>cap){const twice=Math.imul(cap,2),m=twice<1?1:twice;goals.grow(a,requested>m?requested:m);}finish(a,value);}
 function appendGrow(a,value){const s=a.execution,requested=(s.field3c7c+1)|0;if(requested>s.field3c80)core.frame(a,8,f=>{const cap=s.field3c80;f.views.record(0,4).field0=1;f.views.record(4,4).field0=Math.imul(cap,2);goals.grow(a,Math.max(requested,f.views.record(0,4).field0,f.views.record(4,4).field0));});finish(a,value);}
 // Reverse-and-turn plan after a wall or a toy: Reset, [5, back, 4], stopped, sound or not.
 function bounce(a,append){const s=a.execution;reset(s.field3c24);s.field3c7c=0;append(a,5);const back=speed(a)>0?2:1;append(a,back);append(a,4);s.field3c70=-1;setSpeed(a,0);}
 function goal(a){
  const s=nativeRedToyCarView(a).execution,group=n=>NATIVE_RED_CAR_GROUPS[n][s.field3c68];
  if(low(v(a,0x2fc))&&s.field3c90===0&&!low(s.flag3c84))s.flag3c84=1;
  if(playing(a)){const g=s.field3c70;if(g>=0&&g<=5){if(g>=1&&g<=3)v(a,0x2f8);approach(a,TARGETS[g]);}}
  if(!playing(a)&&!low(s.flag3c84)){const g=s.field3c70;
   if(g===0||g===5){v(a,0x2f4);if(approach(a,0))push(s.field3c24,group('driving'));else{const n=g===0?(s.field3c90!==0?1:rand()%5+1):rand()%3+1;for(let i=n;i>0;i--)push(s.field3c24,group(g===0?'resting':'beeping'));s.flag3c84=1;}}
   else if(g>=1&&g<=3)s.flag3c84=1;
   else if(g===4){v(a,0x2f4);if(approach(a,10))push(s.field3c24,group('driving'));else{const d=s.field3c68;if(d>=0&&d<=3){const[toward,away,target]=TURNING[d];push(s.field3c24,s.field3c6c===target?toward:away);}s.field3c68=s.field3c6c;s.flag3c84=1;s.flag3c9c=1;}}
  }
  if(!playing(a)&&low(s.flag3c84)){
   s.flag3c84=0;if(low(v(a,0x2fc)))s.field3c7c=0;if(s.field3c7c===0)v(a,0x2f0);
   const h=nativeRuntimeMemoryFor(a),list=s.field3c78;s.field3c70=word(h,list,0).getInt32(0,true);const count=(s.field3c7c-1)|0;s.field3c7c=count;if(count>0)h.bytes(list,0,(count+1)*4).copyWithin(0,4,4+count*4);
   const g=s.field3c70;
   if(g>0&&g<=3){v(a,0x2f4);const n=s.field3c90!==0?1:rand()%5+1;for(let i=n;i>0;i--)push(s.field3c24,group('driving'));}
   else if(g===4){let d;if(s.field3c90!==0)d=low(s.flag3c94)?s.field3c68-1:s.field3c68+1;else{const odd=rand()&1;d=(odd?1:-1)+s.field3c68;}if(d<0)d=3;else if(d===4)d=0;s.field3c6c=d;notify(6,a,empty(),0);}
  }
 }
 function horn(a,out){const s=a.execution,frame=s.field3c24.field112&65535;for(let i=0;i<4;i++)if(frame===s['field'+(0x3c9e+i*2).toString(16)]){const table=s.field0;sound(a,table,out,(s.field3c74+0x13)|0);let event=6;if(s.field3c74===11&&(nil(shell())||!low(shell().flag2b)))event=9;notify(event,a,empty(),0);return;}}
 function engine(a,out){const s=a.execution;if(s.field3ca8!==0){s.field3ca8=(s.field3ca8-1)|0;return;}const n=speed(a),on=low(s.flag3ca6);
  if(n===0||Number.isNaN(n)){if(on){const table=s.field0;sound(a,table,out,(rand()&1)+0x11);s.flag3ca6=0;s.field3ca8=16;}return;}
  const table=s.field0;if(on){sound(a,table,out,(rand()&1)+0xf);s.field3ca8=18;}else{sound(a,table,out,(rand()&1)+0xd);s.field3ca8=16;s.flag3ca6=1;}}
 function drive(a,f){const s=a.execution,n=speed(a);if(n===0||Number.isNaN(n))return;if(s.field3c70===4&&low(s.flag3c84))return;
  const views=f.views,point=views.record(0x1c,8),rect=views.record(0x24,16),bounds=views.record(0x34,16),p=v(a,0x34,views.record(0x10,8));let x=p.field0,y=p.field4;point.field0=x;point.field4=y;
  const d=s.field3c68;if(d>=0&&d<=3){const k=Math.trunc(speed(a))|0;x=(d===0||d===3?x+k:x-k)|0;y=(d<2?y+k:y-k)|0;point.field0=x;point.field4=y;}
  const cx=Math.trunc(((s.field148+s.field140)|0)/2),cy=Math.trunc(((s.field14c+s.field144)|0)/2),dx=(x-cx)|0,dy=(y-cy)|0;
  s.field140=(s.field140+dx)|0;s.field144=(s.field144+dy)|0;s.field148=(s.field148+dx)|0;s.field14c=(s.field14c+dy)|0;v(a,0x4c,1);
  let moved=false;const r=v(a,0x28);rect.field0=r.field0;rect.field8=r.field8;rect.field4=r.field4;rect.fieldc=r.fieldc;area(world.global66a820,0xf0,bounds);
  let top;if(!low(v(a,0x1e0))){const scene=world.global66a820,rr=v(a,0x28),height=(rr.fieldc-rr.field4)|0,horizon=area(scene,0xbc,point);top=(horizon-Math.trunc(height/2))|0;bounds.field4=top;}else top=bounds.field4;
  let right=rect.field8,bottom=rect.fieldc;
  if(right>bounds.field8){const m=(bounds.field8-right)|0;rect.field0=(rect.field0+m)|0;right=(right+m)|0;rect.field8=right;moved=true;}
  if(bottom>bounds.fieldc){const m=(bounds.fieldc-bottom)|0;rect.field4=(rect.field4+m)|0;bottom=(bottom+m)|0;rect.fieldc=bottom;moved=true;}
  if(rect.field0<bounds.field0){const m=(bounds.field0-rect.field0)|0;rect.field0=(rect.field0+m)|0;right=(right+m)|0;rect.field8=right;moved=true;}
  if(rect.field4<top){const m=(top-rect.field4)|0;rect.field4=(rect.field4+m)|0;bottom=(bottom+m)|0;rect.fieldc=bottom;}else if(!moved)return;
  v(a,0x2c,rect);if(s.field3c90!==0)return;
  bounce(a,appendInline);s.flag3c84=1;s.field3ca8=0;s.flag3ca6=0;const table=s.field0;sound(a,table,views.record(0x44,20),rand()%3+10);
 }
 function* runUpdateTask(actor,runAlpo){const f=core.automatic(actor,0x58);try{yield*resolveNativeTaskResultTask(runAlpo(actor));nativeRedToyCarView(actor);if(nil(v(actor,0x21c)))goal(actor);const out=f.views.record(0x44,20);horn(actor,out);engine(actor,out);drive(actor,f);v(actor,0x1f8);f.release();}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 // Another sprite's IsPet/IsToy/+260 by class, rect, adjective and the pet's +310/+424/+790.
 function sv(a,sprite,slot,...args){if(sprite===a)return v(a,slot,...args);const table=sprite.execution.field0;if(world.invokeNativeRedCarSpriteVirtual!==undefined)return call('invokeNativeRedCarSpriteVirtual',sprite,table,slot,...args);
  if([0x10,0x20,0x260].includes(slot))return createNativeGoalTargetTypes(world).invoke(sprite,table,slot,...args);
  if(slot===0x28){const r=createNativeFramePointVirtuals(world).invoke(sprite,table,slot);return{field0:r.field0??r.left,field4:r.field4??r.top,field8:r.field8??r.right,fieldc:r.fieldc??r.bottom};} //420c10
  if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(sprite,table,slot,...args); //4206c0
  if(slot===0x310)return createNativePetStateVirtuals(world).invoke(sprite,table,slot,...args);
  if(slot===0x424)return createNativeScriptSpriteSelection(world).invoke(sprite,table,slot,...args); //4b8f80
  if(slot===0x790)return createNativePetEventInsertion(world).invoke(sprite,table,slot,...args);
  return(typeof dispatch==='function'?dispatch:createNativeToyUpdateVirtuals(world))(sprite,table,slot,...args);
 }
 // AlpoSprite::AddVelocity(double,double) 4a8c10: own polar velocity plus (add, heading), then +294.
 function addVelocity(sprite,out,add,heading){const d=data(sprite),own=d.getFloat64(0x3bd8,true),ownSpeed=d.getFloat64(0x3bd0,true),x=Math.cos(own)*ownSpeed,y=Math.sin(own)*ownSpeed,vx=Math.cos(heading)*add+x,vy=Math.sin(heading)*add+y;return use('setNativeRedCarBumpVelocity',(t,o,p,q)=>setNativeAlpoVelocity(t,o,p,q),sprite,out,vx,vy);}
 function hostList(a,vector,match){const output=createNativeWorldFrameOutput(world),adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(o):x;}});
  output.constructPredicate(match,0);try{use('queryNativeRedCarHostList',(s,o,m,n)=>createNativeSceneCandidateQuery(adapter).query(s,o,m,n),world.global66a820,vector,match,8);}finally{output.destroyPredicate(match);}}
 function bumpLove(actor){return core.frame(actor,0x40,f=>{const s=nativeRedToyCarView(actor).execution,h=f.h;for(const n of[0xc,0x10,0x14,0x18,0x20])f.views.pointers.add(n);
  // One 16-byte local holds Match(0), then XTSmartPtr<CharacterSprite*>, then the AddVelocity result.
  const local=f.views.record(0xc,16),vector=f.views.record(0x20,12),out=f.views.record(0x2c,20);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=call('allocateNativePetConstruction',0);
  try{if(s.field3c98!==0){s.field3c98=(s.field3c98-1)|0;}else{
   hostList(actor,vector,local);
   const r=v(actor,0x28),left=(r.field0+20)|0,right=(r.field8-20)|0,top=(r.field4+40)|0,bottom=(r.fieldc-20)|0;
   for(let i=0;i<vector.field4;i++){const sprite=h.readPointer(vector.field0,i*4);if(sprite===actor)continue;const o=sv(actor,sprite,0x28);if(!(left<o.field8&&top<o.fieldc&&right>o.field0&&bottom>o.field4))continue;
    if(low(sv(actor,sprite,0x10))&&shell().field368%20===0){
     const link=local,links=createNativeReferenceLink(world);link.field8=link;link.field4=link;link.fieldc=null;link.field0=nativeRedToyCarSmartPointerTable(s.field0.module);
     try{if(low(sv(actor,sprite,0x424,link,-1))){
      if((low(s.flag3cac)||low(sv(actor,sprite,0x310)))&&(nil(shell())||!low(shell().flag2b))){const table=s.field0;sound(actor,table,out,0x1e);notify(9,actor,empty(),0);}
      else if(!nil(link.fieldc)&&low(v(actor,0x2b8,40))&&(nil(shell())||!low(shell().flag2b))){const target=link.fieldc;sv(actor,sprite,0x790,0x26,empty(),target);}
     }}finally{links.destroy(link,0);}
    }else if(low(sv(actor,sprite,0x20))&&sv(actor,sprite,0x18c,8)<100&&nil(use('findNativeRedCarSpriteHolder',x=>createNativeSpriteHolderQuery(world).find(x),sprite))){
     const dir=s.field3c68,twice=speed(actor)+speed(actor),angle=dir>=0&&dir<=3?Math.PI*HEADINGS[dir]:0,offset=((rand()%101)-50)|0,heading=offset*0.01+angle; //rand2(-50,50) 490bc0
     if(!low(sv(actor,sprite,0x260)))addVelocity(sprite,local,twice,heading);
     sv(actor,sprite,0x274,actor);
     if(s.field3c90===0){bounce(actor,appendGrow);s.flag3c84=1;s.field3ca8=0;s.flag3ca6=0;s.field3c98=20;}
    }
    const table=s.field0;sound(actor,table,out,rand()%3+10);break;
   }
  }}catch(e){if(Number.isInteger(e?.nativeCode)&&!nil(vector.field0))call('freeNativePetConstruction',vector.field0);throw e;}
  if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
 });}
 function invoke(actor,table,slot,...args){
  if(slot===0x198)return core.grabbed(actor); //10002760 uses its own direction names
  if(slot===0x19c)return goals.dropped(actor); //100027b0
  if(slot===0x200)return core.removed(actor,args[0]); //10002d40
  if(slot===0x27c)return core.getSpeed(); //100012a0
  if(slot===0x2a8)return core.foley(actor,...args); //10002c60
  if(slot===0x2bc)return core.physics(actor); //10001660
  if(slot===0x2ec)return core.holdPoint(actor,args[0]); //100028c0, unreachable
  if(slot===0x2f0)return goals.setNewGoalList(actor); //10002940
  if(slot===0x2f4)return core.fixAlignment(actor); //100012b0
  if(slot===0x2f8)return bumpLove(actor); //10002d60
  if(slot===0x2fc)return goals.userGoal(); //10003250
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args); //SetDrawRect 4a8040
  if(slot===0x1e0)return nativeRuntimeMemoryFor(actor).bytes(actor)[0x3b9e]; //GetFalling 420790
  if(slot===0x178)return actor.execution.flag366a; //GetSaveable 420680, read by the destructor
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{invoke,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),bumpLove,goal,horn,engine,drive,approach};
}
