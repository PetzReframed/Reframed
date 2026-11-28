import {wideRoomActorProjection,wideRoomProjectPoint,wideRoomUnprojectPoint} from './wide-room-actor-projection.js';
import {isNativeFrameActorTable} from './native-world-frame-actor-drawing.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeCaseRefusesToy,nativeCasePutsAwayLoosePart} from './native-case-host-add.js';
// Case1a4 4e20f0..4e2245; Toy210 4a8620..4a86d9 counts pet children.
// Both geometric tests are half-open and retain source reads across callbacks.
// Every built toy module imports the same EXE +34/+144/+210 exports, so the
// starter and ball classes share the Family Room toy bodies here.
export function createNativeCaseDropTarget(world,childVirtual){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case drop target requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Case drop target requires synchronous ${n}.`);return r;};
 const edge=(r,n)=>r['field'+n.toString(16)]??r[({0:'left',4:'top',8:'right',12:'bottom'})[n]],coordinate=(p,n)=>p['field'+n.toString(16)]??p[n===0?'x':'y'];
 function inside(p,r){const x=coordinate(p,0);if(x<edge(r,0)||x>=edge(r,8))return false;const y=coordinate(p,4);return y>=edge(r,4)&&y<edge(r,12);}
 function children(actor){if(!low(actor.execution.field3430.flag8))return 0;const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,4,8])views.pointers.add(n);const p=views.record(0,16);p.field0=NATIVE_PET_SCENE_PREDICATE;p.field4=p;p.field8=p;p.fieldc=0;const links=createNativeReferenceLink(world);let retiring=false;
  function destroy(){retiring=true;p.field0={address:0x5a76d0};while(p.field4!==p)links.unlink(p.field4);}
  try{const count=createNativeSceneCandidateQuery(world).count(actor.execution.field3430,p,0);destroy();heap.releaseStackStorage(raw);return Number(count!==0);}catch(error){if(Number.isInteger(error?.nativeCode)){try{if(!retiring)destroy();}finally{p.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(p);heap.releaseStackStorage(raw);}}throw error;}
 }
 function child(actor,table,slot,...args){if(childVirtual)return childVirtual(actor,table,slot,...args);if(world.invokeNativeCaseDropTargetVirtual!==undefined)return call('invokeNativeCaseDropTargetVirtual',actor,table,slot,...args);
  if(slot===0x28&&isNativeCaseTable(table))return createNativeFramePointVirtuals(world).invoke(actor,table,slot,...args);
  //+144 GetCaseable 4205b0, +210 4a8620 and +34 48d490 in every AlpoSprite class (tests/petz/test_native_held_sprite_drawing.py).
  if(isNativeFrameActorTable(table)){if(slot===0x144)return actor.execution.flag365d;if(slot===0x210)return children(actor);if(slot===0x34){const s=actor.execution,right=s.field148,left=s.field140,top=s.field144,bottom=s.field14c,p=args[0];p.field0=Math.trunc(((right+left)|0)/2)|0;p.field4=Math.trunc(((bottom+top)|0)/2)|0;return p;}}
  return call('invokeUnknownNativeCaseDropTargetVirtual',actor,table,slot,...args);
 }
 // The Case's own Host is usually the scene Area, which is not an embedded actor Host.
 function areaCast(host){const heap=nativeRuntimeMemoryFor(host);if(heap&&heap.bytes(host).byteOffset-heap.bytes(heap.owner(host)).byteOffset===0x3430)return call('castNativeHost',createNativeActorStorage(heap,heap.owner(host)),host,'Area');return castNativeStartupArea(host,world);}
 function accept(actor,target){const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native Case drop requires shared actor.');const raw=heap.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(heap,raw).record(0,8),s=actor.execution,mouse=shell=>({get field0(){return shell.field2f8;},get field4(){return shell.field2fc;}}),rect={};for(const n of[0,4,8,12])Object.defineProperty(rect,'field'+n.toString(16),{get:()=>s['field'+(0x3de8+n).toString(16)]});
  const done=r=>{heap.releaseStackStorage(raw);return r;};
  function targetCenter(){
   const native=child(target,target.execution.field0,0x34,point);
   if(!(world.wideRoomForegroundScale?.()<1))return native;
   const scene=wideRoomProjectPoint(wideRoomActorProjection(world,target),coordinate(native,0),coordinate(native,4));
   return wideRoomUnprojectPoint(wideRoomActorProjection(world,actor),scene.x,scene.y);
  }
  try{const returned=targetCenter();let hit=inside(returned,child(actor,s.field0,0x28));if(!hit){const shell=call('getShlGlobals');hit=inside(mouse(shell),child(actor,s.field0,0x28));}if(!hit)return done(0);
   if((low(child(target,target.execution.field0,0x144))||nativeCasePutsAwayLoosePart(target.execution,world))&&!nativeCaseRefusesToy(target.execution)&&!low(child(target,target.execution.field0,0x210))){ /*port fix: the crab is not caseable; deviation: loose Eggs and Xmas decorations go in (native-case-host-add.js)*/const next=targetCenter();if(inside(next,rect)||inside(mouse(call('getShlGlobals')),rect))return done(2);}
   const host=s.field3b64;if(nil(host))return done(0);const area=areaCast(host);return done(nil(area)?0:1);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function invoke(actor,table,slot,...args){if(isNativeCaseTable(table)&&slot===0x1a4)return accept(actor,...args);return call('invokeUnknownNativeCaseDropTargetVirtual',actor,table,slot,...args);}
 return{accept,invoke,children};
}
