import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
// Plan9 captureSprite554ac0..554ee1, table5beb98; byte map554f0c selects phases0,4,7,8,36,40,43,44,48.
// Owner and manager virtuals are pickUpSprite's routes; 4db210 returns12. Sixteen automatic bytes hold POINTs.
export function createNativePlanCaptureSprite(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native captureSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native captureSprite plan requires synchronous ${n}.`);return r;},pickup=createNativePlanPickUpSprite(world),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* executeTask(input,plan){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native captureSprite plan requires shared actor.');
  const bytes=call('getNativeCaptureSpritePlanStackBytes',16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native captureSprite plan requires16-byte automatic storage.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),s=actor.execution,id=plan.field4;
  const owner=pickup.ownerVirtual,v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=function*(slot,...args){return yield* pickup.ownerVirtualTask(actor,s.field0,slot,...args);},m=function*(slot,...args){const object=s.field3d50;return yield* pickup.managerVirtualTask(actor,object,object.field0,slot,...args);};
  function bindContainer(reference,target){if(reference.fieldc!==target){const next=reference.field4;if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;reference.field8=reference;reference.field4=reference;}reference.fieldc=target;if(!nil(target))links.link(reference,target);}}
  function* complete(){const goal=yield* m(0xc),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);yield* m(0x54);}
  function* finish(){if(id!==plan.field4)return;if(plan.field38%4===1){const holder=v(0x33c,plan.field14);if(low(v(0x358,plan.field14))||(!nil(holder)&&holder!==actor)){yield* m(0x58);return;}}const phase=plan.field38%4;if(phase===2){plan.field34=5;yield* m(0x50,plan);}else if(phase===3)yield* m(0x58);}
  function* body(){
   if(plan.field34===0){plan.field34=1;v(0x36c,plan.field14);const target=plan.field14;if(owner(target,target.execution.field0,0x18c,8)===100){yield* m(0x58);return;}}
   switch(plan.field38){
    case 0:{const target=plan.field14;if(!nil(target.execution.field367c)){if(v(0x18c,1)!==1||v(0x72c,actor,8)<12){yield* m(0x58);return;}bindContainer(plan.fieldc0,plan.field14.execution.field367c);if(low(plan.fieldcc.flag28)){yield* m(0x68,plan,36);return;}}
     v(0x740);const random=call('nextRandom');s.field3da4=1;s.field3d68=64;s.field3d6c=2;s.flag3d70=Number((random>>2)%100<10);(yield* vTask(0x6b8,plan.field14));break;}
    case 4:plan.field4c=0;v(0x744);(yield* vTask(0x6e8,plan.field14));break;
    case 7:yield* m(0x68,plan,0);return;
    case 8:case 48:yield* complete();return;
    case 36:{v(0x318,views.record(0,8),plan.field14);const point=views.record(0,8),area=world.global66a820;point.field0=(point.field0-25)|0;const y=(createNativePetRestoredAdmission(world).floor(area,area.field0,point)+5)|0,utility=s.field4aec;point.field4=y;owner(utility,utility.execution.field0,0x38,views.record(8,8),point.field0,y);v(0x740);s.field3d60=100;s.field3d64=-100;links.assign(s.field3dd8,plan.field14);(yield* vTask(0x6b8,s.field4aec));break;}
    case 40:{plan.field4c=0;v(0x744);const value=v(0xe8,6);s.field3cb0=value;s.field3c80=128;(yield* vTask(0x654,s.field4aec,-1));break;}
    case 43:if(plan.field40>10)yield* m(0x58);else yield* m(0x68,plan,40);return;
    case 44:plan.field4c=0;(yield* vTask(0x6b0,plan.fieldc0,plan.field14));break;
   }
   yield* finish();
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask};
}
