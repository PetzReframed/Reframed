import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {createNativeSpriteHole} from './native-sprite-hole.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetDigTarget} from './native-pet-dig-target.js';
import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {createNativePetOppositeCorner} from './native-pet-opposite-corner.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {normalizePetzAngle} from './motion.js';
import {randomSample} from './goal-selection.js';
// Plan21 dig/table5bead8. Complete557f50..558952; nineteen targets558954 and
// byte map5589a0 for phases0..36. Status0 takes Pet+3f0's buried target, else
// the sprite at a rand2 point of a random Area permission0 rectangle. Phases
// 0/20 leave the shelf through the Case's opposite corner; 1/21 board the Case
// (+3b7c) and jump to 4/24; 4..14 dig at the target; 16 picks the find up.
export function createNativePlanDig(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native dig plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native dig plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function shellField(owner,offset){
  const heap=nativeRuntimeMemoryFor(owner);
  if(heap){const raw=heap.bytes(owner,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof owner.field2ac==='object')return Number(owner.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(owner['field'+offset.toString(16)])|0;
 }
 // Area+100 is 4a5b50 (xor eax,eax; ret 4) on the base Area and Crib tables;
 // DownloadArea::MakeHoleHere 4b0740 (Family Room) stays an explicit boundary.
 function area(scene,table,slot,...args){if(world.invokeNativeDigPlanWorldVirtual!==undefined)return call('invokeNativeDigPlanWorldVirtual',scene,table,slot,...args);if(slot===0x100){if([0x5b590c,0x5b7c54].includes(table?.address)||isNativePlaypenAreaTable(table))return null;if(table===NATIVE_DOWNLOAD_AREA_TABLES.root||isNativeAdoptionAreaTable(table)||isNativeFamilyRoomAreaTable(table)||(isNativeNurseryAreaTable(table)||isNativeSceneAreaTable(table))||isNativeEditorAreaTable(table))return createNativeSpriteHole(world).makeHoleHere(scene,...args);/*Editor.env +100: thunk 1001a7da to 4b0740*/return call('invokeUnknownNativeDigPlanAreaVirtual',scene,table,slot,...args);}return createNativeAreaPermissions(world).invoke(scene,table,slot,...args);}
 function modifier(receiver,slot,...args){const captured=receiver.field0;if(world.invokeNativeDigPlanPermissionVirtual!==undefined)return call('invokeNativeDigPlanPermissionVirtual',receiver,captured,slot,...args);return createNativeAreaPermissions(world).modifier(receiver,captured,slot,...args);}
 const count=permission=>nil(permission.field2c)?permission.field4:modifier(permission.field2c,8,permission.field30);
 function rect(pointer,offset){const heap=nativeRuntimeMemoryFor(pointer);if(heap){const b=heap.bytes(pointer,offset,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));}const r=offset===0?pointer:pointer[offset>>>4];return[r.field0,r.field4,r.field8,r.fieldc].map(x=>x|0);}
 // Pet+370 4b5fd0: true only when the live +28 RECT strictly overlaps the
 // target RECT from +328 (both read after the +328 call).
 function overlaps(a,t,target){const own=createNativeFramePointVirtuals(world).invoke(a,t,0x28),other={};createNativePetSocialAwareness(world).invoke(a,t,0x328,other,target);
  return Number((other.field0|0)<(own.right|0)&&(other.field4|0)<(own.bottom|0)&&(other.field8|0)>(own.left|0)&&(other.fieldc|0)>(own.top|0));}
 // Pet+3f0 4b7f00 buried target, +380 candidate selection (cdecl through the
 // table), +548 opposite corner, +370 RECT overlap and +6c0 look.
 function route(a,t,slot,args){if(!known(t))return null;if(slot===0x370)return{value:overlaps(a,t,args[0])};if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};if(slot===0x3f0)return{value:createNativePetDigTarget(world).select(a,...args)};if(slot===0x380)return{value:createNativePetCandidateSelection(world).select(...args)};if(slot===0x548)return{value:createNativePetOppositeCorner(world).select(a,...args)};return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeDigPlanVirtual!==undefined)return call('invokeNativeDigPlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeDigPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeDigPlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return yield* resolveNativeTaskResultTask(r.value);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeDigPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeDigPlanManagerVirtual',receiver,t,slot,...args));};
  const peer=(target,slot,...args)=>owner(target,target.execution.field0,slot,...args);
  // 4e0950 Case temporaries are retired through the reference destructor.
  function withCase(work){const temporary=refs.caseReference();try{return work(temporary.fieldc);}finally{links.destroy(temporary,0);}}
  function* leaveShelf(fallback){
   if(!low(v(0x350))){yield* m(0x68,plan,fallback);return false;}
   v(0x740);const corner={};withCase(caseSprite=>v(0x548,caseSprite,corner));const y=corner.field4,x=corner.field0;yield* vTask(0x6b4,x,y);return true;
  }
  function* boardCase(next){
   const inside=withCase(caseSprite=>{if(low(v(0x370,caseSprite)))return false;const view=shell(),p=v(0x318,{},actor),x=p.field0,y=p.field4;return x>=shellField(view,0x2ac)&&x<shellField(view,0x2b4)&&y>=shellField(view,0x2b0)&&y<shellField(view,0x2b8);});
   if(!inside)return true;
   withCase(caseSprite=>{links.assign(s.field3b7c,nil(caseSprite)?null:caseSprite);s.field3b8c=nil(caseSprite)?-1:0;});
   v(0x84,0,5);yield* m(0x68,plan,next);return false;
  }
  function* approach(){
   plan.field4c=0;v(0x740);if(plan.field28===0){s.field3d84=4;s.flag3d71=0;v(0x3ac);}
   const roll=draw()%100;s.field3d68=32;s.field3d60=-96;s.field3d64=96;s.flag3d70=Number(roll<25);yield* vTask(0x6b8,plan.field24);
  }
  function* face(ball,rate,heading){
   plan.field4c=rate;v(0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);s.field3cb0=v(0xe8,ball);heading();
   yield* vTask(0x654,plan.field24,-1);if(saved!==plan.field4)return false;v(0x6c0,plan.field24);return true;
  }
  function* body(){
   if(plan.field34===0){
    plan.field34=1;
    if(nil(plan.field24)){
     const buried=v(0x3f0);links.assign(plan.field18,nil(buried)?null:buried);
     if(nil(plan.field24)){
      const scene=world.global66a820,permission=area(scene,scene.field0,0xb0,0);
      if(count(permission)===0){yield* m(0x58);return;}
      const size=count(permission),index=draw()%size;
      const [left,top,right,bottom]=nil(permission.field2c)?rect(permission.field0,Math.imul(index,16)):rect(modifier(permission.field2c,0x10,permission.field30),0);
      plan.field70=rand2(left,right);plan.field74=rand2(top,bottom);
      const found=area(scene,scene.field0,0x100,{get field0(){return plan.field70;},get field4(){return plan.field74;}});
      if(nil(found)){v(0x3a0,5,666);yield* m(0x58);return;}
      links.assign(plan.field18,found);
     }
    }
   }
   const phase=plan.field38;
   switch(phase>=0&&phase<=36?phase:-1){
    case 0:if(!(yield* leaveShelf(4)))return;break;
    case 1:if(!(yield* boardCase(4)))return;break;
    case 2:case 22:yield* m(0x58);return;
    case 4:yield* approach();break;
    case 6:plan.field54=rand2(-64,64);break;
    case 8:if(!(yield* face(25,0,()=>{s.field3c80=plan.field54;})))return;break;
    case 11:if(plan.field40>10)yield* m(0x58);else yield* m(0x68,plan,8);return;
    case 12:plan.field4c=0;{const second=plan.field24,first=plan.field14;yield* vTask(0x6e0,0x112,0,first,second,1);}break;
    case 14:if(peer(plan.field24,0x18c,8)>=100)break;if(draw()%100<10){plan.field54=rand2(-64,64);yield* m(0x68,plan,8);}else yield* m(0x68,plan,12);return;
    case 16:{
     plan.field4c=0;
     if(plan.field28===1){yield* vTask(0x678,0x114,plan.field24);break;}
     const found=v(0x380,actor,0,plan.field24,-1);if(nil(found)){yield* m(0x68,plan,0x1c);return;}
     links.assign(plan.field8,found);const second=plan.field24,first=plan.field14;yield* vTask(0x6d0,first,0x115,second,0);break;
    }
    case 18:yield* m(0x68,plan,0x1c);return;
    case 20:if(!(yield* leaveShelf(0x18)))return;break;
    case 21:if(!(yield* boardCase(0x18)))return;break;
    case 24:plan.field4c=20;v(0x740);s.field3d68=32;yield* vTask(0x6b8,plan.field24);break;
    case 28:if(!(yield* face(26,20,()=>{const heading=v(0x374,actor),offset=rand2(-64,64);s.field3c80=normalizePetzAngle((heading+offset)|0);s.field3c70=5;})))return;break;
    case 32:plan.field4c=20;{const second=plan.field24,first=plan.field14;yield* vTask(0x6e0,0x113,0,first,second,1);}break;
    case 34:if(peer(plan.field24,0x18c,8)<=0)break;yield* m(0x68,plan,0x20);return;
    case 36:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
   }
   if(saved!==plan.field4)return;
   const remainder=plan.field38%4;
   if(remainder===1&&plan.field28!==0&&plan.field38<16&&!low(v(0x36c,plan.field14))){yield* m(0x58);return;}
   if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
  }
  yield* body();
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,areaVirtual:area};
}
