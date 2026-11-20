import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStateBounceDock} from './native-pet-state-bounce-dock.js';
import {createNativePetStateLedgeEntry} from './native-pet-state-ledge-entry.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeReferenceLink} from './native-reference-link.js';
// State47/table5bf304 complete5224a0..5227cf; point helper4b7650..4b7775.
export function createNativePetStateLedgeJump(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native ledge-jump state requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native ledge-jump state requires synchronous ${n}.`);return r;};
 const fallback=createNativePetStateBounceDock(world);
 function child(actor,table,slot,...args){if(world.invokeNativeLedgeJumpVirtual!==undefined)return call('invokeNativeLedgeJumpVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x3d4)return alignmentPoint(actor,...args);if(slot===0x348)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);if(slot===0x8c0||slot===0x8c4)return createNativePetStateLedgeEntry(world).invoke(actor,table,slot,...args);if(slot===0x18c||slot===0x8dc)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);}return fallback.invoke(actor,table,slot,...args);}
 function alignmentPoint(actor,ball,outBall,target,outTarget,outFacing,outDelta){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,v=(slot,...args)=>child(actor,s.field0,slot,...args);try{const held=low(v(0x348,target)),angle=v(0x374,actor);outFacing.field0=held?(angle>=64&&angle<=96?2:angle>96||angle<=-96?1:angle<=-64?0:3):(angle>=-96&&angle<=-32?2:angle>=-31&&angle<=32?1:angle>=33&&angle<=96?0:3);const point=v(0xf8,views.record(8,8),ball);outBall.field0=point.field0;outBall.field4=point.field4;const relative=views.record(0,8);v(0x318,relative,target);const x=relative.field0,y=relative.field4;outTarget.field0=x;outTarget.field4=y;outDelta.field0=(x-outBall.field0)|0;outDelta.field4=(outTarget.field4-outBall.field4)|0;heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function* executeTask(input,enter,exit){const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native ledge-jump state requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(88)),views=createNativeHeapRecordViews(heap,raw),targetPoint=views.record(0,8),ballPoint=views.record(8,8),rect=views.record(48,16),status=views.record(80,4);heap.writePointer(raw,80,input);views.record(84,4).field0=Number(enter)|0;const v=(slot,...args)=>child(actor,s.field0,slot,...args),links=createNativeReferenceLink(world);let active=null;
  try{
   if(low(enter)){const ball=v(0xe8,7);v(0x3d4,ball,views.record(24,8),s.field4aec,targetPoint,views.record(84,4),views.record(16,8));const ledge=s.field4968,narrow=((ledge.field14-ledge.fieldc)|0)<50,cat=v(0x18c,1)===0;
    if(cat)v(0x8c0,934);const y=targetPoint.field4,x=targetPoint.field0,table=s.field0,angle=s.field3ccc;child(actor,table,0x90,0x40000007,0,angle,0x40000004,ball,x,y,0x40000063);if(cat)v(0x8c0,narrow?1417:286);else v(0x8c4,1595);v(0x8dc,2,1);createNativeAlpoPhysicsArea(world).assign(s.field4bb0,s.field4968);s.field4b70=targetPoint.field0;const last=targetPoint.field4;s.flag4b6c=0;s.field4b74=last;
   }
   if(!low(exit)&&!low(v(0x4a0,status))){
    if(s.field3068&1){if(low(v(0x350))){for(const n of[32,36,40,44])views.pointers.add(n);const r=views.record(32,16);createNativePetStartupWorldReferences(world).caseReference(r);active=r;const target=r.fieldc;links.assign(s.field3b7c,target);s.field3b8c=nil(target)?-1:0;active=null;links.destroy(r,0);s.flag3b78=1;}
     const captured=s.field0,ball=child(actor,captured,0xe8,7);child(actor,captured,0xf8,ballPoint,ball);v(0x328,rect,actor);const dx=(s.field4b70-ballPoint.field0)|0,left=(rect.field0+dx)|0,dy=(s.field4b74-ballPoint.field4)|0,right=(rect.field8+dx)|0;rect.field0=left;rect.fieldc=(rect.fieldc+dy)|0;rect.field4=(rect.field4+dy)|0;rect.field8=right;v(0x2c,rect);
    }
    if(status.field0&1){const m=s.field3d50,t=m.field0;if(world.invokeNativeLedgeJumpManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeLedgeJumpManagerVirtual',actor,m,t,0x5c,3));else if(t?.address===0x5bf1ec){m.field14[0].field74=3;if(m.field0?.address===0x5bf1ec)yield* createNativePettingCleanup(actor,world).updateGoalsTask(m);else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x14));}else yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x5c,3));}
   }
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,alignmentPoint,invoke:child};
}
