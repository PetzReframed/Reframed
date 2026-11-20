import {createNativePetUpdate} from './native-pet-update.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFamilyRoomToyPhases} from './native-family-room-toy-phases.js';
import {createNativePetColorRestore} from './native-pet-color-restore.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {isNativeSalonAreaTable} from './native-salon-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
// Sponge and Towel are Sprite_Brus subclasses, with module-specific adjectives
// and SetHoldPoint. Their inherited brush class dispatch remains canonical.
export const nativeSalonToyKind=table=>nativeFamilyRoomToyKind(table)==='brush'?(table.module.container==='Toyz/Sponge.toy'?'sponge':table.module.container==='Toyz/Towel.toy'?'towel':null):null;
// A basket returned to the Case retires its contents through Crib even when
// a child cannot enter the Case itself. Salon borrows raw tool pointers; clear
// only the exact retiring owner before checkpoints or KillTemp read that slot.
export function forgetNativeSalonToyRoomReference(actor,table,world){
 const kind=nativeSalonToyKind(table),manager=world.global66a810;
 if(!kind||!manager?.field38)return;
 const heap=nativeRuntimeMemoryFor(actor),token=heap.token(actor),areas=nativeOberonSceneReferences(manager.field34),offset=kind==='sponge'?0xc6c:0xc70;
 for(let i=0;i<manager.field38;i++){
  const area=areas[i].fieldc;if(area===null||area===0||!isNativeSalonAreaTable(area.field0))continue;
  const bytes=heap.bytes(area,offset,4);
  if(new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true)===token)area['field'+offset.toString(16)]=null;
 }
}
export function createNativeSalonToys(world,invokeVirtual){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Salon toys require ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Salon toys require synchronous ${name}.`);return result;};
 function child(actor,slot,...args){const table=actor.execution.field0;if(invokeVirtual)return invokeVirtual(actor,table,slot,...args);if(world.invokeNativeSalonToyVirtual!==undefined)return call('invokeNativeSalonToyVirtual',actor,table,slot,...args);
  if(nativeSalonToyKind(table)){
   if(slot===0x190){actor.execution['field'+(0x3ac4+Math.imul(args[0]|0,4)).toString(16)]=args[1]|0;return;}
   if(slot===0x28){const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);}
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
   if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
  }
  return call('invokeNativeSalonToyVirtual',actor,table,slot,...args);
 }
 // Sponge10001110..1260 and Towel10001340..1490: clear put-away permission
 // even on repeated initialization; capture rand once after the three constants.
 function properties(actor,table,first){const kind=nativeSalonToyKind(table);if(!kind)throw Error('Native Salon toys require canonical module table.');const s=actor.execution;s.flag365d=0;if(!(Number(first)&255))return;
  for(const [index,value]of[[2,6],[6,kind==='sponge'?4:0],[7,kind==='sponge'?9:10]])child(actor,0x190,index,value);
  const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Salon toys require rand.');
  for(const [index,base,modulus]of[[8,40,11],[9,55,11],[10,28,5],[19,15,11],[23,15,11],[24,15,11],[26,15,11],[29,90,11],[31,90,11]]){
   const captured=s.field0,n=random.call(world);if(!Number.isInteger(n)||n<0||n>32767)throw Error('Native Salon toys require CRT rand.');
   const value=(base+((n>>2)%modulus))|0;if(invokeVirtual)invokeVirtual(actor,captured,0x190,index,value);else if(world.invokeNativeSalonToyVirtual!==undefined)call('invokeNativeSalonToyVirtual',actor,captured,0x190,index,value);else if(nativeSalonToyKind(captured))s['field'+(0x3ac4+Math.imul(index,4)).toString(16)]=value;else call('invokeNativeSalonToyVirtual',actor,captured,0x190,index,value);
  }
 }
 // Sponge10001420..14b5 / Towel10001650..16e5: translate the captured RECT
 // around its signed midpoint, call live SetDrawRect then live Dirty, return input POINT.
 function setHold(actor,out,x,y){const heap=nativeRuntimeMemoryFor(actor),input=call('getNativeSalonToyHoldStackBytes',actor,16);if(!(input instanceof Uint8Array)||input.length!==16)throw Error('Native Salon hold requires16 automatic bytes.');const raw=heap.registerStackStorage(input),rect=createNativeHeapRecordViews(heap,raw).record(0,16),half=n=>Math.trunc((n|0)/2)|0;
  try{const r=child(actor,0x28),l=r.field0,t=r.field4,right=r.field8,b=r.fieldc;rect.field0=l;rect.field4=t;rect.field8=right;rect.fieldc=b;
   const dx=(x-half((l+right)|0))|0,dy=(y-half((t+b)|0))|0;rect.field0=(l+dx)|0;rect.field4=(t+dy)|0;rect.field8=(right+dx)|0;rect.fieldc=(b+dy)|0;
   child(actor,0x2c,rect);child(actor,0x4c,1);out.field0=x|0;out.field4=y|0;heap.releaseStackStorage(raw);return out;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 // Towel Host+8 10001110..133f.32 automatic bytes: index, pointer vector,
 // PetzMatch. Restoring color precedes the live foley virtual and is only for
 // an overlapping non-holder whose WORD ID occurs in the adopted descriptors.
 function runTowel(actor,runAlpo){const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),input=call('getNativeTowelUpdateStackBytes',actor,32);if(!(input instanceof Uint8Array)||input.length!==32)throw Error('Native Towel update requires32 automatic bytes.');const raw=heap.registerStackStorage(input),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(4);const vector=views.record(4,12),counter=views.record(0,4),pv=createNativeHeapRecordViews(heap,raw);for(const n of[16,20,24])pv.pointers.add(n);const predicate=pv.record(16,16),predicates=createNativeWorldFrameOutput(world);let pred=false,owned=false;
  const dispatch=(a,slot,...args)=>invokeVirtual?invokeVirtual(a,a.execution.field0,slot,...args):world.invokeNativeSalonToyVirtual!==undefined?call('invokeNativeSalonToyVirtual',a,a.execution.field0,slot,...args):createNativeFamilyRoomToyPhases(world).virtual(a,a.execution.field0,slot,...args);
  const global=name=>{if(world[name]===undefined)throw Error(`Native Towel requires ${name}.`);return world[name];};
  vector.field0=null;vector.field4=0;vector.field8=0;
  try{const allocation=call('allocateNativePetConstruction',1);if(allocation===null||allocation===0){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Towel PetzNew failed.'),{nativeCode:error.code});}heap.bytes(allocation).fill(0);vector.field0=allocation;owned=true;
   if(runAlpo)runAlpo(actor);else if(world.runNativeFamilyRoomToyBaseUpdate!==undefined)call('runNativeFamilyRoomToyBaseUpdate',actor);else createNativePetUpdate(actor,world).runAlpoUpdate();
   const stack=s.field3c24.field114;
   if((stack.field90|0)<=(stack.field98|0)&&(()=>{const held=dispatch(actor,0x21c);return held!==null&&held!==0;})()){
    const holder=dispatch(actor,0x21c),cursor=world.getCursorSprite===undefined?global('global66a338'):call('getCursorSprite');
    if(holder===cursor||(s.field3320!==null&&s.field3320!==0)){
     predicates.constructPredicate(predicate,0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;pred=true;
     if(world.enumerateNativeTowelPets===undefined)createNativeSceneCandidateQuery(world).query(global('global66a820'),vector,predicate,0);else call('enumerateNativeTowelPets',global('global66a820'),vector,predicate,0,0);
     pred=false;predicates.destroyPredicate(predicate);
     for(counter.field0=0;counter.field0<(vector.field4|0);counter.field0=(counter.field0+1)|0){
      const target=heap.pointerWords(vector.field0)[counter.field0];if(target===dispatch(actor,0x21c))continue;
      const other=dispatch(target,0x28),own=dispatch(actor,0x28);
      if(own.field0<other.field8&&own.field4<other.fieldc&&own.field8>other.field0&&own.fieldc>other.field4){
       if(world.selectNativeFamilyRoomToyFrame===undefined)createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'UsedA');else call('selectNativeFamilyRoomToyFrame',s.field3c24,'UsedA');
       const count=global('global66aa04')|0;let index=0;
       if(count>0){const rows=global('global66aa00'),liveTarget=heap.pointerWords(vector.field0)[counter.field0],id=heap.bytes(liveTarget,0x3694,2),wanted=new DataView(id.buffer,id.byteOffset,2).getInt16(0,true),storage=nativeRuntimeMemoryFor(rows).bytes(rows),data=new DataView(storage.buffer,storage.byteOffset,storage.byteLength);for(;index<count;index++)if(data.getInt16(index*0x430,true)===wanted)break;}
       if(index!==count){if(world.restoreNativeTowelPetColor===undefined)createNativePetColorRestore(world).restore(index);else call('restoreNativeTowelPetColor',index);}
       dispatch(actor,0x2a8,5,-1);
      }
     }
    }
   }
   dispatch(actor,0x1f8);owned=false;if(vector.field0!==null&&vector.field0!==0)call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(pred)predicates.destroyPredicate(predicate);if(owned&&vector.field0!==null&&vector.field0!==0)call('freeNativePetConstruction',vector.field0);heap.releaseStackStorage(raw);}throw error;}
 }
 return{properties,setHold,runTowel};
}
