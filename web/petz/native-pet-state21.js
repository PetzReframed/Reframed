import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {normalizePetzAngle} from './motion.js';
// State21/table5bdf5c, complete4fc150..4fc42d. The status output reuses
// the incoming owner argument after32 local bytes and the return-address hole.
export function createNativePetState21(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native State21 requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native State21 requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePetStateBounceDock(world);
 function invoke(a,t,slot,...args){
  if(world.invokeNativeState21Virtual!==undefined)return call('invokeNativeState21Virtual',a,t,slot,...args);
  if(known(t)&&slot===0x3d8){ //4b7780..4b77b5, signed wrapping axis distance.
   const [x,y,oldX,oldY,limit]=args;let d=(x-oldX)|0;if(d<0)d=(-d)|0;if(d>limit)return 1;d=(y-oldY)|0;if(d<0)d=(-d)|0;return Number(d>limit);
  }
  return base.invoke(a,t,slot,...args);
 }
 function* executeTask(input,enter,exit){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeState21StackBytes',actor,40);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==40)throw Error('Native State21 requires shared actor and40 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),temporary=views.record(8,8),rect=views.record(16,16),result=views.record(36,4),s=actor.execution;heap.writePointer(raw,36,input);
  const v=(slot,...a)=>invoke(actor,s.field0,slot,...a),peer=(a,slot,...args)=>invoke(a,a.execution.field0,slot,...args);
  function* completeTask(phase){const m=s.field3d50,t=m.field0;if(world.callNativePetManagerVirtual!==undefined||t?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x5c,phase)));m.field14[0].field74=phase;if(m.field0?.address===0x5bf1ec)return (yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(m)));return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x14)));}
  function* bodyTask(){
   if(low(enter)){
    const p=v(0x318,temporary,s.field4b1c);s.field3c98=p.field0;s.field3c9c=p.field4;
    const ball=s.field3c7c,target=s.field4b1c,q=peer(target,0xf8,temporary,ball);s.field3ca0=q.field0;const y=q.field4,table=s.field0;s.field3ca4=y;
    let different=false;if(low(invoke(actor,table,0x350))){const first=Number(v(0x354,s.field4b1c,1))&255;different=(Number(v(0x354,actor,1))&255)!==first;}
    if(different)s.field4b30=1;
    else{
     if(s.field3c80!==-999){const angle=normalizePetzAngle((v(0x374,s.field4b1c)+s.field3c80)|0);v(0x90,0x40000039,0,2000,0x4000003a,0,angle,0x40000063);}
     const mapped=v(0xe8,22);if(s.field3c78===mapped)createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);
     const y=s.field3ca4,x=s.field3ca0,table=s.field0,ball=s.field3c78;invoke(actor,table,0x90,0x40000004,ball,x,y,0x40000063);
    }
    v(0x8b8,s.field4b30);const x=s.field3ca0,y2=s.field3ca4;s.field4b70=x;s.field4b74=y2;
   }
   if(low(exit)){createNativeFudgerSetup(actor,world).resetStackFudger(0x1e0);return;}
   v(0x318,point,s.field4b1c);
   const action=s.field4b30,y=s.field3c9c,table=s.field0,limit=action===224?30:15,x=s.field3c98,py=point.field4,px=point.field0;
   if(low(invoke(actor,table,0x3d8,px,py,x,y,limit))){(yield* resolveNativeTaskResultTask(completeTask(4)));return;}
   if(low(v(0x4a0,result)))return;
   if(s.field3068&1){
    v(0xf8,temporary,s.field3c7c);v(0x328,rect,actor);
    const dx=(s.field4b70-temporary.field0)|0,dy=(s.field4b74-temporary.field4)|0,top=(rect.field4+dy)|0,left=(rect.field0+dx)|0;rect.field4=top;const bottom=rect.fieldc;rect.field0=left;
    const right=rect.field8;rect.fieldc=(bottom+dy)|0;const table=s.field0;rect.field8=(right+dx)|0;invoke(actor,table,0x2c,rect);
   }
   if(result.flag0&1)(yield* resolveNativeTaskResultTask(completeTask(s.field4b30===1?4:3)));
  }
  try{(yield* resolveNativeTaskResultTask(bodyTask()));}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
