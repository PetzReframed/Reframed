import {projectWideRoomPopupPoint} from './native-wide-room-input.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePaintActorView} from './native-paint-lifecycle.js';
import {createNativeFilmstripColorRemap} from './native-filmstrip-color-remap.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToyUse} from './native-toy-use.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetStartupWorldReferences,castNativePetUpdateAttachment} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeApplicationNotice} from './native-application-notice.js';
import {createNativePaintContact} from './native-paint-contact.js';
// Sprite_PCan49e1f0 family. Kept out of the factory until all actor methods
// and their actual input/resource acceptance are complete.
export function createNativePaintCan(world,virtual){
 const fail=n=>{throw Error('Native Paint Can requires '+n+'.');},nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...args);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 const v=(a,slot,...args)=>{if(typeof virtual!=='function')fail('actual virtual dispatch');return virtual(a,a.execution.field0,slot,...args);};
 function frame(a,n,body){nativePaintActorView(a,'can');const h=nativeRuntimeMemoryFor(a),bytes=call('getNativePaintCanStackBytes',a,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function setColor(a,color){return frame(a,28,(h,raw,views)=>{
  for(const o of[0,12,16,20])views.pointers.add(o);const vector=views.record(0,12),predicate=views.record(12,16),output=createNativeWorldFrameOutput(world),adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=o[k];return typeof x==='function'?x.bind(world):x;}}),s=a.execution;let stage=-1;
  vector.field0=null;vector.field4=0;vector.field8=0;
  try{vector.field0=call('allocateNativePetConstruction',0);stage=0;const first=s.field3c24;s.field3c7c=color|0;const destination=(Math.imul(color,10)+10)|0,remap=createNativeFilmstripColorRemap(world);remap.remap(first,80,destination,10);remap.remap(s.field3c60,80,destination,10);
   if(s.flag3438){output.constructPredicate(predicate,0);stage=1;const found=use('enumerateNativePaintCanChildren',(host,vec,p)=>createNativeSceneCandidateQuery(adapter).enumerate(host,vec,p,0),s.field3430,vector,predicate);stage=2;output.destroyPredicate(predicate);stage=0;
    if(found)for(let i=0;i<vector.field4;i++){const child=h.readPointer(vector.field0,i*4);if(v(child,0x18c,2)===19){const current=h.readPointer(vector.field0,i*4),value=s.field3c7c;v(current,0x2ec,value);}}
   }
   v(a,0x4c,1);const allocation=vector.field0,result=s.field3c7c;stage=-1;if(!nil(allocation))call('freeNativePetConstruction',allocation);return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 function clicked(a){return frame(a,76,(h,raw,views)=>{
  h.writePointer(raw,0,a); //405ce0 is the original bare RET.
  const owner=call('getShlGlobals'),old=owner.field75c;if(!nil(old))call('destroyMenu',old);const menu=call('createPopupMenu');owner.field75c=menu;
  const row=h.bytes(raw,32,44),d=new DataView(row.buffer,row.byteOffset,row.length);row.fill(0);const insert=world.insertMenuItemA;if(typeof insert!=='function')fail('insertMenuItemA');
  for(let i=0;i<14;i++){for(const[o,n]of[[0,44],[4,0x13],[8,0x100],[12,0],[16,100+i],[20,0],[24,0],[28,0],[32,0],[36,0],[40,0]])d.setUint32(o,n,true);insert.call(world,menu,i,1,row);}
  const actor=h.readPointer(raw,0),point=views.record(4,8);point.field0=(v(actor,0x28).field8-3)|0;const bottomRect=v(actor,0x28),topRect=v(actor,0x28),bottom=bottomRect.fieldc,top=topRect.field4;point.field4=Math.trunc(((bottom+top)|0)/2);
  call('clientToScreen',call('getShlGlobals').field540,projectWideRoomPopupPoint(world,actor,h.bytes(raw,4,8)));const x=point.field0,y=point.field4;views.record(12,4).field0=9;const position=call('getShlGlobals');position.field504=x;position.field508=y;call('getShlGlobals').flag50c=0;call('getShlGlobals').field510=actor;h.writePointer(raw,16,call('getShlGlobals').field75c);
  return use('queueNativeAreaNotice',(app,r)=>createNativeApplicationNotice(world).queue(app,r),world.global6587e0,h.bytes(raw,12,20));
 });}
 function initializeHost(a){return createNativeHostInitialization(a,world).init(a.execution.field3430,2,0,0);}
 function fill(a,_mode,restoring){if(restoring&255)return;const child=v(a,0x2f8);if(nil(child))return;v(child,0x2d8,1,0);const host=a.execution.field3430;return virtual(host,host.field0,0x14,child,0);}
 function moveInside(a,child,from){return frame(a,8,(_h,_raw,views)=>{const s=a.execution,right=s.field3c70,left=s.field3c68,x=Math.trunc(((right+left)|0)/2),top=s.field3c6c,bottom=s.field3c74,y=Math.trunc(((bottom+top)|0)/2);v(child,0x38,views.record(0,8),x,y);const mouth=createNativeHeapRecordViews(nativeRuntimeMemoryFor(a),a).record(0x3c68,16);v(child,0x22c,mouth);if(!nil(from))v(a,0x2a8,5,-1);return use('moveNativePaintCanChild',(actor,item)=>{createNativeSceneMembership(world).moveToArea(world.global66a810,item,actor.execution.field3430,-1);return 1;},a,child,from);});}
 function fixRects(a,force){return frame(a,28,(h,raw,views)=>{
  for(const o of[0,4,8,12,16])views.pointers.add(o);const vector=views.record(16,12),reference=views.record(0,16),s=a.execution,output=createNativeWorldFrameOutput(world),adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=o[k];return typeof x==='function'?x.bind(world):x;}});let stage=-1;
  vector.field0=null;vector.field4=0;vector.field8=0;
  try{vector.field0=call('allocateNativePetConstruction',0);stage=0;const host=s.field3b64,parent=nil(host)?null:use('castNativePaintParent',(owner,p)=>call('castNativeHost',owner,p,'AlpoSprite'),a,host);
   const result=use('getNativePaintCaseReference',out=>createNativePetStartupWorldReferences(world).caseReference(out),reference),caseActor=result.fieldc,previous=reference.field8,inCase=parent===caseActor;reference.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;if(previous!==reference)createNativeReferenceLink(world).detach(reference);
   const rect=v(a,0x28),mouth=createNativeHeapRecordViews(h,a).record(0x3c68,16);mouth.field0=rect.field0;mouth.field8=rect.field8;mouth.field4=rect.field4;mouth.fieldc=rect.fieldc;s.field3c74=(s.field3c6c+(inCase?15:30))|0;
   output.constructPredicate(reference,0);stage=1;use('enumerateNativePaintCanChildren',(owner,vec,p)=>createNativeSceneCandidateQuery(adapter).enumerate(owner,vec,p,0),s.field3430,vector,reference);stage=0;output.destroyPredicate(reference);
   if((Number(v(a,0x238))&255)||(Number(force)&255)){v(a,0x23c,0);views.pointers.delete(0);views.pointers.delete(4);const point=views.record(0,8);for(let i=0;i<vector.field4;i++){const top=mouth.field4,bottom=mouth.fieldc,y=Math.trunc(((top+bottom)|0)/2),right=mouth.field8,left=mouth.field0,x=Math.trunc(((left+right)|0)/2),child=h.readPointer(vector.field0,i*4);v(child,0x38,point,x,y);}}
   for(let i=0;i<vector.field4;i++){v(h.readPointer(vector.field0,i*4),0x22c,mouth);const array=vector.field0,table=s.field0,child=h.readPointer(array,i*4),rect=v(child,0x28);virtual(a,table,0x48,rect,0);const liveArray=vector.field0,liveTable=s.field0,liveChild=h.readPointer(liveArray,i*4),dirty=createNativeHeapRecordViews(h,liveChild).record(0x160,0x34);virtual(a,liveTable,0x44,dirty,0);}
   const allocation=vector.field0;stage=-1;if(!nil(allocation))call('freeNativePetConstruction',allocation);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)output.destroyPredicate(reference);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 function hostCount(a){return frame(a,16,(_h,_raw,views)=>{for(const o of[0,4,8])views.pointers.add(o);const predicate=views.record(0,16),output=createNativeWorldFrameOutput(world),adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=o[k];return typeof x==='function'?x.bind(world):x;}});output.constructPredicate(predicate,0);let owned=true;try{const n=use('countNativePaintCanChildren',(host,p)=>createNativeSceneCandidateQuery(adapter).count(host,p,0),a.execution.field3430,predicate);owned=false;output.destroyPredicate(predicate);return n;}catch(e){if(owned&&Number.isInteger(e?.nativeCode))output.destroyPredicate(predicate);throw e;}});}
 const moreRoom=a=>hostCount(a)===0?1:0;
 function grabbed(a){const name=hostCount(a)?'GrabbedB':'GrabbedA';return createNativeToyPickup(world,virtual).pickup(a,name);}
 function dropped(a){const resting=hostCount(a)?'RestingB':'RestingA',drop=hostCount(a)?'DroppedB':'DroppedA';return createNativeToyPickup(world,virtual).release(a,drop,resting);}
 function removed(a,host){const resting=hostCount(a)?'RestingB':'RestingA',grabbed=hostCount(a)?'GrabbedB':'GrabbedA';return createNativeToySceneMembership(world).removed(a,host,grabbed,resting);}
 function used(a,target){if(a.execution.field3c78===0)v(a,0x2f4);return createNativeToyUse(world,virtual).use(a,target);}
 function childAdded(a,child,base){createNativeFilmstripPlayback(world).selectNamed(a.execution.field3c24,'RestingB');v(a,0x1f8);if(typeof base!=='function')fail('actual inherited child notification');return base(a.execution.field3430,child);}
 function childRemoved(a,child,base){createNativeFilmstripPlayback(world).selectNamed(a.execution.field3c24,'RestingA');v(a,0x1f8);v(a,0x2a8,3,-1);if(typeof base!=='function')fail('actual inherited child notification');return base(a.execution.field3430,child);}
 function away(a,index,rect,point){const name=hostCount(a)?'AwayA':'AwayB',table=a.execution.field0,film=a.execution.field3c60,first=createNativeFilmstripFrames(world).find(film,name);return virtual(a,table,0x2d0,(first+index)|0,rect,point);}
 function dropTest(a,target){return frame(a,8,(_h,_raw,views)=>{const s=a.execution,inside=p=>{const x=p.field0;if(x<s.field3c68||x>=s.field3c70)return false;const y=p.field4;return y>=s.field3c6c&&y<s.field3c74;};if(!inside(v(target,0x34,views.record(0,8)))){const shell=call('getShlGlobals');if(!inside({get field0(){return shell.field2f8;},get field4(){return shell.field2fc;}}))return 0;}if((Number(v(target,0x150))&255)&&(Number(v(a,0x1a8))&255))return 2;const host=s.field3b64;return !nil(host)&&!nil(use('castNativePaintArea',(owner,h)=>castNativePetUpdateAttachment(owner,h,world),a,host))?1:0;});}
 function* runUpdateTask(a,base){nativePaintActorView(a,'can');const h=nativeRuntimeMemoryFor(a),bytes=call('getNativePaintCanStackBytes',a,8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)fail('eight automatic bytes');const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw);try{if(typeof base!=='function')fail('actual inherited Alpo update');yield* resolveNativeTaskResultTask(base(a));const s=a.execution,n=(s.field3c78-1)|0;views.record(0,4).field0=0;views.record(4,4).field0=n;s.field3c78=n<0?views.record(0,4).field0:views.record(4,4).field0;v(a,0x1f8);h.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 const runUpdate=(a,base)=>runNativeSynchronousTask(runUpdateTask(a,base));
 return{setColor,clicked,initializeHost,fill,moveInside,hostCount,moreRoom,grabbed,dropped,removed,used,childAdded,childRemoved,away,fixRects,dropTest,runUpdateTask,runUpdate,paint:a=>createNativePaintContact(world,virtual).paint(a,'can')};
}
