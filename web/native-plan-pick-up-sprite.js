import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetLocomoteToSprite} from './native-pet-locomote-to-sprite.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetActionRequest} from './native-pet-action-request.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativePlanSSBringProp} from './native-plan-ss-bring-prop.js';
import {createNativeActionResets} from './native-action-resets.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetCasePosition} from './native-pet-case-position.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
// Plan64 pickUpSprite562960..563423. The49 phase entries include shared
// completion branches, direct container references and retained sprite refs.
export function createNativePlanPickUpSprite(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pickup plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pickup plan requires synchronous ${n}.`);return r;},fallback=createNativePlanSSBringProp(world),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function owner(a,t,s,...args){if(world.invokeNativePickUpPlanOwnerVirtual!==undefined)return call('invokeNativePickUpPlanOwnerVirtual',a,t,s,...args);if(known(t)){if(s===0x84)return world.resetStack===undefined?createNativeStackReset(a,world).resetStack(...args):call('resetStack',a,...args);if(s===0x398||s===0x39c)return getNativeBreedVtableEvidence(t)?.name==='Pig.dog'?0:1;if(s===0x8d8)return Number([8,89,90,25].includes(args[0]));if([0x64c,0x654,0x6d0,0x6e8,0x6b0].includes(s))return createNativePetLocomoteToSprite(world).action(a,s,...args);if(s===0x6b8)return createNativePetLocomoteToSprite(world).execute(a,...args);if([0x3a0,0xe8,0x314].includes(s))return createNativePetGoalPause(world).child(a,t,s,...args);if(s===0x310)return createNativePetStateVirtuals(world).invoke(a,t,s,...args);if(s===0x324||s===0x358)return createNativeGoalChaseFilter(world).child(a,t,s,...args);if(s===0x410)return createNativeTraitMapping(a,world).map(...args);if([0x6e0,0x720,0x728].includes(s))return createNativePetActionRequest(world).invoke(a,t,s,...args);if(s===0x318)return createNativePetRelativePoint(world).relativePoint(a,...args);if(s===0x744)return createNativeActionResets(a,world).resetDockingVariables();if(s===0x748)return createNativeActionResets(a,world).resetPickUpVariables();if(s===0x33c)return createNativeSpriteHolderQuery(world).invoke(a,t,s,...args);if(s===0x350)return createNativePetStartupWorldReferences(world).shelfHere();if(s===0x354)return createNativePetCasePosition(world).test(a,...args);if(s===0x72c)return createNativePetLocomotionVirtuals(world).invoke(a,t,s,...args);}if(s===0x38)return createNativeAlpoDrawPoint(a,world).setDrawPoint(...args);return fallback.ownerVirtual(a,t,s,...args);}
 function manager(a,m,t,s,...args){if(world.invokeNativePickUpPlanManagerVirtual!==undefined)return call('invokeNativePickUpPlanManagerVirtual',a,m,t,s,...args);return fallback.managerVirtual(a,m,t,s,...args);}
 function execute(input,plan){const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pickup plan requires shared actor.');const bytes=call('getNativePickUpPlanStackBytes',32);if(!(bytes instanceof Uint8Array)||bytes.length!==32)throw Error('Native pickup plan requires32-byte automatic storage.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),s=actor.execution,state=plan.field34,id=plan.field4;let retained=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const object=s.field3d50;return manager(actor,object,object.field0,slot,...args);};
  const boolWord=x=>((x&0xffffff00)|(x!==0?1:0))|0;
  function temp(target){for(const n of[16,20,24,28])views.pointers.add(n);retained=constructNativeSpriteReference(views.record(16,16));links.assign(retained,target);return retained;}
  function retire(){const r=retained;retained=null;const next=r.field4;if(next!==r){next.field8=r.field8;r.field8.field4=r.field4;}}
  function complete(){const goal=m(0xc),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);m(0x54);}
  function bindContainer(reference,target){if(reference.fieldc!==target){const next=reference.field4;if(next!==reference){next.field8=reference.field8;reference.field8.field4=reference.field4;reference.field8=reference;reference.field4=reference;}reference.fieldc=target;if(!nil(target))links.link(reference,target);}}
  function clearSpecialTarget(){if(plan.field2c===1){const target=plan.field14;if(low(owner(target,target.execution.field0,0xc)))plan.field2c=0;}if(plan.field2c===1){const goal=m(0xc);if(plan.field14===goal.field14){const vacant=empty(),next=m(0xc);if(vacant!==next.field14)links.assign(next.field8,vacant);}links.assign(plan.field8,empty());}else plan.field4c=0;}
  function pickup(alternate){v(0x748);s.field3cbc=plan.field28;temp(plan.field14);clearSpecialTarget();if(!alternate){const flag=boolWord(plan.field2c),target=retained.fieldc,table=s.field0;owner(actor,table,0x6d0,target,76,0,flag);}else{const type=v(0x18c,1);if(type===1){const flag=boolWord(plan.field2c),frame=s.field302c,table=s.field0,target=retained.fieldc,code=low(owner(actor,table,0x8d8,frame))?91:90;owner(actor,table,0x6d0,target,code,0,flag);}else{const flag=(type&0xffffff00)|(plan.field2c!==0?1:0),target=retained.fieldc,table=s.field0;owner(actor,table,0x6d0,target,90,0,flag);}}retire();}
  function finish(){if(id!==plan.field4)return;let phase=plan.field38;if(phase%4===1&&!nil(plan.field14)){const holder=v(0x33c,plan.field14);if(holder===actor){phase=plan.field38;if(phase<16&&phase>=24){complete();return;}}else if(low(v(0x358,plan.field14))||!nil(holder)&&low(v(0x39c))){m(0x58);return;}}phase=plan.field38%4;if(phase===2){plan.field34=5;m(0x50,plan);}else if(phase===3)m(0x58);}
  function body(){if(state===0){plan.field34=1;plan.flag6c=0;}
   switch(plan.field38){
    case 0:{const target=plan.field14;if(target===empty()){m(0x58);return;}if(!nil(target.execution.field367c)){if(v(0x18c,1)!==1||v(0x72c,actor,8)<12){m(0x58);return;}bindContainer(plan.fieldc0,plan.field14.execution.field367c);if(low(plan.fieldcc.flag28)){m(0x68,plan,36);return;}}
     if(low(v(0x36c,plan.field14))){const frame=s.field3310;if(frame===v(0xe8,3)){m(0x68,plan,28);return;}}if(low(v(0x36c,plan.field14))){const frame=s.field3310;if(frame===v(0xe8,20)){m(0x68,plan,20);return;}}
     v(0x3a0,-1,666);v(0x740);const random=call('nextRandom');if(!Number.isInteger(random)||random<0||random>32767)throw Error('Native pickup plan requires CRT rand.');const table=s.field0;s.flag3d70=Number((random>>2)%100<10);if(low(owner(actor,table,0x310)))s.field3d80=0;if(plan.field2c===0)s.field3d84=1;const fresh=s.field0;s.field3da4=1;if(!low(owner(actor,fresh,0x39c))&&!nil(v(0x33c,plan.field14)))s.field3d68=32;if(low(plan.flag6c)&&low(v(0x350))){const first=Number(v(0x354,plan.field14,1))&255,second=Number(v(0x354,actor,1))&255;if(first!==second)s.flag3d74=1;}const last=s.field0;s.field3d6c=2;owner(actor,last,0x6b8,plan.field14);break;}
    case 1:if(s.flag3d88===1&&v(0x324,plan.field14)===0){m(0x68,plan,4);return;}break;
    case 2:if(!low(v(0x39c))&&!nil(v(0x33c,plan.field14))&&v(0x33c,plan.field14)!==actor){plan.field58=0;m(0x68,plan,24);return;}if(v(0x324,plan.field14)>5){const object=s.field3d50,table=object.field0,flag=low(v(0x398));const live=s.field3d50;manager(actor,live,table,0x68,plan,flag?16:8);}else m(0x68,plan,8);return;
    case 4:plan.field4c=0;v(0x744);{const table=s.field0;s.flag3c74=1;owner(actor,table,0x64c,plan.field14);}break;
    case 6:m(0x68,plan,28);return;
    case 7:m(0x68,plan,0);return;
    case 8:plan.field4c=0;v(0x744);{const table=s.field0;s.field3c6c=74;owner(actor,table,0x654,plan.field14,-1);}break;
    case 11:case 19:plan.flag6c=1;m(0x68,plan,0);return;
    case 12:if(plan.field14===empty()){m(0x58);return;}pickup(false);break;
    case 14:case 22:m(0x68,plan,28);return;
    case 16:plan.field4c=0;v(0x744);v(0x6e8,plan.field14);break;
    case 20:pickup(true);break;
    case 24:{const second=plan.field24,first=plan.field14,table=s.field0;owner(actor,table,0x6e0,610,0,first,second,1);break;}
    case 25:if(!nil(v(0x33c,plan.field14))&&v(0x314,plan.field14)<=((s.field3e04<<1)|0)){plan.field58=(plan.field58+1)|0;const limit=v(0x410,2,8,2);if(plan.field58>Math.imul(limit,20)){v(0x84,0,5);m(0x58);return;}}else{v(0x84,0,5);m(0x68,plan,0);return;}break;
    case 26:m(0x68,plan,24);return;
    case 28:case 48:complete();return;
    case 36:{plan.field4c=0;v(0x318,views.record(0,8),plan.field14);const point=views.record(0,8),x=(point.field0-25)|0,area=world.global66a820;point.field0=x;const areaTable=area.field0,y=((world.invokeNativePickUpPlanAreaVirtual===undefined?createNativePetRestoredAdmission(world).floor(area,areaTable,point):call('invokeNativePickUpPlanAreaVirtual',area,areaTable,0xbc,point))+5)|0,utility=s.field4aec;point.field4=y;const horizontal=point.field0,utilityTable=utility.execution.field0;owner(utility,utilityTable,0x38,views.record(8,8),horizontal,y);v(0x740);s.field3d60=100;s.field3d64=-100;links.assign(s.field3dd8,plan.field14);const table=s.field0,target=s.field4aec;owner(actor,table,0x6b8,target);break;}
    case 40:plan.field4c=0;v(0x744);{const value=v(0xe8,6),table=s.field0;s.field3cb0=value;s.field3c80=128;owner(actor,table,0x654,s.field4aec,-1);}break;
    case 43:{const counter=plan.field40,object=s.field3d50;manager(actor,object,object.field0,counter>10?0x58:0x68,...(counter>10?[]:[plan,40]));return;}
    case 44:plan.field4c=0;{const target=plan.field14,table=s.field0;owner(actor,table,0x6b0,plan.fieldc0,target);}break;
   }finish();
  }
  try{body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute,ownerVirtual:owner,managerVirtual:manager};
}
