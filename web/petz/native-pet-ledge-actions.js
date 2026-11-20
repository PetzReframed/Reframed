import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeAlpoPhysicsArea,NATIVE_LEDGE_REFERENCE_TABLE} from './native-alpo-physics-area.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {randomSample} from './goal-selection.js';
// Ledge entry4f4560/4f46c0, exit4f3990/4f52b0 and utility point524690.
export function createNativePetLedgeActions(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet ledge actions require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet ledge actions require synchronous ${n}.`);return r;},links=createNativeReferenceLink(world),area=createNativeAlpoPhysicsArea(world);
 function child(actor,table,slot,...args){if(world.invokeNativeLedgeActionVirtual!==undefined)return call('invokeNativeLedgeActionVirtual',actor,table,slot,...args);if(!known(table)&&slot!==0x38)return call('invokeUnknownNativeLedgeActionVirtual',actor,table,slot,...args);if(slot===0x84)return world.resetStack===undefined?createNativeStackReset(actor,world).resetStack(...args):call('resetStack',actor,...args);if(slot===0x52c)return utilityPoint(actor,...args);if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);return call('invokeUnknownNativeLedgeActionVirtual',actor,table,slot,...args);}
 function utilityPoint(actor,reference,direction){const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(24)),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,point=views.record(0,8);try{child(actor,s.field0,0x318,point,actor);if(direction===1||direction===2){const shell=call('getShlGlobals'),h=nativeRuntimeMemoryFor(shell);if(h){const b=h.bytes(shell,direction===1?0x2ac:0x2b4,4);point.field0=new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}else{const r=shell.field2ac;point.field0=typeof r==='object'?(direction===1?r.field0??r.left:r.field8??r.right):shell[direction===1?'field2ac':'field2b4'];}}if(direction===1||direction===2||direction===5){const sample=randomSample(()=>call('nextRandom'));point.field4=(point.field4-150-(sample>>2)%100)|0;}else if(direction===6||direction===7){const r=reference.fieldc;point.field0=(direction===6?r.fieldc+50:r.field14-50)|0;point.field4=r.field10;}const y=point.field4,utility=s.field4aec,x=point.field0;child(utility,utility.execution.field0,0x38,views.record(8,8),x,y);heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 function* actionTask(actor,slot,target,direction){
  if(![0x640,0x6a8,0x6ac,0x6f8].includes(slot))throw Error(`Native pet ledge actions require slot ${slot.toString(16)}.`);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native pet ledge actions require shared actor.');const raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw),s=actor.execution;for(const n of[0,4,8,12])views.pointers.add(n);let active=null;
  const temp=()=>views.record(0,16),retire=()=>{const old=active;active=null;links.destroy(old,0);};
  const projections=new WeakMap();function row(base,index){base=heap.owner(base);let record=projections.get(base);if(!record){record=createNativeHeapRecordViews(heap,base);projections.set(base,record);}const offset=index*16;for(const n of[0,4,8,12])record.pointers.add(offset+n);return heap.resolvePointer(heap.token(record.record(offset,16)));}
  function allocate(n){const result=call('allocateNativePetConstruction',Math.max(n,1));if(nil(result)){const error=call('getRawMemoryErrorState');error.parameter=String(n|0);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native ledge occupant allocation failure.'),{nativeCode:error.code});}heap.bytes(result).fill(0);return result;}
  function append(ledge){const needed=(ledge.field20+1)|0;if(needed>ledge.field24){const old=ledge.field1c;ledge.field24=Math.max(needed,Math.max(1,ledge.field24<<1));const next=allocate(ledge.field24<<4),constructCount=ledge.field20;ledge.field1c=row(next,0);for(let i=0;i<constructCount;i++)constructNativeSpriteReference(row(next,i));const copyCount=ledge.field20;for(let i=0;i<copyCount;i++)links.assign(row(next,i),row(old,i).fieldc);const destroyCount=ledge.field20;for(let i=0;i<destroyCount;i++)links.destroy(row(old,i),0);if(!nil(old))call('freeNativePetConstruction',old);}const index=ledge.field20,base=ledge.field1c;ledge.field20=(index+1)|0;const result=row(base,index);heap.bytes(result,0,16).fill(0);constructNativeSpriteReference(result);return result;}

  function* bodyTask(){
   const sprite=slot===0x6ac||slot===0x6f8;links.assign(s.field4b10,sprite?target:null);
   const ledge=sprite?target.execution.field3678:target.fieldc,r=temp();r.field8=r;r.field4=r;r.fieldc=null;r.field0=NATIVE_LEDGE_REFERENCE_TABLE;active=r;area.assign(r,ledge);area.assign(s.field495c,r.fieldc);retire();
   if(sprite){const selected=s.field4968;if(selected.fieldc>selected.field14||selected.field10>selected.field18)return;
    if(slot===0x6ac){let found=false;const count=selected.field20;for(let i=0;i<count;i++)if(row(selected.field1c,i).fieldc===actor){found=true;break;}if(!found){const actorRef=constructNativeSpriteReference(temp());active=actorRef;links.assign(actorRef,actor);const added=append(selected);links.assign(added,actorRef.fieldc);retire();}}
   }
   if(slot===0x6a8||slot===0x6ac){child(actor,s.field0,0x52c,s.field495c,direction);const table=s.field0;s.field4958=direction;s.flag4b88=0;child(actor,table,0x84,0,5);yield* createNativePetState(actor,world).newStateTask(43);}else{child(actor,s.field0,0x84,0,5);yield* createNativePetState(actor,world).newStateTask(48);}
  }
  try{yield* bodyTask();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);heap.releaseStackStorage(raw);}throw error;}
 }
 const action=(...args)=>runNativeSynchronousTask(actionTask(...args));
 return{action,actionTask,utilityPoint};
}
