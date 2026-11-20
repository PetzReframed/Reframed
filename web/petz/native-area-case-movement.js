import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetStartupWorldReferences,castNativeStartupArea} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeCaseGeometry} from './native-case-geometry.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';

// Oberon4cdf40, Case4e32b0 and Door4e7c60. Temporary references retain
// their native overlapping32-byte frame; normal retirement leaves dead storage.
export function createNativeAreaCaseMovement(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Area Case movement requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Area Case movement requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0,links=createNativeReferenceLink(world),references=createNativePetStartupWorldReferences(world),scenes=createNativeSceneMembership(world),frames=createNativeFilmstripFrames(world);
 const record=(heap,raw,offset,size)=>{const b=heap.bytes(raw),d=new DataView(b.buffer,b.byteOffset+offset,size),r={};for(let o=0;o<size;o+=4)Object.defineProperty(r,'field'+o.toString(16),{get:()=>d.getInt32(o,true),set:x=>d.setInt32(o,x,true)});return r;};
 function retire(ref,next=ref.field4){if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}}
 function invoke(actor,table,slot,...args){if(world.invokeNativeAreaCaseVirtual)return call('invokeNativeAreaCaseVirtual',actor,table,slot,...args);if(table===NATIVE_CASE_TABLES.root){if(slot===0x28||slot===0x1ac)return createNativeCaseGeometry(world).invoke(actor,table,slot,...args);if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);}if(table===NATIVE_DOOR_TABLES.root){if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);}return call('invokeUnknownNativeAreaCaseVirtual',actor,table,slot,...args);}
 function resetDoor(actor){const s=actor.execution,heap=nativeRuntimeMemoryFor(s),raw=heap.registerStackStorage(call('getNativeAreaCaseDoorStackBytes',16)),out=record(heap,raw,0,16);try{const strip=s.field3c24;s.field3c60=0;s.flag3c65=0;createNativeFilmstripPlayback(world).reset(strip,0);const captured=s.field3c24,index=frames.find(captured,'DoorA');if((index<<16>>16)>=0)frames.select(captured,frames.find(captured,'DoorA'));const live=s.field3c24,table=s.field0,rect=frames.namedRectangle(live,out,'DoorA');invoke(actor,table,0x2c,rect);invoke(actor,s.field0,0x1f8);heap.releaseStackStorage(raw);}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function recenter(actor){const s=actor.execution,heap=nativeRuntimeMemoryFor(s),raw=heap.registerStackStorage(call('getNativeAreaCaseRecenterStackBytes',32)),rect=record(heap,raw,0,16),saved=record(heap,raw,24,8);try{
  const door=s.field3dc4;if(!nil(door)&&s.field3c60!==2)resetDoor(door);const attachment=s.field3b64;if(!nil(attachment))castNativeStartupArea(attachment,world);
  const size=s.field3c60;s.flag3e3a=0;s.flag3e3b=0;s.flag3e3c=0;const name=['SizeAA','SizeBA','SizeCA'][size];if(name===undefined)throw Error('Native Area Case movement requires allocated size-name table entry.');const index=frames.find(s.field3c24,name);frames.select(s.field3c24,index);
  const bounds=invoke(actor,s.field0,0x28),left=bounds.field0,top=bounds.field4;saved.field0=bounds.field8;const strip=s.field3c24;saved.field4=bounds.fieldc;frames.rectangle(strip,rect,index);
  const mid=(a,b)=>Math.trunc(((a+b)|0)/2)|0,x=mid(saved.field0,left),y=mid(saved.field4,top),right=rect.field8,dx=(x-mid(rect.field0,right))|0,dy=(y-mid(rect.fieldc,rect.field4))|0;
  rect.field0=(rect.field0+dx)|0;rect.field4=(rect.field4+dy)|0;rect.fieldc=(rect.fieldc+dy)|0;const table=s.field0;rect.field8=(right+dx)|0;invoke(actor,table,0x2c,rect);invoke(actor,s.field0,0x1ac,1);s.flag43a8=1;heap.releaseStackStorage(raw);
 }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function move(manager){const heap=nativeRuntimeMemoryFor(manager);if(!heap)throw Error('Native Area Case movement requires shared manager.');const raw=heap.registerStackStorage(call('getNativeAreaCaseMovementStackBytes',32)),v=createNativeHeapRecordViews(heap,raw);for(const o of[0,16,20,24,28])v.pointers.add(o);const first=v.record(16,16),vector=v.record(0,16);let stage=-1;
  const release=()=>{const p=vector.field0;if(!nil(p)){call('freeNativePetConstruction',p);vector.field0=null;}};
  try{references.caseReference(first);const actor=first.fieldc;stage=0;const old=actor.execution.field3b64;if(!nil(old))scenes.remove(old,actor);scenes.add(heap.readPointer(manager,0x10),actor,-1);
   if(!nil(heap.readPointer(manager,0x10))){vector.field0=null;vector.field4=0;vector.field8=0;const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Case scene vector allocation failure.'),{nativeCode:error.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;stage=1;createNativeWorldFrameOutput(world).collect(vector,2);for(let i=0;i<vector.field4;i++){const target=heap.readPointer(vector.field0,i*4);target.execution.field3b94=i;}stage=0;release();}
   const firstNext=first.field4;stage=-1;retire(first,firstNext);for(const o of[4,8,12])v.pointers.add(o);const second=v.record(0,16);references.caseReference(second);stage=2;recenter(second.fieldc);retire(second);heap.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)release();if(stage===0||stage===1)links.destroy(first,0);if(stage===2)links.destroy(v.record(0,16),0);heap.releaseStackStorage(raw);}throw e;}
 }
 return{move,recenter,resetDoor,invoke,hostServices:{moveNativeAreaCase4cdf40:move}};
}
