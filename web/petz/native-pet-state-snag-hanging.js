import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStatePouncing} from './native-pet-state-pouncing.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeDeviceControl} from './native-device-control.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFrameGeometry} from './native-frame-geometry.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {randomSample} from './goal-selection.js';
// State34/table5bdd90:4f75b0..4f7916; cursor geometry4f7920..4f7a10.
export function createNativePetStateSnagHanging(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native snag-hanging requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native snag-hanging requires synchronous ${n}.`);return r;},low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePetStatePouncing(world);
 const shell=()=>call('getShell'),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 const word=(o,n)=>{const h=nativeRuntimeMemoryFor(o),b=h.bytes(o,n,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);},byte=(o,n)=>nativeRuntimeMemoryFor(o).bytes(o,n,1)[0],draw=()=>randomSample(()=>call('nextRandom'));
 function invoke(a,t,slot,...args){
  if(world.invokeNativeSnagHangingVirtual!==undefined)return call('invokeNativeSnagHangingVirtual',a,t,slot,...args);
  if(slot===0x28){const rect=createNativeFramePointVirtuals(world).invoke(a,t,slot);return Object.defineProperties({},Object.fromEntries(['left','top','right','bottom'].map((key,i)=>['field'+(i*4).toString(16),{get:()=>rect[key]}])));}
  if(slot===0x34){const point=createNativeFramePointVirtuals(world).invoke(a,t,slot);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
  if(known(t)){
   if(slot===0x4a4)return position(a);
   if(slot===0x620)return createNativePetEndFloorPlay(world).invoke(a,slot,...args);
   if(slot===0x358)return createNativePetAreaExit(world).restricted(a,...args);
   if(slot===0x32c)return createNativePetPickupAttachment(world).invoke(a,t,slot,...args);
  }
  return base.invoke(a,t,slot,...args);
 }
 function* invokeTask(a,t,slot,...args){if(world.invokeNativeSnagHangingVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSnagHangingVirtual',a,t,slot,...args));if(known(t)&&slot===0x620)return yield* createNativePetEndFloorPlay(world).invokeTask(a,slot,...args);return yield* resolveNativeTaskResultTask(invoke(a,t,slot,...args));}
 const v=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
 function* managerTask(a,value){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeSnagHangingManagerVirtual!==undefined)return (yield* resolveNativeTaskResultTask(call('invokeNativeSnagHangingManagerVirtual',a,m,t,0x5c,value)));if(t?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x5c,value)));m.field14[0].field74=value;if(m.field0?.address===0x5bf1ec)return (yield* resolveNativeTaskResultTask(createNativePettingCleanup(a,world).updateGoalsTask(m)));return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x14)));}
 function scratch(a,n){const heap=nativeRuntimeMemoryFor(a),bytes=call('getNativeSnagHangingStackBytes',a,n);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native snag-hanging requires shared actor and exact scratch bytes.');const raw=heap.registerStackStorage(bytes);return{heap,raw,views:createNativeHeapRecordViews(heap,raw)};}
 function drift(a,n){return world.setNativeSnagHangingDrift===undefined?createNativeFudgerControls(a,world).setDriftTarget(0x1e0,n):call('setNativeSnagHangingDrift',a,n);}
 function rate(controller,n){return world.setNativeSnagHangingRate===undefined?createNativeDeviceControl(world).setRate(controller,n):call('setNativeSnagHangingRate',controller,n);}
 function* executeTask(input,enter,exit){
  const a=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=a.execution,{heap,raw,views}=scratch(a,28),status=views.record(0,4),point=views.record(4,8),args=views.record(16,12);
  heap.writePointer(raw,16,a);args.field4=Number(enter)|0;args.field8=Number(exit)|0;
  const setByte=(offset,value)=>{heap.bytes(raw,offset,1)[0]=value;};
  try{
   if(low(args.field4)){const target=s.field4b1c,table=s.field0,id=(target.execution.field3694<<16)>>16;invoke(a,table,0x90,0x40000010,id,0x40000063);s.flag214=0;rate(shell().field2cc,Math.fround(.8));}
   if(low(args.field8)){
    v(a,0x90,0x40000062,0x40000063);s.field358=0;s.field2a0=0;drift(a,0);s.flag214=1;args.field4=0x3f800000;rate(shell().field2cc,heap.bytes(raw,20,4));const device=shell().field2cc;if(world.commandNativeSnagHangingDevice7===undefined)createNativeDeviceControl(world).command7(device);else call('commandNativeSnagHangingDevice7',device);if(low(s.flag496c))(yield* invokeTask(a,a.execution.field0,0x620,0));heap.releaseStackStorage(raw);return;
   }
   if(low(v(a,0x4a0,status))){heap.releaseStackStorage(raw);return;}
   setByte(20,Number(v(a,0x358,s.field4b1c))&255);setByte(16,Number(byte(shell(),0x2da)===0));const mouse=cursor(),bounds=shell(),q=invoke(mouse,mouse.execution.field0,0x34,point),x=q.field0;
   let inside=x>=word(bounds,0x2ac)&&x<word(bounds,0x2b4);if(inside){const y=q.field4;inside=y>=word(bounds,0x2b0)&&y<word(bounds,0x2b8);}const outside=Number(!inside),table=s.field0;setByte(24,outside);const species=invoke(a,table,0x18c,1),ball=v(a,0xe8,species===0?20:3),safeTable=s.field0,target=s.field4b1c;
   if(!low(invoke(a,safeTable,0x38c,target,ball,30))&&!low(args.field4)&&!byte(raw,16)&&!outside){
    if(status.field0&1){if((draw()>>2)%100<10){const mouse=cursor(),target=s.field4b1c;(yield* resolveNativeTaskResultTask(managerTask(a,target===mouse?3:4)));heap.releaseStackStorage(raw);return;}
     drift(a,((draw()>>2)%11)-5);v(a,0x8b8,145);if(low(v(a,0x4a0,status))){heap.releaseStackStorage(raw);return;}}
    v(a,0x4a4);heap.releaseStackStorage(raw);return;
   }
   let canPick=1;const candidate=s.field4b1c;if(nil(candidate)||low(v(a,0x32c,candidate)))canPick=0;else{const candidate=s.field4b1c;if(v(candidate,0x18c,8)===100)canPick=0;}
   if(!low(args.field4)&&!low(args.field8)&&canPick){const target=s.field4b1c,table=s.field0;invoke(a,table,0x394,target,ball,0,-1,0,1,0);const recipient=s.field4b1c;invoke(recipient,recipient.execution.field0,0x274,a);}
   v(a,0x84,2,5);if(low(s.flag496c))(yield* invokeTask(a,a.execution.field0,0x620,1));else (yield* resolveNativeTaskResultTask(managerTask(a,!low(args.field4)&&!low(args.field8)?3:4)));
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function position(a){
  const {heap,raw,views}=scratch(a,24),s=a.execution,out=views.record(0,8),rect=views.record(8,16);
  try{
   const ball=v(a,0xe8,v(a,0x18c,1)===0?6:3),source=v(a,0x28);rect.field0=source.field0;rect.field4=source.field4;rect.field8=source.field8;const resource=s.field3080;rect.fieldc=source.fieldc;
   //454910: live diameter arrays times the BallState fixed-point scale.
   const radius=world.getNativeSnagHangingBallDiameter===undefined?(Math.imul((word(resource,0x9218+Math.imul(ball,4))+word(resource,0x188+Math.imul(ball,4)))|0,s.field31f4)>>8):call('getNativeSnagHangingBallDiameter',a,resource,0x31b8,ball);
   const current=s.field3080,p=world.getNativeSnagHangingBallOffset===undefined?createNativeFrameGeometry(a,world).getGazeBallOffset(a,current,0x31b8,{left:rect.field0,top:rect.field4,right:rect.field8,bottom:rect.fieldc},ball):call('getNativeSnagHangingBallOffset',a,current,0x31b8,rect,ball);out.field0=p.x;out.field4=p.y;
   const first=shell(),second=shell(),py=out.field4,cy=word(second,0x2fc),cx=word(first,0x2f8),px=out.field0,top=rect.field4,bottom=rect.fieldc,dx=(cx-px)|0,half=((radius-(radius>>31))|0)>>1,dy=((cy+half)-py)|0,left=rect.field0,right=rect.field8,table=s.field0;rect.field0=(left+dx)|0;rect.field4=(top+dy)|0;rect.field8=(right+dx)|0;rect.fieldc=(bottom+dy)|0;invoke(a,table,0x2c,rect);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,invokeTask,position};
}
