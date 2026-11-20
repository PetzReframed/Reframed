import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_CASE_REFERENCE_TABLE} from './native-reference-link.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetLocomotionCase} from './native-pet-locomotion-case.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeCasePhases} from './native-case-phases.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativePetCaseOpen} from './native-pet-case-open.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

// Pet+950,580560..5808b2: kick the Case, then possibly dislodge one queried
// child. Four native exception states own one reference or an owning vector.
export function createNativePetCaseKick(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,links=createNativeReferenceLink(world),references=createNativePetStartupWorldReferences(world);
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native Case kick requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native Case kick requires synchronous ${n}.`);return r;};
 function invoke(a,t,slot,...args){if(world.invokeNativePetCaseKickVirtual!==undefined)return call('invokeNativePetCaseKickVirtual',a,t,slot,...args);if(slot===0x84)return createNativePlanPickUpSprite(world).ownerVirtualTask(a,t,slot,...args);if(slot===0xbc)return createNativeStoredActions(a,world).suppressNextAutoTransition();if(slot===0x350)return references.shelfHere();if(slot===0x374||slot===0x2b8)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x34c)return createNativePetCaseOpen(world).invoke(a,t,slot,...args);if(slot===0x384)return createNativePetSocialObjects(world).query(a,...args);if(isNativeCaseTable(t)&&[0x298,0x2a4].includes(slot))return createNativeCasePhases(world).root(a,t,slot,...args);return createNativePetLocomotionCase(world).invoke(a,t,slot,...args);}
 function* executeTask(actor){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetCaseKickStackBytes',84);if(!(bytes instanceof Uint8Array)||bytes.length!==84)throw Error('Native Case kick requires84 automatic bytes.');const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw);for(const o of[20,32,36,40,44])views.pointers.add(o);const vector=views.record(20,12),reference=views.record(32,16),point=views.record(12,8);views.record(48,20);let active=null,owned=false;
  const task=(a,t,slot,...args)=>resolveNativeTaskResultTask(invoke(a,t,slot,...args)),v=(slot,...args)=>runNativeSynchronousTask(task(actor,actor.execution.field0,slot,...args)),sample=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Case kick requires CRT rand.');return n>>2;},range=(lo,hi)=>lo>=hi?lo:(lo+sample()%((hi-lo+1)|0))|0;
  function ref(){const r=references.caseReference(reference);active=r;return r;}
  function retire(){const r=active;active=null;r.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(r.field4!==r)links.detach(r);}
  function row(pointer,index){const raw=h.owner(pointer),offset=h.bytes(pointer).byteOffset-h.bytes(raw).byteOffset+index*16,v=createNativeHeapRecordViews(h,raw);for(const o of[0,4,8,12])v.pointers.add(offset+o);const projected=v.record(offset,16),reference=h.resolvePointer(h.token(projected));if(reference!==projected)for(const n of[0,4,8,12])Object.defineProperty(reference,`field${n.toString(16)}`,{configurable:true,get:()=>h.readPointer(raw,offset+n),set:value=>h.writePointer(raw,offset+n,value)});return reference;}
  const target=i=>row(vector.field0,i).fieldc;
  function clear(unwind=false){owned=false;const count=vector.field4,pointer=vector.field0;for(let i=0;i<(count>>>0);i++){const r=row(pointer,i),t=r.field0;if(t===NATIVE_SPRITE_REFERENCE_LINK_VTABLE||t===NATIVE_CASE_REFERENCE_TABLE)links.destroy(r,0);else call('invokeNativeCaseKickReferenceVirtual',r,t,8,0);}if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);if(unwind)vector.field0=null;}}
  try{if(!low(v(0x350))){h.releaseStackStorage(raw);return;}yield* task(actor,actor.execution.field0,0x84,2,5);v(0xbc);const angle=v(0x374,actor);if(angle>0&&angle<75)createNativeFudgerControls(actor,world).setAimTarget(0x1e0,range(90,100));else if(angle<0&&angle> -75)createNativeFudgerControls(actor,world).setAimTarget(0x1e0,range(-100,-90));
   point.field4=0;point.field0=0;createNativePetLocomotionCase(world).translate(point,v(0x374,actor),25);let r=ref(),a=r.fieldc,y=point.field4,x=point.field0,t=a.execution.field0;yield* task(a,t,0x298,views.record(48,16),x,y);retire();r=ref();a=r.fieldc;t=a.execution.field0;const sound=sample()%7+5;yield* task(a,t,0x2a4,views.record(48,20),sound,0,100,0,0);retire();
   vector.field0=null;vector.field4=0;vector.field8=0;const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Case kick allocation failed.'),{nativeCode:e.code});}h.bytes(allocation).fill(0);vector.field0=allocation;owned=true;const count=v(0x384,1,0,vector,1,0);bytes[3]=0;
   for(let i=0;i<count&&!bytes[3];i++){if(nil(target(i))||!low(v(0x2b8,90)))continue;const host=target(i).execution.field3b64,furniture=nil(host)?null:world.castNativeCaseKickFurniture===undefined?call('castNativeHost',actor,host,'AlpoSprite'):call('castNativeCaseKickFurniture',host,0,0x63bf30,0x63bfb0,0);r=ref();const eligible=furniture===r.fieldc&&!low(v(0x34c));retire();if(!eligible)continue;
    if(world.addNativeCaseKickToCurrent===undefined)createNativeSceneMembership(world).addToCurrent(world.global66a810,target(i),-1);else call('addNativeCaseKickToCurrent',world.global66a810,target(i),-1);
    const component=()=>{const positive=range(35,50),negative=range(-50,-35);return sample()%2===0?negative:positive;},dx=component(),dy=component(),child=target(i),root=child.execution.field0;yield* task(child,root,0x298,views.record(68,16),dx,dy);const live=target(i);yield* task(live,live.execution.field0,0x274,actor);bytes[3]=1;
   }clear();h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(active)links.destroy(active,0);if(owned)clear(true);h.releaseStackStorage(raw);}throw e;}
 }
 return{executeTask,execute:(...a)=>runNativeSynchronousTask(executeTask(...a)),invoke};
}
