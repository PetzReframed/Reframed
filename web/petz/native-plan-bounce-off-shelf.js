import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePlanSocialApproach} from './native-plan-social-approach.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';

// Plan8 bounceOffShelf5543d0..554a52, table5beba8; phases56..64 via554a54.
// Case temporaries (4e0950) retire as base links (5a76ac, unlink if linked).
// Phase60 moves a Case-held sprite out only during Goal46 with a closed Case.
// Its Case sound returns a DxSHandle into 20 bytes of this frame (5546c5 lea edx,[esp+0xc8] under five pushed arguments).
export function createNativePlanBounceOffShelf(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native bounceOffShelf plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native bounceOffShelf plan requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,fallback=createNativePlanSocialApproach(world),manager=createNativePlanGoToSprite(world);
 // Pet+2e8 535500 and +3bc 4b7510 (state virtuals), +34c 4b58b0, +384 4b6530, +bc 480a60 (flag3015).
 function* ownerTask(a,t,slot,...args){
  if(world.invokeNativeBounceOffShelfVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBounceOffShelfVirtual',a,t,slot,...args));
  if(known(t)){
   if(slot===0x2e8||slot===0x3bc)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);
   if(slot===0x34c)return createNativePetSocialAwareness(world).invoke(a,t,slot,...args);
   if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);
   if(slot===0xbc)return createNativeStoredActions(a,world).suppressNextAutoTransition();
  }
  return yield* fallback.ownerVirtualTask(a,t,slot,...args);
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* managerTask(a,slot,...args){const m=a.execution.field3d50;return world.invokeNativeBounceOffShelfManagerVirtual===undefined?yield* manager.managerVirtualTask(a,m,m.field0,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativeBounceOffShelfManagerVirtual',a,m,m.field0,slot,...args));}
 // Case, Family Room, starter and ball toys and Pets receive their own recovered virtuals.
 function sprite(target,slot,...args){
  const table=target.execution.field0;
  if(world.invokeNativeBounceOffShelfSpriteVirtual!==undefined)return call('invokeNativeBounceOffShelfSpriteVirtual',target,table,slot,...args);
  if(table===NATIVE_CASE_TABLES.root)return createNativeCasePhases(world).root(target,table,slot,...args);
  if((nativeFamilyRoomToyKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativeEnchantedBoxTable(table))&&(slot===0x298||slot===0x274))return createNativeToyUpdateVirtuals(world)(target,table,slot,...args);
  if(known(table))return owner(target,table,slot,...args);
  return call('invokeUnknownNativeBounceOffShelfSpriteVirtual',target,table,slot,...args);
 }
 function* executeTask(input,plan){
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1);
  const s=actor.execution,links=createNativeReferenceLink(world),refs=createNativePetStartupWorldReferences(world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,slot,...args);
  const sample=()=>call('nextRandom')>>2,random=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((sample()%((span+1)|0))+lo)|0;},either=(a,b)=>(sample()%2)!==0?b:a;
  const empty=()=>('global66acf8'in world)?world.global66acf8:call('getNativeNullSprite');
  let temporary=null,vector=null,handle=null;
  const retire=()=>{const r=temporary;temporary=null;links.destroy(r,0);};
  const frame=()=>{const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native bounceOffShelf plan requires shared actor.');return heap;},releaseHandle=()=>{const raw=handle;handle=null;nativeRuntimeMemoryFor(raw).releaseStackStorage(raw);};
  function retireVector(){const pointer=vector.field0,count=vector.field4;vector=null;for(let i=0;i<(count>>>0);i++){const ref=at(pointer,i);if(ref.field0===NATIVE_SPRITE_REFERENCE_LINK_VTABLE||ref.field0?.address===0x5b1524)links.destroy(ref,0);else call('invokeNativeBounceOffShelfReferenceVirtual',ref,ref.field0,8,0);}if(!nil(pointer))call('freeNativePetConstruction',pointer);}
  function at(pointer,i){const h=nativeRuntimeMemoryFor(pointer),base=h.bytes(pointer).byteOffset-h.bytes(h.owner(pointer)).byteOffset+i*16,views=createNativeHeapRecordViews(h,h.owner(pointer));for(const n of[0,4,8,12])views.pointers.add(base+n);return views.record(base,16);}
  function* tail(){if(plan.field4!==8)return;const phase=plan.field38%4;if(phase===2){plan.field34=5;yield* m(0x50,plan);}else if(phase===3)yield* m(0x58);}
  function shelfHit(){
   const raw=call('allocateNativePetConstruction',1);if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native bounceOffShelf vector allocation failure.'),{nativeCode:e.code});}
   nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);vector={field0:raw,field4:0,field8:0};
   const count=v(0x384,1,0,vector,1,0);
   for(let i=0,found=false;i<count&&!found;i++){
    if(nil(at(vector.field0,i).fieldc)||sample()%100>=90)continue;
    const host=at(vector.field0,i).fieldc.execution.field3b64,holder=nil(host)?null:call('castNativeHost',actor,host,'AlpoSprite');
    temporary=refs.caseReference();const inCase=holder===temporary.fieldc&&!low(v(0x34c));retire();
    if(!inCase)continue;
    const moved=at(vector.field0,i).fieldc;if(world.addNativeBounceOffShelfToCurrent4cdec0===undefined)createNativeSceneMembership(world).addToCurrent(world.global66a810,moved,-1);else call('addNativeBounceOffShelfToCurrent4cdec0',world.global66a810,moved,-1);
    const firstHigh=random(35,50),firstLow=random(-50,-35),x=either(firstLow,firstHigh),secondHigh=random(35,50),secondLow=random(-50,-35),y=either(secondLow,secondHigh);
    sprite(at(vector.field0,i).fieldc,0x298,{},x,y);sprite(at(vector.field0,i).fieldc,0x274,actor);found=true;
   }
   retireVector();
  }
  function* body(){
   if(plan.field34===0){plan.field34=1;plan.flag6c=Number(v(0x2e8,6)>50);yield* m(0x68,plan,56);return;}
   switch(plan.field38){
    case 56:{
     if(!low(v(0x350))){yield* m(0x58);return;}
     v(0x740);s.flag3d71=0;s.field3d78=-1;s.flag3d72=1;s.field3d80=v(0x18c,1)===1?46:57;
     temporary=refs.caseReference();(yield* vTask(0x6b8,temporary.fieldc));retire();v(0x3bc);break;
    }
    case 57:{
     temporary=refs.caseReference();const rect=sprite(temporary.fieldc,0x28),left=(rect.field0+20)|0,top=(rect.field4+20)|0,right=(rect.field8-20)|0,bottom=(rect.fieldc-20)|0;retire();
     const point=v(0xf8,{},v(0xe8,10));
     if(point.field0>=left&&point.field0<right&&point.field4>=top&&point.field4<bottom){let angle=v(0x374,actor);if(angle<0)angle=(-angle)|0;if(angle>75){yield* m(0x68,plan,60);return;}}
     if(plan.field40>5){yield* m(0x58);return;}
     break;
    }
    case 60:{
     const point={field0:0,field4:0};createNativePetLocomotionCase(world).translate(point,v(0x374,actor),25);
     temporary=refs.caseReference();sprite(temporary.fieldc,0x298,{},point.field0,point.field4);retire();
     temporary=refs.caseReference();const shelf=temporary.fieldc,sound=(sample()%7+5)|0;handle=frame().registerStackStorage(new Uint8Array(20));sprite(shelf,0x2a4,handle,sound,0,100,0,0);releaseHandle();retire();
     const goal=yield* m(0xc);
     if(goal.field4===46&&!low(v(0x34c)))shelfHit();
     v(0x84,2,5);v(0xbc);const angle=v(0x374,actor);
     if(angle>0&&angle<75)createNativeFudgerControls(actor,world).setFudgerNow(0x1e0,random(90,100));
     else if(angle<0&&angle>-75)createNativeFudgerControls(actor,world).setFudgerNow(0x1e0,random(-100,-90));
     (yield* vTask(0x6e0,0x3e,0,plan.field14,plan.field24,1));break;
    }
    case 62:if(sample()%100<80){yield* m(0x68,plan,56);return;}break;
    case 64:{const goal=yield* m(0xc);v(0x8a8,goal.field14,empty(),1,0);yield* m(0x54);return;}
   }
   yield* tail();
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(handle)releaseHandle();if(temporary)retire();if(vector)retireVector();}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
